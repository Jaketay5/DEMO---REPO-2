import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

export function Ring({ pct, size = 64, stroke = 7, color = 'var(--accent)', track = 'var(--line)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .4s ease' }} />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

export function Sheet({ onClose, children, title }) {
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        {title && (
          <div className="row between sheet-head">
            <h2 className="h2">{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, label, unit }) {
  const num = value === '' ? '' : Number(value);
  const set = (v) => onChange(Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="stepper">
      <div className="stepper-label">{label}</div>
      <div className="stepper-row">
        <button onClick={() => set((num || 0) - step)} aria-label={`minus ${step}`}>−</button>
        <input inputMode="decimal" value={num} placeholder="0"
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value.replace(',', '.')) || 0)} />
        <button onClick={() => set((num || 0) + step)} aria-label={`plus ${step}`}>+</button>
      </div>
      {unit && <div className="stepper-unit">{unit}</div>}
    </div>
  );
}

let toastFn = () => {};
export const toast = (msg, kind = 'info') => toastFn({ msg, kind, id: Math.random() });

export function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    toastFn = (t) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== t.id)), 3200);
    };
  }, []);
  return createPortal(
    <div className="toasts">{items.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.msg}</div>)}</div>,
    document.body,
  );
}

let confettiFn = () => {};
export const confetti = (n = 80) => confettiFn(n);

export function Confetti() {
  const [bursts, setBursts] = useState([]);
  useEffect(() => {
    confettiFn = (n) => {
      const id = Math.random();
      const pieces = Array.from({ length: n }, (_, i) => ({
        i, x: Math.random() * 100, d: 1.4 + Math.random() * 1.4, delay: Math.random() * 0.3,
        c: ['#3ee0c5', '#ff7a45', '#ffd166', '#b18cff', '#ff3d7f'][i % 5], r: Math.random() * 360, s: 6 + Math.random() * 6,
      }));
      setBursts((b) => [...b, { id, pieces }]);
      setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 3200);
    };
  }, []);
  return createPortal(
    <div className="confetti">
      {bursts.flatMap((b) => b.pieces.map((p) => (
        <i key={b.id + '-' + p.i} style={{ left: p.x + '%', background: p.c, width: p.s, height: p.s * 0.45, animationDuration: p.d + 's', animationDelay: p.delay + 's', transform: `rotate(${p.r}deg)` }} />
      )))}
    </div>,
    document.body,
  );
}

export function LineChart({ points, height = 140, color = 'var(--accent)', unit = '' }) {
  const gid = 'cg' + useId().replace(/:/g, '');
  if (points.length < 2) return <div className="empty small">Log 2+ sessions to see the trend.</div>;
  const W = 320, H = height, pad = 24;
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys), max = Math.max(...ys);
  const span = max - min || 1;
  const X = (i) => pad + (i / (points.length - 1)) * (W - pad * 2);
  const Y = (v) => H - pad - ((v - min) / span) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const area = d + ` L${X(points.length - 1)} ${H - pad} L${X(0)} ${H - pad} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={X(i)} cy={Y(p.y)} r={p.pr ? 4.5 : 2.5} fill={p.pr ? '#ffd166' : color} />)}
      <text x={pad} y={14} className="chart-t">{max.toFixed(1)}{unit}</text>
      <text x={pad} y={H - 6} className="chart-t">{min.toFixed(1)}{unit}</text>
    </svg>
  );
}
