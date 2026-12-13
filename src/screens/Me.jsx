import { useStore, setState, resetAll, replaceState, getState } from '../lib/store.js';
import { totalXP, levelInfo, achievements, weekStreak, XP } from '../lib/gamify.js';
import { finishedSessions } from '../lib/stats.js';
import { enableNotifications, notify } from '../lib/feedback.js';
import { Ring, toast } from '../components/ui.jsx';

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
      setTimeout(() => notify('Notifications on 🔔', 'You will hear about rest timers, plateaus and photo day.'), 300);
    } else if (p === 'unsupported') {
      toast('On iPhone: Share → Add to Home Screen first, then open from the icon.', 'bad');
    } else toast('Permission denied in browser settings', 'bad');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `repforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importData = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then((t) => {
      try {
        const obj = JSON.parse(t);
        if (!obj.sessions || !obj.plan) throw new Error('Not a RepForge backup');
        if (confirm('Replace all current data with this backup? (Photos are not included in backups.)')) {
          replaceState(obj);
          toast('Backup restored', 'good');
        }
      } catch (err) { toast(err.message, 'bad'); }
    });
  };

  return (
    <div className="screen">
      <header className="top"><h1 className="h1">You</h1></header>
      <section className="card level-card">
        <Ring pct={lvl.pct} size={96} stroke={9}><div className="lvl-big"><small>LVL</small><b>{lvl.level}</b></div></Ring>
        <div className="grow">
          <div className="big">{lvl.title}</div>
          <div className="muted small">{xp.toLocaleString()} XP total · {lvl.need - lvl.into} XP to level {lvl.level + 1}</div>
          <div className="row gap small" style={{ marginTop: 8 }}>
            <span className="chip">🔥 {streak} wk streak</span>
            <span className="chip">🏋️ {finishedSessions(st).length} workouts</span>
          </div>
        </div>
      </section>
      <div className="muted small">XP: {XP.set}/set · {XP.pr}/PR · {XP.finish}/workout · {XP.bagRound}/bag round · {XP.stretch}/stretch · {XP.onTime} bonus for finishing inside your time goal · {XP.photo}/photo · streak multiplier up to +50%.</div>

      <h2 className="h2 sec">Badges · {ach.filter((a) => a.done).length}/{ach.length}</h2>
      <div className="badges">
        {ach.map((a) => (
          <div key={a.id} className={'badge' + (a.done ? ' got' : '')}>
            <div className="b-icon">{a.icon}</div>
            <b>{a.name}</b>
            <small>{a.desc}</small>
            {!a.done && a.prog && <div className="mini-bar"><i style={{ width: Math.min(100, (a.prog[0] / a.prog[1]) * 100) + '%' }} /></div>}
          </div>
        ))}
      </div>

      <h2 className="h2 sec">Settings</h2>
      <section className="card settings">
        <label className="set-line"><span>Multi-press machine max (kg)</span>
          <input inputMode="decimal" value={s.machineMax} onChange={(e) => setS('machineMax', Number(e.target.value) || 0)} /></label>
        <label className="set-line"><span>Workouts per week goal</span>
          <input inputMode="numeric" value={s.weeklyGoal} onChange={(e) => setS('weeklyGoal', Math.max(1, Number(e.target.value) || 1))} /></label>
        <label className="set-line"><span>Session time goal (min)</span>
          <input inputMode="numeric" value={s.sessionGoalMin} onChange={(e) => setS('sessionGoalMin', Math.max(10, Number(e.target.value) || 60))} /></label>
        <label className="set-line"><span>Auto-start rest after each set</span>
          <input type="checkbox" checked={s.autoRest} onChange={(e) => setS('autoRest', e.target.checked)} /></label>
        <label className="set-line"><span>🥊 Bag warm-up before lifting</span>
          <input type="checkbox" checked={s.warmup} onChange={(e) => setS('warmup', e.target.checked)} /></label>
        {s.warmup && (
          <>
            <label className="set-line"><span>Bag rounds</span>
              <input inputMode="numeric" value={s.bagRounds} onChange={(e) => setS('bagRounds', Math.min(12, Math.max(1, Number(e.target.value) || 1)))} /></label>
            <label className="set-line"><span>Round length (sec)</span>
              <input inputMode="numeric" value={s.bagWork} onChange={(e) => setS('bagWork', Math.min(300, Math.max(30, Number(e.target.value) || 120)))} /></label>
            <label className="set-line"><span>Rest between rounds (sec)</span>
              <input inputMode="numeric" value={s.bagRest} onChange={(e) => setS('bagRest', Math.min(180, Math.max(0, Number(e.target.value) || 0)))} /></label>
          </>
        )}
        <label className="set-line"><span>🧘 5-min stretch after lifting</span>
          <input type="checkbox" checked={s.stretch} onChange={(e) => setS('stretch', e.target.checked)} /></label>
        <label className="set-line"><span>Sounds</span>
          <input type="checkbox" checked={s.sound} onChange={(e) => setS('sound', e.target.checked)} /></label>
        <label className="set-line"><span>Notifications</span>
          <input type="checkbox" checked={s.notifications} onChange={toggleNotif} /></label>
        <div className="muted small">iPhone: notifications and full-screen mode need the app on your Home Screen (Share → Add to Home Screen).</div>
      </section>

      <section className="card settings">
        <b>Data</b>
        <div className="muted small">Everything lives on this device. Back up now and then.</div>
        <div className="row gap">
          <button className="btn ghost" onClick={exportData}>Export backup</button>
          <label className="btn ghost">Import<input type="file" accept="application/json" hidden onChange={importData} /></label>
        </div>
        <button className="link danger" onClick={() => confirm('Erase ALL workouts, plan edits and settings?') && resetAll()}>Reset everything</button>
      </section>
    </div>
  );
}
