import { useStore, setState, resetAll, replaceState, getState } from '../lib/store.js';
import { totalXP, levelInfo, achievements, weekStreak, XP } from '../lib/gamify.js';
import { finishedSessions } from '../lib/stats.js';
import { enableNotifications, notify, speak, beep, unlockAudio, applySoundMode } from '../lib/feedback.js';
import { Meter, toast } from '../components/ui.jsx';
import { ICONS } from '../design/icons.js';
import { Flame, Dumbbell, Medal, Download, Upload, Volume2 } from 'lucide-react';

export default function Me() {
  const st = useStore();
  const xp = totalXP(st);
  const lvl = levelInfo(xp);
  const ach = achievements(st);
  const { streak } = weekStreak(st);
  const s = st.settings;
  const setS = (k, v) => setState((x) => ({ ...x, settings: { ...x.settings, [k]: v } }));

  const toggleNotif = async () => {
    if (s.notifications) return setS('notifications', false);
    const p = await enableNotifications();
    if (p === 'granted') {
      setS('notifications', true);
      setTimeout(() => notify('Notifications on', 'You will hear about rest timers, plateaus and photo day.'), 300);
    } else if (p === 'unsupported') {
      toast('On iPhone: tap Share, then Add to Home Screen, then open from the icon.', 'bad');
    } else toast('Permission denied in browser settings', 'bad');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `skrr-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importData = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then((t) => {
      try {
        const obj = JSON.parse(t);
        if (!obj.sessions || !obj.plan) throw new Error('Not a SKRR backup');
        if (confirm('Replace all current data with this backup? (Photos are not included in backups.)')) {
          replaceState(obj);
          toast('Backup restored', 'good');
        }
      } catch (err) { toast(err.message, 'bad'); }
    });
  };

  return (
    <div className="screen">
      <header className="top"><div><div className="label">Level / badges / settings</div><h1 className="h1" style={{ marginTop: 6 }}>You</h1></div></header>
      <section className="panel">
        <div className="lvl-block">
          <div className="col">
            <span className="label">Level</span>
            <span className="lvl-big">{String(lvl.level).padStart(2, '0')}</span>
          </div>
          <div className="col" style={{ gap: 8 }}>
            <div className="h2">{lvl.title}</div>
            <div className="label metric" style={{ letterSpacing: '.04em' }}>{xp.toLocaleString()} XP / {lvl.need - lvl.into} to L{lvl.level + 1}</div>
            <Meter pct={lvl.pct} />
          </div>
        </div>
        <div className="row gap-sm wrap">
          <span className="tag accent"><Flame size={14} /> {streak} wk streak</span>
          <span className="tag"><Dumbbell size={14} /> {finishedSessions(st).length} workouts</span>
        </div>
      </section>
      <div className="small muted">XP: {XP.set} per set / {XP.pr} per PR / {XP.finish} per workout / {XP.bagRound} per bag round / {XP.stretch} per stretch / {XP.onTime} bonus for beating the clock / {XP.photo} per photo / streak multiplier up to +50%.</div>

      <div className="section-title"><h2 className="h2">Badges</h2><span className="label metric">{ach.filter((a) => a.done).length}/{ach.length}</span></div>
      <div className="badges">
        {ach.map((a) => {
          const Icon = ICONS[a.icon] || Medal;
          return (
            <div key={a.id} className={'badge' + (a.done ? ' got' : '')}>
              <Icon size={20} />
              <b>{a.name}</b>
              <small>{a.desc}</small>
              {!a.done && a.prog && <Meter pct={a.prog[0] / a.prog[1]} thin />}
            </div>
          );
        })}
      </div>

      <h2 className="h2" style={{ marginTop: 8 }}>Settings</h2>
      <section className="panel">
        <label className="setting"><span>Multi-press machine max (kg)</span>
          <input inputMode="decimal" value={s.machineMax} onChange={(e) => setS('machineMax', Number(e.target.value) || 0)} /></label>
        <label className="setting sub"><span>Machine weight step (kg)</span>
          <input inputMode="decimal" value={s.machineStep ?? 4} onChange={(e) => setS('machineStep', Number(e.target.value) || 4)} /></label>
        <label className="setting"><span>Workouts per week goal</span>
          <input inputMode="numeric" value={s.weeklyGoal} onChange={(e) => setS('weeklyGoal', Math.max(1, Number(e.target.value) || 1))} /></label>
        <label className="setting"><span>Session countdown (min)</span>
          <input inputMode="numeric" value={s.sessionGoalMin} onChange={(e) => setS('sessionGoalMin', Math.max(10, Number(e.target.value) || 40))} /></label>
        <label className="setting sub"><span>Trim rests when behind the clock</span>
          <input type="checkbox" checked={!!s.paceRest} onChange={(e) => setS('paceRest', e.target.checked)} /></label>
        <label className="setting"><span>Auto-start rest after each set</span>
          <input type="checkbox" checked={s.autoRest} onChange={(e) => setS('autoRest', e.target.checked)} /></label>
        <label className="setting"><span>Bag warm-up before lifting</span>
          <input type="checkbox" checked={s.warmup} onChange={(e) => setS('warmup', e.target.checked)} /></label>
        {s.warmup && (
          <>
            <label className="setting sub"><span>Bag rounds</span>
              <input inputMode="numeric" value={s.bagRounds} onChange={(e) => setS('bagRounds', Math.min(12, Math.max(1, Number(e.target.value) || 1)))} /></label>
            <label className="setting sub"><span>Round length (sec)</span>
              <input inputMode="numeric" value={s.bagWork} onChange={(e) => setS('bagWork', Math.min(300, Math.max(30, Number(e.target.value) || 120)))} /></label>
            <label className="setting sub"><span>Rest between rounds (sec)</span>
              <input inputMode="numeric" value={s.bagRest} onChange={(e) => setS('bagRest', Math.min(180, Math.max(0, Number(e.target.value) || 0)))} /></label>
          </>
        )}
        <label className="setting"><span>5-min stretch after lifting</span>
          <input type="checkbox" checked={s.stretch} onChange={(e) => setS('stretch', e.target.checked)} /></label>
        <label className="setting"><span>Voice coach (calls combos and next sets)</span>
          <input type="checkbox" checked={!!s.voice} onChange={(e) => setS('voice', e.target.checked)} /></label>
        <div className="setting sub" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: '12px 0 12px 16px' }}>
          <span>Sound mode</span>
          <div className="seg full">
            <button className={s.soundMode !== 'loud' ? 'on' : ''} onClick={() => { setS('soundMode', 'mix'); setTimeout(applySoundMode, 0); }}>Mix with music</button>
            <button className={s.soundMode === 'loud' ? 'on' : ''} onClick={() => { setS('soundMode', 'loud'); setTimeout(applySoundMode, 0); }}>Always audible</button>
          </div>
          <span className="small muted">{s.soundMode === 'loud'
            ? 'Plays even with the silent switch on, but iPhone may pause Spotify. Use Mix with music to keep your music going.'
            : 'Your music keeps playing and the coach talks over it. Keep the ringer on (silent switch off), or iPhone mutes the coach.'}</span>
          <button className="btn sm" onClick={() => { unlockAudio(); beep(880, 0.15); speak('Voice coach check. Jab, cross, hook.', { force: true }); }}><Volume2 size={16} /> Test voice</button>
          <span className="small muted">Coach voice: Ryan, made with Piper TTS (CC BY-NC-SA 4.0).</span>
        </div>
        <label className="setting"><span>Sounds</span>
          <input type="checkbox" checked={s.sound} onChange={(e) => setS('sound', e.target.checked)} /></label>
        <label className="setting"><span>Intro animation when the app opens</span>
          <input type="checkbox" checked={s.intro !== false} onChange={(e) => setS('intro', e.target.checked)} /></label>
        <label className="setting"><span>Notifications</span>
          <input type="checkbox" checked={s.notifications} onChange={toggleNotif} /></label>
        <div className="small muted">iPhone: notifications and full-screen mode need the app on your Home Screen (Share, then Add to Home Screen).</div>
      </section>

      <section className="panel">
        <span className="label">Data</span>
        <div className="small muted">Everything lives on this device. Back up now and then.</div>
        <div className="row gap">
          <button className="btn grow" onClick={exportData}><Download size={18} /> Export</button>
          <label className="btn grow"><Upload size={18} /> Import<input type="file" accept="application/json" hidden onChange={importData} /></label>
        </div>
        <button className="link danger" onClick={() => confirm('Erase ALL workouts, plan edits and settings?') && resetAll()}>Reset everything</button>
      </section>
    </div>
  );
}
