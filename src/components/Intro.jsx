import { useEffect, useRef, useState } from 'react';

// Launch intro: blurred arcs ripple out from the middle, the bulldog glows, then "Lock in".
// Tap anywhere to skip. About 3.4 s.

const TOTAL = 3.4;
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

let grainURL = null;
function grain() {
  if (grainURL) return grainURL;
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d');
  const img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainURL = c.toDataURL();
  return grainURL;
}

export default function Intro({ title, sub, onDone }) {
  const cv = useRef(null);
  const [t, setT] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) { const id = setTimeout(onDone, 900); return () => clearTimeout(id); }
    const c = cv.current;
    const g = c.getContext('2d');
    // Drawn at half resolution: it gets blurred anyway, and it keeps the phone cool.
    const S = 0.5;
    const size = () => { c.width = Math.round(innerWidth * S); c.height = Math.round(innerHeight * S); };
    size();
    addEventListener('resize', size);
    const t0 = performance.now();
    let raf, last = -1;
    const frame = (now) => {
      const tt = (now - t0) / 1000;
      if (tt >= TOTAL) { onDone(); return; }
      draw(g, c.width, c.height, tt);
      const q = Math.round(tt * 30) / 30;
      if (q !== last) { last = q; setT(q); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);

  const skip = () => { if (!leaving) { setLeaving(true); setTimeout(onDone, 260); } };

  const logoIn = ease(ramp(t, 0.15, 0.75));
  const logoOut = ease(ramp(t, 1.45, 1.8));
  const textIn = ease(ramp(t, 1.75, 2.15));
  const textOut = ramp(t, 2.75, 3.1);
  const allOut = ramp(t, 3.05, 3.4);

  return (
    <div className={'intro' + (leaving ? ' leaving' : '')} onClick={skip} style={{ opacity: 1 - allOut }} aria-hidden="true">
      <canvas ref={cv} className="intro-arcs" />
      <div className="intro-center">
        <div className="intro-glow" style={{
          opacity: logoIn * (1 - logoOut),
          transform: `scale(${0.55 + 0.45 * logoIn + 0.5 * logoOut})`,
          filter: `blur(${logoOut * 10}px) drop-shadow(0 0 ${18 + 14 * Math.sin(t * 6)}px rgba(212,255,63,.45))`,
        }}>
          <div className="intro-head-sil" />
          <div className="intro-dog" style={{ backgroundPosition: `${(t / 1.6) * 100}% 50%` }} />
        </div>
        <div className="intro-text" style={{
          opacity: textIn * (1 - textOut * 0.85),
          transform: `translateY(${(1 - textIn) * 14}px)`,
          letterSpacing: `${0.02 + (1 - textIn) * 0.18}em`,
          filter: `blur(${(1 - textIn) * 8 + textOut * 3}px)`,
        }}>
          <div className="intro-title">{title}</div>
          {sub && <div className="intro-sub">{sub}</div>}
        </div>
      </div>
      <div className="intro-grain" style={{ backgroundImage: `url(${grain()})` }} />
      <div className="intro-skip">Tap to skip</div>
    </div>
  );
}

// Arcs: mirrored stacks above and below the middle, flowing outward.
function draw(g, W, H, t) {
  g.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2;
  const u = Math.min(W, H);
  const on = ease(ramp(t, 0, 0.7));
  // Logo phase: arcs hug the bulldog. Text phase: they part to clear the words.
  const part = ease(ramp(t, 1.45, 2.1)) * (1 - ramp(t, 2.8, 3.3) * 0.3);
  const d0 = u * (0.27 + 0.2 * part);
  const gap = u * 0.13;
  const flow = (t * gap * 0.9) % gap;
  const n = 6;
  g.lineCap = 'round';
  for (let i = n - 1; i >= 0; i--) {
    const d = d0 + i * gap + flow - gap * 0.6;
    if (d < u * 0.15) continue;
    const k = Math.min(1, (d - d0 * 0.7) / (u * 0.55)); // 0 inner, 1 outer
    const fadeIn = Math.min(1, (d - u * 0.15) / (gap * 1.2));
    const a = on * fadeIn * (0.35 + 0.65 * k);
    const rx = Math.min(W * 0.78, u * 0.12 + d * 0.8);
    const ry = rx * 0.36;
    const th = u * (0.012 + 0.032 * k);
    const pulse = 0.85 + 0.15 * Math.sin(t * 5 - i);
    const span = 0.27 + 0.05 * k;
    for (const dir of [-1, 1]) {
      const y = cy + dir * (d - ry);
      const a0 = dir < 0 ? Math.PI * (1.5 - span) : Math.PI * (0.5 - span);
      const a1 = dir < 0 ? Math.PI * (1.5 + span) : Math.PI * (0.5 + span);
      const arc = (w, col) => { g.beginPath(); g.ellipse(cx, y, rx, ry, 0, a0, a1); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
      arc(th * 2.4, `rgba(60, 80, 18, ${0.5 * a})`);
      arc(th * 1.6, `rgba(212, 255, 63, ${0.85 * a * pulse})`);
      if (k > 0.35) arc(th * 0.7, `rgba(244, 244, 240, ${a * (k - 0.25) * pulse})`);
      if (k > 0.75) arc(th * 0.25, `rgba(255, 140, 60, ${a * (k - 0.6)})`);
    }
  }
}
