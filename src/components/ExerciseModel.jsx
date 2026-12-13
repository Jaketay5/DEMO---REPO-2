import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2, Play } from 'lucide-react';
import { MUSCLES } from '../data/exercises.js';

let modPromise;
const loadThree = () => (modPromise ||= import('../three/mannequin.js'));

function Canvas3D({ ex, interactive, speed = 1, className }) {
  const ref = useRef();
  const viewer = useRef();
  useEffect(() => {
    let alive = true;
    let ro, io;
    loadThree().then(({ createViewer }) => {
      if (!alive || !ref.current) return;
      const v = createViewer(ref.current, { interactive });
      viewer.current = v;
      v.setAnim(ex.anim, { primary: ex.primary, secondary: ex.secondary });
      const el = ref.current;
      const fit = () => v.resize(el.clientWidth || 1, el.clientHeight || 1);
      fit();
      ro = new ResizeObserver(fit);
      ro.observe(el);
      io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.start() : v.stop()));
      io.observe(el);
    });
    return () => {
      alive = false;
      ro?.disconnect();
      io?.disconnect();
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, [ex.id, ex.anim, interactive]);
  useEffect(() => viewer.current?.setSpeed(speed), [speed]);
  return <canvas ref={ref} className={className} />;
}

export function ExerciseModelMini({ ex }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="model-mini" onClick={() => setOpen(true)} aria-label="Expand 3D demo">
        <Canvas3D ex={ex} className="model-canvas" />
        <span className="model-expand"><Maximize2 size={14} /></span>
      </button>
      {open && <ExerciseModelFull ex={ex} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ExerciseModelFull({ ex, onClose }) {
  const [speed, setSpeed] = useState(1);
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="model-full" onClick={(e) => e.stopPropagation()}>
        <div className="row between gap">
          <div>
            <div className="label">3D demo · drag to rotate</div>
            <h2 className="h2" style={{ marginTop: 6 }}>{ex.name}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="model-stage">
          <Canvas3D ex={ex} interactive speed={speed} className="model-canvas" />
        </div>
        <div className="seg">
          {[0.5, 1, 1.5].map((s) => (
            <button key={s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>{s}x</button>
          ))}
        </div>
        <div className="tags">
          {ex.primary.map((m) => <span key={m} className="tag accent">{MUSCLES[m]}</span>)}
          {ex.secondary.map((m) => <span key={m} className="tag">{MUSCLES[m]}</span>)}
        </div>
        <ExerciseNotes ex={ex} />
      </div>
    </div>,
    document.body,
  );
}

export function ExerciseNotes({ ex }) {
  if (!ex.cues.length && !ex.avoid.length && !ex.link && !ex.note) return null;
  return (
    <div className="notes">
      {ex.note && <div className="muted">{ex.note}</div>}
      {ex.cues.length > 0 && (
        <>
          <div className="label">Focus</div>
          <ul>{ex.cues.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </>
      )}
      {ex.avoid.length > 0 && (
        <>
          <div className="label danger">Avoid</div>
          <ul>{ex.avoid.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </>
      )}
      {ex.link && <a href={ex.link} target="_blank" rel="noreferrer" className="link"><Play size={14} /> Watch reference video</a>}
    </div>
  );
}
