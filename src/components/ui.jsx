import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Plus } from 'lucide-react';
import { COLOR } from '../design/tokens.js';

export function Ring({ pct, size = 64, stroke = 6, color = 'var(--c-accent)', track = 'var(--c-border)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="butt"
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
        {title && (
          <div className="sheet-head">
            <h2 className="h3">{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

// Oversized numeric input: label, big value, then a full-width minus / plus row.
export function Stepper({ value, onChange, step = 1, min = 0, label, unit }) {
  const num = value === '' ? '' : Number(value);
  const set = (v) => onChange(Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="numfield">
      <div className="numfield-top">
        <div className="label">{label}{unit ? ` / ${unit}` : ''}</div>
        <input inputMode="decimal" value={num} placeholder="0" aria-label={label}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value.replace(',', '.')) || 0)} />
      </div>
      <div className="numfield-ctl">
        <button onClick={() => set((num || 0) - step)} aria-label={`minus ${step}`}><Minus size={22} /></button>
        <button onClick={() => set((num || 0) + step)} aria-label={`plus ${step}`}><Plus size={22} /></button>
      </div>
    </div>
  );
}

export function Meter({ pct, thin }) {
  return <div className={'meter' + (thin ? ' thin' : '')}><i style={{ width: Math.max(0, Math.min(1, pct)) * 100 + '%' }} /></div>;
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
const CONFETTI = [COLOR.volt, COLOR.chalk, COLOR.ash, COLOR.volt];

export function Confetti() {
  const [bursts, setBursts] = useState([]);
  useEffect(() => {
    confettiFn = (n) => {
      const id = Math.random();
      const pieces = Array.from({ length: n }, (_, i) => ({
        i, x: Math.random() * 100, d: 1.3 + Math.random() * 1.3, delay: Math.random() * 0.25,
        c: CONFETTI[i % CONFETTI.length], r: Math.random() * 360, s: 4 + Math.random() * 6,
      }));
      setBursts((b) => [...b, { id, pieces }]);
      setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 3000);
    };
  }, []);
  return createPortal(
    <div className="confetti">
      {bursts.flatMap((b) => b.pieces.map((p) => (
        <i key={b.id + '-' + p.i} style={{ left: p.x + '%', background: p.c, width: p.s, height: p.s, animationDuration: p.d + 's', animationDelay: p.delay + 's', transform: `rotate(${p.r}deg)` }} />
      )))}
    </div>,
    document.body,
  );
}

export function LineChart({ points, height = 140, color = COLOR.volt, unit = '' }) {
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
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" aria-hidden="true">
      <defs>
        <pattern id={gid} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" fill={color} opacity=".35" />
        </pattern>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={pad} x2={W - pad} y1={pad + f * (H - pad * 2)} y2={pad + f * (H - pad * 2)} stroke={COLOR.steel} strokeWidth="1" />)}
      <path d={area} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="miter" />
      {points.map((p, i) => <rect key={i} x={X(i) - (p.pr ? 4 : 2.5)} y={Y(p.y) - (p.pr ? 4 : 2.5)} width={p.pr ? 8 : 5} height={p.pr ? 8 : 5} fill={p.pr ? color : COLOR.carbon} stroke={color} strokeWidth="1.5" />)}
      <text x={pad} y={14} className="chart-t">{max.toFixed(1)}{unit}</text>
      <text x={pad} y={H - 6} className="chart-t">{min.toFixed(1)}{unit}</text>
    </svg>
  );
}
