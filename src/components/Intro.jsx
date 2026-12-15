import { useEffect, useRef, useState } from 'react';

// Launch intro, "Psychedelic pulse": warped light pulses bloom in from the top and bottom
// edges in violet, lime, icy blue and amber, the bulldog head glows in open dark space,
// then "Lock in". Tap anywhere to skip. About 3.8 s.

const TOTAL = 3.8;
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

const VERT = `attribute vec2 a; varying vec2 v; void main(){ v = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 v;
uniform vec2 uRes;
uniform float uT, uOn, uPart, uSeed;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }

const vec3 VIOLET = vec3(0.48, 0.24, 1.0);
const vec3 LIME   = vec3(0.83, 1.0, 0.25);
const vec3 ICE    = vec3(0.61, 0.91, 1.0);
const vec3 AMBER  = vec3(1.0, 0.70, 0.25);

// Light at a point: smooth, warped pulses that bow away from the middle.
// Each pulse is nested like neon: violet halo, lime or ice body, white-amber core.
vec3 light(vec2 p, float t) {
  float side = sign(p.y);
  vec2 q = vec2(p.x * 1.1, abs(p.y)) + uSeed;
  float w = fbm(q * 0.75 + vec2(t * 0.10, -t * 0.22));
  float w2 = fbm(q * 1.3 + w * 1.2 + vec2(-t * 0.15, t * 0.08));
  float r = abs(p.y) - 0.62 * p.x * p.x + 0.20 * (w - 0.5) + 0.07 * (w2 - 0.5);
  float clear = 0.20 + 0.14 * uPart;                // negative space around the head
  float reach = smoothstep(clear, clear + 0.40, r);  // light lives toward the edges
  float ph = r * 3.3 - t * 0.95 + w2 * 0.9;
  float idx = floor(ph);
  float f = fract(ph);
  float thick = mix(0.16, 0.42, hash(vec2(idx, side)));   // each pulse its own weight
  float d = abs(f - 0.5) / thick;
  float d2 = d * d;
  float halo = exp(-d2 * 0.45);
  float mid  = exp(-d2 * 0.9);
  float core = exp(-d2 * 3.2);
  float hot  = exp(-d2 * 10.0);
  float hue = fract(hash(vec2(idx, 9.0 + side)) + w * 0.5 + p.x * 0.12);
  vec3 body = mix(LIME, ICE, smoothstep(0.55, 0.9, hue));
  float amber = step(0.55, hash(vec2(idx, 4.0 + side)));
  vec3 col = VIOLET * halo * 0.55 + body * mid * 1.1 + ICE * core * 0.28 + AMBER * hot * (0.2 + 0.8 * amber);
  float bright = smoothstep(0.0, 0.9, r);           // brightest at the very edges
  return col * reach * (0.40 + 0.80 * bright);
}

void main() {
  vec2 uv = v;
  float m = min(uRes.x, uRes.y);
  vec2 p = (uv * uRes - 0.5 * uRes) / m;
  // Chromatic bloom: each channel samples a slightly different scale.
  float ca = 0.003 + 0.004 * length(p);
  vec3 c;
  c.r = light(p * (1.0 + ca), uT).r;
  c.g = light(p, uT).g;
  c.b = light(p * (1.0 - ca), uT).b;
  c *= uOn;
  // Soft diffusion around the brightest light, then gentle tone map.
  c = c / (1.0 + c * 0.55);
  float vig = smoothstep(1.25, 0.25, length(p * vec2(1.0, 0.75)));
  c *= mix(0.85, 1.0, vig);
  float grain = hash(uv * uRes + fract(uT * 7.0) * 91.0) - 0.5;
  c += grain * 0.06;
  gl_FragColor = vec4(c + vec3(0.047), 1.0);
}`;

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

function setupGL(c) {
  const gl = c.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(pr, n);
    const U = { res: u('uRes'), t: u('uT'), on: u('uOn'), part: u('uPart'), seed: u('uSeed') };
    gl.uniform1f(U.seed, Math.random() * 10);
    return (W, H, t) => {
      gl.viewport(0, 0, W, H);
      gl.uniform2f(U.res, W, H);
      gl.uniform1f(U.t, t + 2.0);
      gl.uniform1f(U.on, ease(ramp(t, 0, 0.9)));
      gl.uniform1f(U.part, ease(ramp(t, 1.6, 2.3)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  } catch { return null; }
}

export default function Intro({ title, sub, onDone }) {
  const cv = useRef(null);
  const [t, setT] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) { const id = setTimeout(onDone, 900); return () => clearTimeout(id); }
    const c = cv.current;
    // Rendered at reduced resolution: the light is soft anyway, and it keeps the phone cool.
    const S = Math.min(1, (window.devicePixelRatio || 1) * 0.5);
    const size = () => { c.width = Math.round(innerWidth * S); c.height = Math.round(innerHeight * S); };
    size();
    addEventListener('resize', size);
    const render = setupGL(c);
    const t0 = performance.now();
    let raf, last = -1;
    const frame = (now) => {
      const tt = (now - t0) / 1000;
      if (tt >= TOTAL) { onDone(); return; }
      if (render) render(c.width, c.height, tt);
      const q = Math.round(tt * 30) / 30;
      if (q !== last) { last = q; setT(q); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);

  const skip = () => { if (!leaving) { setLeaving(true); setTimeout(onDone, 260); } };

  const logoIn = ease(ramp(t, 0.25, 0.95));
  const logoOut = ease(ramp(t, 1.6, 1.95));
  const textIn = ease(ramp(t, 1.95, 2.4));
  const textOut = ramp(t, 3.05, 3.4);
  const allOut = ramp(t, 3.4, 3.8);
  const breathe = Math.sin(t * 4.5);

  return (
    <div className={'intro' + (leaving ? ' leaving' : '')} onClick={skip} style={{ opacity: 1 - allOut }} aria-hidden="true">
      <canvas ref={cv} className="intro-light" />
      <div className="intro-center">
        <div className="intro-glow" style={{
          opacity: logoIn * (1 - logoOut),
          transform: `scale(${0.7 + 0.3 * logoIn + 0.35 * logoOut + 0.015 * breathe})`,
          filter: `blur(${(1 - logoIn) * 6 + logoOut * 12}px)`
            + ` drop-shadow(0 0 ${16 + 8 * breathe}px rgba(123,61,255,.55))`
            + ` drop-shadow(0 0 ${6 + 4 * breathe}px rgba(212,255,63,.45))`,
        }}>
          <div className="intro-head-sil" />
          <div className="intro-dog" style={{ backgroundPosition: `${(t / 2.2) * 100}% ${50 + 20 * breathe}%` }} />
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
