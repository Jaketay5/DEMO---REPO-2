// Motion components, recreated in plain React + CSS in the Volt style.
// Inspired by React Bits (Counter, Shuffle, Click Spark) and Magic UI (Number Ticker).
import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Counter: each digit rolls on a vertical strip like a mechanical counter.
export function RollingClock({ text, className = '' }) {
  return (
    <span className={'roll ' + className} aria-label={text}>
      {[...String(text)].map((ch, i) => (/\d/.test(ch) ? (
        <span key={i} className="roll-d" aria-hidden="true">
          <span className="roll-strip" style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>
            {'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}
          </span>
        </span>
      ) : <span key={i} className="roll-sep" aria-hidden="true">{ch}</span>))}
    </span>
  );
}

// Shuffle: letters scramble, then lock in left to right when the text changes.
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export function ShuffleText({ text, className = '', duration = 520 }) {
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (reduced()) { setOut(text); return; }
    const start = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const lock = Math.floor(p * text.length);
      setOut([...text].map((c, i) => (i < lock || c === ' ' || c === '·' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join(''));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return <span className={className} aria-label={text}>{out}</span>;
}

// Click Spark: square volt sparks burst from the tap point.
export function ClickSpark({ children, count = 10 }) {
  const [bursts, setBursts] = useState([]);
  const host = useRef(null);
  const fire = (e) => {
    if (reduced()) return;
    const r = host.current.getBoundingClientRect();
    const id = Math.random();
    setBursts((b) => [...b, { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 600);
  };
  return (
    <div className="spark-host" ref={host} onPointerDown={fire}>
      {children}
      {bursts.map((b) => (
        <span key={b.id} className="spark-burst" style={{ left: b.x, top: b.y }} aria-hidden="true">
          {Array.from({ length: count }, (_, i) => <i key={i} style={{ '--a': `${(360 / count) * i}deg` }} />)}
        </span>
      ))}
    </div>
  );
}

// Number Ticker: counts up to the value with an ease-out.
export function NumberTicker({ value, duration = 900, format = (n) => Math.round(n).toLocaleString(), className = '' }) {
  const [n, setN] = useState(reduced() ? value : 0);
  useEffect(() => {
    if (reduced()) { setN(value); return; }
    const start = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      setN(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={className}>{format(n)}</span>;
}
