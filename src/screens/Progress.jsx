import { useEffect, useMemo, useState } from 'react';
import { useStore, setState } from '../lib/store.js';
import { exerciseHistory, progressTimeline, stallInfo, muscleVolume, isCapped, OVERLOAD_LADDER, bests } from '../lib/stats.js';
import { weekStart, fmtDate, isoWeekNumber, DAY } from '../lib/date.js';
import { MUSCLES } from '../data/exercises.js';
import MuscleMap from '../components/MuscleMap.jsx';
import PhotoCheckin from '../components/PhotoCheckin.jsx';
import { LineChart, Sheet } from '../components/ui.jsx';
import { COLOR } from '../design/tokens.js';
import { ExerciseModelFull } from '../components/ExerciseModel.jsx';
import { photoURL, deletePhoto } from '../lib/photos.js';
import { Play, Camera, ArrowRight, TrendingUp } from 'lucide-react';

export default function Progress({ initialTab }) {
  const [tab, setTab] = useState(initialTab || 'lifts');
  useEffect(() => { if (initialTab) setTab(initialTab); }, [initialTab]);
  return (
    <div className="screen">
      <header className="top"><div><div className="label">Lifts / photos / volume</div><h1 className="h1" style={{ marginTop: 6 }}>Progress</h1></div></header>
      <div className="seg full">
        {[['lifts', 'Lifts'], ['photos', 'Photos'], ['body', 'Body map']].map(([k, v]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}</button>
        ))}
      </div>
      {tab === 'lifts' && <Lifts />}
      {tab === 'photos' && <Photos />}
      {tab === 'body' && <Body />}
    </div>
  );
}

function Lifts() {
  const st = useStore();
  const [sel, setSel] = useState(null);
  const ids = useMemo(() => {
    const set = new Set(st.plan.flatMap((d) => d.items.map((i) => i.exId)));
    st.sessions.forEach((s) => s.entries.forEach((e) => set.add(e.exId)));
    return [...set].filter((id) => st.exercises[id]);
  }, [st.plan, st.sessions]);

  const rows = ids.map((id) => {
    const hist = exerciseHistory(st, id);
    const info = stallInfo(st, id);
    const last = hist[hist.length - 1];
    const capped = last && isCapped(st, st.exercises[id], last.score.topW);
    let status = { label: 'No data', cls: '' };
    if (hist.length === 1) status = { label: 'Baseline set', cls: 'ok' };
    if (info) status = info.stalled ? { label: `Stalled ${info.sessionsSince} sessions`, cls: 'bad' } : { label: info.sessionsSince === 0 ? 'Progressing' : `Holding (${info.sessionsSince})`, cls: info.sessionsSince === 0 ? 'good' : 'ok' };
    return { id, hist, last, status, capped };
  }).sort((a, b) => (b.status.cls === 'bad') - (a.status.cls === 'bad') || b.hist.length - a.hist.length);

  return (
    <>
      <p className="small muted">Plateau: no new weight, rep or volume best for 3 sessions, or 2+ sessions over 14 days. Flagged automatically.</p>
      <section className="panel flush">
      {rows.map((r) => (
        <button key={r.id} className="lift-row" onClick={() => setSel(r.id)}>
          <div className="grow">
            <div className="strong">{st.exercises[r.id].name}</div>
            <div className="label metric" style={{ marginTop: 4, letterSpacing: '.04em' }}>
              {r.last ? `Last best ${r.last.score.topW || 'BW'} x ${Math.max(...r.last.sets.filter((s) => s.w === r.last.score.topW).map((s) => s.r))}` : 'Not logged yet'}
              {r.capped ? ` / Ladder L${st.overload?.[r.id] || 0}` : ''}
            </div>
          </div>
          <span className={'status ' + r.status.cls}>{r.status.label}</span>
        </button>
      ))}
      </section>
      {sel && <LiftDetail exId={sel} onClose={() => setSel(null)} />}
    </>
  );
}

function LiftDetail({ exId, onClose }) {
  const st = useStore();
  const ex = st.exercises[exId];
  const [show3d, setShow3d] = useState(false);
  const tl = progressTimeline(exerciseHistory(st, exId));
  const b = bests(tl);
  const pts = tl.map((h) => ({ y: h.score.e1rm, pr: h.progressed }));
  const vol = tl.map((h) => ({ y: h.score.volume, pr: h.progressed }));
  const lvl = st.overload?.[exId] || 0;
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <div className="row gap">
        <button className="btn sm" onClick={() => setShow3d(true)}><Play size={16} /> 3D demo</button>
        {ex.equipment === 'machine' && <span className="tag">Machine max {st.settings.machineMax} kg</span>}
      </div>
      <div className="stats3">
        <div><span className="metric">{b.maxW || 'BW'}</span><span className="label">Heaviest</span></div>
        <div><span className="metric">{b.maxE1rm.toFixed(1)}</span><span className="label">Est. 1RM</span></div>
        <div><span className="metric">{Math.round(b.maxVolume)}</span><span className="label">Best volume</span></div>
      </div>
      <div className="label">Estimated 1RM / volt = progress session</div>
      <LineChart points={pts} unit="" />
      <div className="label">Session volume / kg x reps</div>
      <LineChart points={vol} color={COLOR.chalk} />
      {ex.equipment === 'machine' && (
        <>
          <div className="label">Overload ladder / machine maxed</div>
          <ol className="ladder">
            {OVERLOAD_LADDER.map((l, i) => (
              <li key={i} className={i < lvl ? 'done' : i === lvl ? 'on' : ''}><b>{l.name}</b><span className="small muted">{l.tip}</span></li>
            ))}
          </ol>
          {lvl > 0 && <button className="link muted" onClick={() => setState((s) => ({ ...s, overload: { ...s.overload, [exId]: lvl - 1 } }))}>Step back a level</button>}
        </>
      )}
      <div className="label">History</div>
      {[...tl].reverse().map((h) => (
        <div key={h.sessionId} className="hist-row">
          <span className="label">{fmtDate(h.date)}</span>
          <span className="grow metric small">{h.sets.map((s) => `${s.w || 'BW'}x${s.r}`).join('  ')}</span>
          {h.progressed && <TrendingUp size={16} color="var(--c-accent)" aria-label="Progress" />}
        </div>
      ))}
      {show3d && <ExerciseModelFull ex={ex} onClose={() => setShow3d(false)} />}
    </Sheet>
  );
}

function PhotoImg({ id, className, style }) {
  const [url, setUrl] = useState(null);
  useEffect(() => { photoURL(id).then(setUrl); }, [id]);
  return url ? <img src={url} className={className} style={style} alt="progress" /> : <div className={className + ' ph'} />;
}

function Photos() {
  const st = useStore();
  const [checkin, setCheckin] = useState(false);
  const photos = [...st.photos].sort((a, b) => a.date - b.date);
  const [ai, setAi] = useState(0);
  const [bi, setBi] = useState(Math.max(0, photos.length - 1));
  const [mix, setMix] = useState(50);
  const [view, setView] = useState(null);
  const A = photos[ai], B = photos[bi];
  const bwDelta = A?.bodyweight && B?.bodyweight ? (B.bodyweight - A.bodyweight).toFixed(1) : null;
  return (
    <>
      <button className="btn primary block" onClick={() => setCheckin(true)}><Camera size={18} /> New check-in</button>
      {photos.length >= 2 && (
        <section className="panel">
          <span className="label">Compare</span>
          <div className="row gap">
            <select value={ai} onChange={(e) => setAi(+e.target.value)}>{photos.map((p, i) => <option key={p.id} value={i}>Wk {isoWeekNumber(p.date)} / {fmtDate(p.date)}</option>)}</select>
            <ArrowRight size={18} color="var(--c-text-2)" style={{ flex: 'none' }} />
            <select value={bi} onChange={(e) => setBi(+e.target.value)}>{photos.map((p, i) => <option key={p.id} value={i}>Wk {isoWeekNumber(p.date)} / {fmtDate(p.date)}</option>)}</select>
          </div>
          <div className="compare">
            <PhotoImg id={A.id} className="cmp-img" />
            <div className="cmp-top" style={{ clipPath: `inset(0 0 0 ${mix}%)` }}><PhotoImg id={B.id} className="cmp-img" /></div>
            <div className="cmp-line" style={{ left: mix + '%' }} />
          </div>
          <input type="range" min="0" max="100" value={mix} onChange={(e) => setMix(+e.target.value)} className="range" />
          <div className="label">{Math.round((B.date - A.date) / DAY)} days apart{bwDelta ? ` / bodyweight ${bwDelta > 0 ? '+' : ''}${bwDelta} kg` : ''}</div>
        </section>
      )}
      <div className="photo-grid">
        {[...photos].reverse().map((p) => (
          <button key={p.id} className="photo-cell" onClick={() => setView(p)}>
            <PhotoImg id={p.id} className="pg-img" />
            <span>Wk {isoWeekNumber(p.date)}{p.bodyweight ? ` / ${p.bodyweight} kg` : ''}</span>
          </button>
        ))}
      </div>
      {!photos.length && <div className="empty">No photos yet. Your first one is the before shot.</div>}
      {view && (
        <Sheet title={`Week ${isoWeekNumber(view.date)} / ${fmtDate(view.date)}`} onClose={() => setView(null)}>
          <PhotoImg id={view.id} className="full-img" />
          <button className="btn danger block" onClick={async () => {
            if (!confirm('Delete this photo?')) return;
            await deletePhoto(view.id);
            setState((s) => ({ ...s, photos: s.photos.filter((x) => x.id !== view.id) }));
            setView(null);
          }}>Delete photo</button>
        </Sheet>
      )}
      {checkin && <PhotoCheckin onClose={() => setCheckin(false)} lastBodyweight={[...photos].reverse().find((p) => p.bodyweight)?.bodyweight} />}
    </>
  );
}

function Body() {
  const st = useStore();
  const ws = weekStart();
  const thisW = muscleVolume(st, ws);
  const lastW = muscleVolume(st, weekStart(ws - DAY), ws);
  const [wk, setWk] = useState('this');
  const rows = Object.keys(MUSCLES).map((m) => ({ m, v: thisW[m] || 0, l: lastW[m] || 0 })).filter((r) => r.v || r.l).sort((a, b) => b.v - a.v);
  const empty = !Object.keys(thisW).length;
  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <span className="label">{wk === 'this' ? 'This week' : 'Last week'}</span>
          <div className="seg" style={{ whiteSpace: 'nowrap' }}>
            <button className={wk === 'this' ? 'on' : ''} onClick={() => setWk('this')}>This wk</button>
            <button className={wk === 'last' ? 'on' : ''} onClick={() => setWk('last')}>Last wk</button>
          </div>
        </div>
        <MuscleMap values={wk === 'this' ? thisW : lastW} max={12} size={130} labels />
        {wk === 'this' && empty && <div className="small muted">Fresh week. The map resets every Monday and lights up as you log sets.</div>}
      </section>
      <section className="panel">
        <div className="panel-head"><span className="label">Sets per muscle</span><span className="label accent">Target 10-20 / wk</span></div>
        {rows.length === 0 && <div className="empty small">Train to fill this in.</div>}
        {rows.map((r) => (
          <div key={r.m} className="bar-row">
            <span className="muted">{MUSCLES[r.m]}</span>
            <div className="bar"><i className="zone" /><i className="val" style={{ width: Math.min(100, (r.v / 24) * 100) + '%' }} /></div>
            <span className="bar-v">{r.v}{r.l ? <small className="muted"> / {r.l}</small> : null}</span>
          </div>
        ))}
        <div className="small muted">Big number is this week, small is last week. Sets count as soon as you log them. Primary muscle counts 1 set, secondary 0.5.</div>
      </section>
    </>
  );
}
