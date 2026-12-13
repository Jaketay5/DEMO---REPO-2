import { useState } from 'react';
import { useStore, setState, uid } from '../lib/store.js';
import { MUSCLES, MOVEMENTS } from '../data/exercises.js';
import { dayMuscles } from '../lib/stats.js';
import MuscleMap from '../components/MuscleMap.jsx';
import { Sheet, toast } from '../components/ui.jsx';
import { ExerciseModelFull } from '../components/ExerciseModel.jsx';

const COLORS = ['#3ee0c5', '#ff7a45', '#b18cff', '#ffd166', '#ff3d7f', '#5aa9ff'];

const updDay = (id, fn) => setState((s) => ({ ...s, plan: s.plan.map((d) => (d.id === id ? fn(d) : d)) }));

export default function Plan() {
  const st = useStore();
  const [open, setOpen] = useState(st.plan[0]?.id);
  const [picker, setPicker] = useState(null); // dayId
  const [editEx, setEditEx] = useState(null); // exercise object
  const [view3d, setView3d] = useState(null);

  const addDay = () => {
    const n = st.plan.length + 1;
    const d = { id: uid(), code: 'D' + n, title: 'New day', tag: '', color: COLORS[(n - 1) % COLORS.length], items: [] };
    setState((s) => ({ ...s, plan: [...s.plan, d] }));
    setOpen(d.id);
  };

  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="eyebrow">{st.plan.length}-day split · rotates automatically</div>
          <h1 className="h1">Your split</h1>
        </div>
      </header>

      {st.plan.map((d, di) => {
        const dm = dayMuscles(st, d);
        const isOpen = open === d.id;
        return (
          <section key={d.id} className="card day-card" style={{ '--day': d.color }}>
            <button className="day-head" onClick={() => setOpen(isOpen ? null : d.id)}>
              <span className="day-code" style={{ background: d.color }}>{d.code}</span>
              <div className="grow">
                <b>{d.title}</b>
                <div className="muted small">{d.tag} · {d.items.length} exercises · {d.items.reduce((a, i) => a + i.sets, 0)} sets</div>
              </div>
              <MuscleMap values={dm} size={34} />
            </button>
            {isOpen && (
              <div className="day-body">
                <div className="row gap">
                  <label className="field grow"><span>Name</span>
                    <input value={d.title} onChange={(e) => updDay(d.id, (x) => ({ ...x, title: e.target.value }))} /></label>
                  <label className="field" style={{ width: 70 }}><span>Code</span>
                    <input value={d.code} onChange={(e) => updDay(d.id, (x) => ({ ...x, code: e.target.value.slice(0, 4) }))} /></label>
                </div>
                <label className="field"><span>Focus tag</span>
                  <input value={d.tag} onChange={(e) => updDay(d.id, (x) => ({ ...x, tag: e.target.value }))} /></label>
                <div className="chips">
                  {Object.entries(dm).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
                    <span key={m} className="chip">{MUSCLES[m]} <b>{v}</b></span>
                  ))}
                </div>
                {d.items.map((it, i) => {
                  const ex = st.exercises[it.exId];
                  if (!ex) return null;
                  return (
                    <div key={i} className="plan-item">
                      <button className="btn3d" onClick={() => setView3d(ex)}>▶<small>3D</small></button>
                      <div className="grow">
                        <button className="pi-name" onClick={() => setEditEx(ex)}>{ex.name} <span className="muted">✎</span></button>
                        <div className="muted small">{ex.repMin}-{ex.repMax} reps · {ex.rest}s rest{ex.equipment === 'machine' ? ` · machine ≤${st.settings.machineMax}kg` : ''}</div>
                        <div className="row gap sm-gap">
                          <button className="mini" onClick={() => updDay(d.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, sets: Math.max(1, y.sets - 1) } : y)) }))}>−</button>
                          <b>{it.sets} sets</b>
                          <button className="mini" onClick={() => updDay(d.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, sets: y.sets + 1 } : y)) }))}>+</button>
                        </div>
                      </div>
                      <div className="col">
                        <button className="mini" disabled={i === 0} onClick={() => updDay(d.id, (x) => { const items = [...x.items]; [items[i - 1], items[i]] = [items[i], items[i - 1]]; return { ...x, items }; })}>↑</button>
                        <button className="mini" disabled={i === d.items.length - 1} onClick={() => updDay(d.id, (x) => { const items = [...x.items]; [items[i + 1], items[i]] = [items[i], items[i + 1]]; return { ...x, items }; })}>↓</button>
                        <button className="mini danger" onClick={() => updDay(d.id, (x) => ({ ...x, items: x.items.filter((_, j) => j !== i) }))}>✕</button>
                      </div>
                    </div>
                  );
                })}
                <div className="row between">
                  <button className="btn ghost" onClick={() => setPicker(d.id)}>＋ Add exercise</button>
                  {st.plan.length > 1 && (
                    <button className="link danger" onClick={() => { if (confirm(`Delete ${d.code}?`)) setState((s) => ({ ...s, plan: s.plan.filter((x) => x.id !== d.id) })); }}>Delete day</button>
                  )}
                </div>
                {di > 0 && <button className="link small" onClick={() => setState((s) => { const p = [...s.plan]; [p[di - 1], p[di]] = [p[di], p[di - 1]]; return { ...s, plan: p }; })}>Move earlier in rotation</button>}
              </div>
            )}
          </section>
        );
      })}

      <button className="btn ghost block" onClick={addDay}>＋ Add training day</button>

      {picker && (
        <Sheet title="Add exercise" onClose={() => setPicker(null)}>
          <button className="btn primary block" onClick={() => {
            const ex = { id: uid(), name: 'New exercise', equipment: 'dumbbell', primary: [], secondary: [], anim: 'lateral_raise', repMin: 8, repMax: 12, rest: 90, cues: [], avoid: [], link: '', note: '' };
            setState((s) => ({ ...s, exercises: { ...s.exercises, [ex.id]: ex } }));
            updDay(picker, (x) => ({ ...x, items: [...x.items, { exId: ex.id, sets: 3 }] }));
            setPicker(null);
            setEditEx(ex);
          }}>＋ Create custom exercise</button>
          <div className="pick-list">
            {Object.values(st.exercises).map((x) => (
              <button key={x.id} className="pick" onClick={() => { updDay(picker, (d) => ({ ...d, items: [...d.items, { exId: x.id, sets: 3 }] })); setPicker(null); }}>
                <b>{x.name}</b><span className="muted small">{x.primary.map((m) => MUSCLES[m]).join(', ')}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {view3d && <ExerciseModelFull ex={view3d} onClose={() => setView3d(null)} />}
      {editEx && <ExerciseEditor ex={editEx} machineMax={st.settings.machineMax} onClose={() => setEditEx(null)} />}
    </div>
  );
}

function ExerciseEditor({ ex: initial, onClose, machineMax }) {
  const [ex, setEx] = useState({ ...initial, cuesText: initial.cues.join('\n'), avoidText: initial.avoid.join('\n') });
  const set = (k, v) => setEx((x) => ({ ...x, [k]: v }));
  const toggle = (k, m) => setEx((x) => ({ ...x, [k]: x[k].includes(m) ? x[k].filter((y) => y !== m) : [...x[k], m] }));
  const save = () => {
    const { cuesText, avoidText, ...rest } = ex;
    const clean = {
      ...rest,
      repMin: Number(rest.repMin) || 1, repMax: Math.max(Number(rest.repMax) || 1, Number(rest.repMin) || 1), rest: Number(rest.rest) || 60,
      cues: cuesText.split('\n').map((s) => s.trim()).filter(Boolean),
      avoid: avoidText.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    setState((s) => ({ ...s, exercises: { ...s.exercises, [clean.id]: clean } }));
    toast('Saved', 'good');
    onClose();
  };
  return (
    <Sheet title="Edit exercise" onClose={onClose}>
      <label className="field"><span>Name</span><input value={ex.name} onChange={(e) => set('name', e.target.value)} /></label>
      <div className="row gap">
        <label className="field grow"><span>Equipment</span>
          <select value={ex.equipment} onChange={(e) => set('equipment', e.target.value)}>
            <option value="dumbbell">Dumbbell</option>
            <option value="machine">Multi-press machine (max {machineMax}kg)</option>
            <option value="bodyweight">Bodyweight</option>
            <option value="other">Other</option>
          </select></label>
        <label className="field grow"><span>3D movement</span>
          <select value={ex.anim} onChange={(e) => set('anim', e.target.value)}>
            {Object.entries(MOVEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
      </div>
      <div className="row gap">
        <label className="field"><span>Min reps</span><input inputMode="numeric" value={ex.repMin} onChange={(e) => set('repMin', e.target.value)} /></label>
        <label className="field"><span>Max reps</span><input inputMode="numeric" value={ex.repMax} onChange={(e) => set('repMax', e.target.value)} /></label>
        <label className="field"><span>Rest (s)</span><input inputMode="numeric" value={ex.rest} onChange={(e) => set('rest', e.target.value)} /></label>
      </div>
      <div className="eyebrow">Primary muscles</div>
      <div className="chips">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className={'chip' + (ex.primary.includes(k) ? ' hot' : '')} onClick={() => toggle('primary', k)}>{v}</button>)}</div>
      <div className="eyebrow">Secondary muscles</div>
      <div className="chips">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className={'chip' + (ex.secondary.includes(k) ? ' on' : '')} onClick={() => toggle('secondary', k)}>{v}</button>)}</div>
      <label className="field"><span>Note</span><input value={ex.note} onChange={(e) => set('note', e.target.value)} /></label>
      <label className="field"><span>Focus cues (one per line)</span><textarea rows={3} value={ex.cuesText} onChange={(e) => set('cuesText', e.target.value)} /></label>
      <label className="field"><span>Avoid (one per line)</span><textarea rows={2} value={ex.avoidText} onChange={(e) => set('avoidText', e.target.value)} /></label>
      <label className="field"><span>Video link</span><input value={ex.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" /></label>
      <button className="btn primary block" onClick={save}>Save</button>
    </Sheet>
  );
}
