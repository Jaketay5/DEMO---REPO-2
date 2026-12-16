import { useState } from 'react';
import { useStore, setState, uid } from '../lib/store.js';
import { MUSCLES, MOVEMENTS } from '../data/exercises.js';
import { dayMuscles } from '../lib/stats.js';
import MuscleMap from '../components/MuscleMap.jsx';
import { Sheet, toast } from '../components/ui.jsx';
import { ExerciseModelFull } from '../components/ExerciseModel.jsx';
import { ChevronDown, Play, Pencil, Minus, Plus, ArrowUp, ArrowDown, X } from 'lucide-react';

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

  const move = (d, i, dir) => updDay(d.id, (x) => { const items = [...x.items]; [items[i + dir], items[i]] = [items[i], items[i + dir]]; return { ...x, items }; });
  const setSets = (d, i, delta) => updDay(d.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, sets: Math.max(1, y.sets + delta) } : y)) }));

  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="label">{st.plan.length}-day split / rotates automatically</div>
          <h1 className="h1" style={{ marginTop: 6 }}>Your split</h1>
        </div>
      </header>

      {st.plan.map((d, di) => {
        const dm = dayMuscles(st, d);
        const isOpen = open === d.id;
        return (
          <section key={d.id} className="panel">
            <button className="day-head" onClick={() => setOpen(isOpen ? null : d.id)} aria-expanded={isOpen}>
              <span className={'day-code' + (isOpen ? '' : ' off')}>{d.code}</span>
              <div className="grow" style={{ textAlign: 'left' }}>
                <div className="h3">{d.title}</div>
                <div className="label" style={{ marginTop: 4 }}>{d.tag ? d.tag + ' / ' : ''}{d.items.length} exercises / {d.items.reduce((a, i) => a + i.sets, 0)} sets</div>
              </div>
              <MuscleMap values={dm} size={34} />
              <ChevronDown size={20} color="var(--c-text-2)" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} />
            </button>
            {isOpen && (
              <div className="day-body">
                <div className="row gap">
                  <label className="field grow"><span className="label">Name</span>
                    <input value={d.title} onChange={(e) => updDay(d.id, (x) => ({ ...x, title: e.target.value }))} /></label>
                  <label className="field" style={{ width: 80 }}><span className="label">Code</span>
                    <input value={d.code} onChange={(e) => updDay(d.id, (x) => ({ ...x, code: e.target.value.slice(0, 4) }))} /></label>
                </div>
                <label className="field"><span className="label">Focus tag</span>
                  <input value={d.tag} onChange={(e) => updDay(d.id, (x) => ({ ...x, tag: e.target.value }))} /></label>
                <div className="tags">
                  {Object.entries(dm).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
                    <span key={m} className="tag">{MUSCLES[m]} <b className="metric">{v}</b></span>
                  ))}
                </div>
                <div>
                  {d.items.map((it, i) => {
                    const ex = st.exercises[it.exId];
                    if (!ex) return null;
                    return (
                      <div key={i} className="plan-item">
                        <button className="btn3d" onClick={() => setView3d(ex)} aria-label={`3D model of ${ex.name}`}><Play size={16} /><span>3D</span></button>
                        <div className="grow">
                          <button className="pi-name" onClick={() => setEditEx(ex)}>{ex.name} <Pencil size={14} color="var(--c-text-2)" /></button>
                          <div className="small muted">{ex.repMin}-{ex.repMax} reps / {ex.rest}s rest{ex.equipment === 'machine' ? ` / machine max ${st.settings.machineMax} kg` : ''}</div>
                          <div className="sets-ctl">
                            <button className="icon-btn" aria-label="Fewer sets" onClick={() => setSets(d, i, -1)}><Minus size={16} /></button>
                            <b>{it.sets} sets</b>
                            <button className="icon-btn" aria-label="More sets" onClick={() => setSets(d, i, 1)}><Plus size={16} /></button>
                          </div>
                        </div>
                        <div className="stack-ctl">
                          <button className="icon-btn ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(d, i, -1)}><ArrowUp size={16} /></button>
                          <button className="icon-btn ghost" aria-label="Move down" disabled={i === d.items.length - 1} onClick={() => move(d, i, 1)}><ArrowDown size={16} /></button>
                          <button className="icon-btn ghost danger" aria-label="Remove" onClick={() => updDay(d.id, (x) => ({ ...x, items: x.items.filter((_, j) => j !== i) }))}><X size={16} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="row between">
                  <button className="btn sm" onClick={() => setPicker(d.id)}><Plus size={16} /> Add exercise</button>
                  {st.plan.length > 1 && (
                    <button className="link danger" onClick={() => { if (confirm(`Delete ${d.code}?`)) setState((s) => ({ ...s, plan: s.plan.filter((x) => x.id !== d.id) })); }}>Delete day</button>
                  )}
                </div>
                {di > 0 && <button className="link muted" onClick={() => setState((s) => { const p = [...s.plan]; [p[di - 1], p[di]] = [p[di], p[di - 1]]; return { ...s, plan: p }; })}>Move earlier in rotation</button>}
              </div>
            )}
          </section>
        );
      })}

      <button className="btn block" onClick={addDay}><Plus size={18} /> Add training day</button>

      {picker && (
        <Sheet title="Add exercise" onClose={() => setPicker(null)}>
          <button className="btn primary block" onClick={() => {
            const ex = { id: uid(), name: 'New exercise', equipment: 'dumbbell', primary: [], secondary: [], anim: 'lateral_raise', repMin: 8, repMax: 12, rest: 90, cues: [], avoid: [], link: '', note: '' };
            setState((s) => ({ ...s, exercises: { ...s.exercises, [ex.id]: ex } }));
            updDay(picker, (x) => ({ ...x, items: [...x.items, { exId: ex.id, sets: 3 }] }));
            setPicker(null);
            setEditEx(ex);
          }}><Plus size={18} /> Create custom exercise</button>
          <div>
            {Object.values(st.exercises).map((x) => (
              <button key={x.id} className="pick" onClick={() => { updDay(picker, (d) => ({ ...d, items: [...d.items, { exId: x.id, sets: 3 }] })); setPicker(null); }}>
                <span className="strong">{x.name}</span><span className="label">{x.primary.map((m) => MUSCLES[m]).join(' / ')}</span>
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
      <label className="field"><span className="label">Name</span><input value={ex.name} onChange={(e) => set('name', e.target.value)} /></label>
      <div className="row gap">
        <label className="field grow"><span className="label">Equipment</span>
          <select value={ex.equipment} onChange={(e) => set('equipment', e.target.value)}>
            <option value="dumbbell">Dumbbell</option>
            <option value="machine">Multi-press machine (max {machineMax}kg)</option>
            <option value="bodyweight">Bodyweight</option>
            <option value="other">Other</option>
          </select></label>
        <label className="field grow"><span className="label">3D movement</span>
          <select value={ex.anim} onChange={(e) => set('anim', e.target.value)}>
            {Object.entries(MOVEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
      </div>
      <div className="row gap">
        <label className="field"><span className="label">Min reps</span><input inputMode="numeric" value={ex.repMin} onChange={(e) => set('repMin', e.target.value)} /></label>
        <label className="field"><span className="label">Max reps</span><input inputMode="numeric" value={ex.repMax} onChange={(e) => set('repMax', e.target.value)} /></label>
        <label className="field"><span className="label">Rest (s)</span><input inputMode="numeric" value={ex.rest} onChange={(e) => set('rest', e.target.value)} /></label>
      </div>
      <div className="label">Primary muscles</div>
      <div className="tags">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className={'tag' + (ex.primary.includes(k) ? ' solid' : '')} onClick={() => toggle('primary', k)}>{v}</button>)}</div>
      <div className="label">Secondary muscles</div>
      <div className="tags">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className={'tag' + (ex.secondary.includes(k) ? ' accent' : '')} onClick={() => toggle('secondary', k)}>{v}</button>)}</div>
      <label className="field"><span className="label">Note</span><input value={ex.note} onChange={(e) => set('note', e.target.value)} /></label>
      <label className="field"><span className="label">Focus cues (one per line)</span><textarea rows={3} value={ex.cuesText} onChange={(e) => set('cuesText', e.target.value)} /></label>
      <label className="field"><span className="label">Avoid (one per line)</span><textarea rows={2} value={ex.avoidText} onChange={(e) => set('avoidText', e.target.value)} /></label>
      <label className="field"><span className="label">Video link</span><input value={ex.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" /></label>
      <button className="btn primary block" onClick={save}>Save</button>
    </Sheet>
  );
}
