import { getState } from './store.js';
import { sentences, chunk, clipFile } from './voicekey.js';

let ctx;
// Audio Session API (Safari 16.4+).
//  mix:  'ambient'  - plays alongside Spotify, but iPhone mutes it when the silent switch is on.
//  loud: 'playback' - plays even on silent, but iPhone may pause other music.
export function applySoundMode() {
  const type = getState().settings.soundMode === 'loud' ? 'playback' : 'ambient';
  try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch {}
}

let speechUnlocked = false;
const loud = () => getState().settings.soundMode === 'loud';
function ensureCtx() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
  return ctx;
}
export function unlockAudio() {
  applySoundMode();
  ensureCtx();
  if (getState().settings.voice) prefetchVoice();
  // iPhone's own speech engine pauses Spotify, so it is only used in "Always audible" mode.
  // iOS only lets speech start from a tap: speaking once inside a tap unlocks it for later.
  if (!speechUnlocked && loud() && getState().settings.voice && 'speechSynthesis' in window) {
    speechUnlocked = true;
    try { const u = new SpeechSynthesisUtterance('.'); u.volume = 0.01; u.rate = 2; keep = u; window.speechSynthesis.speak(u); } catch {}
  }
}

// Recorded coach voice: clips in /voice, played through Web Audio so they mix over music.
let keysP = null, keys = null;
const bufs = new Map();
let playing = [], gen = 0, prefetched = false;
function loadKeys() {
  keysP = keysP || fetch('/voice/keys.json').then((r) => r.json()).then((a) => (keys = new Set(a))).catch(() => { keysP = null; return null; });
  return keysP;
}
function clip(key) {
  if (!bufs.has(key)) {
    const p = fetch('/voice/' + clipFile(key)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then((b) => new Promise((ok, no) => ensureCtx().decodeAudioData(b, ok, no)));
    p.catch(() => bufs.delete(key));
    bufs.set(key, p);
  }
  return bufs.get(key);
}
// Pull every clip into the offline cache once, quietly, so the coach works with no signal.
function prefetchVoice() {
  if (prefetched) return;
  prefetched = true;
  loadKeys().then(async (ks) => {
    if (!ks) { prefetched = false; return; }
    for (const k of ks) { try { await fetch('/voice/' + clipFile(k)); } catch { return; } }
  });
}
export function stopVoice() {
  gen++;
  playing.forEach((n) => { try { n.stop(); } catch {} });
  playing = [];
  try { window.speechSynthesis?.cancel(); } catch {}
}
// Plays a line from clips. Resolves to false when some words have no recording.
async function playClips(text) {
  const my = ++gen;
  const ks = await loadKeys();
  if (!ks) return false;
  const parts = [];
  let missing = false;
  for (const sn of sentences(text)) {
    for (const k of chunk(sn, (x) => ks.has(x))) { if (k) parts.push(k); else missing = true; }
    parts.push(null); // pause between sentences
  }
  if (missing && loud()) return false;
  if (!parts.some(Boolean)) return false;
  const ac = ensureCtx();
  let buffers;
  try { buffers = await Promise.all(parts.map((k) => (k ? clip(k) : null))); } catch { return false; }
  if (my !== gen || !ac) return true;
  playing.forEach((n) => { try { n.stop(); } catch {} });
  playing = [];
  let t = ac.currentTime + 0.04;
  const out = ac.createGain();
  out.gain.value = 1;
  out.connect(ac.destination);
  buffers.forEach((b) => {
    if (!b) { t += 0.12; return; }
    const src = ac.createBufferSource();
    src.buffer = b;
    src.connect(out);
    src.start(t);
    playing.push(src);
    t += b.duration + 0.03;
  });
  return true;
}

let keep = null; // iOS can garbage-collect a playing utterance and cut it off; hold a reference.
let voice;
function pickVoice() {
  if (voice !== undefined) return voice;
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return null;
  const en = all.filter((v) => /^en[-_]/i.test(v.lang));
  voice = ['Daniel', 'Samantha', 'Karen', 'Google UK English Male', 'Google US English'].map((n) => en.find((v) => v.name.startsWith(n))).find(Boolean) || en[0] || null;
  return voice;
}

// Turns on-screen call text into something that sounds right out loud.
export const spoken = (t) => String(t)
  .replace(/\s*·\s*/g, ', ').replace(/:\s*/g, ', ').replace(/\bL\b/g, 'left').replace(/\bR\b/g, 'right')
  .replace(/1-2s\b/g, 'one twos').replace(/\(([^)]*)\)/g, '').replace(/\s+/g, ' ').trim();

export function speak(text, { force = false } = {}) {
  const st = getState().settings;
  if ((!st.voice && !force) || !text) return;
  playClips(text).then((ok) => { if (!ok && loud()) systemSpeak(text); });
}

// iPhone's built-in speech. Pauses other audio, so only used in "Always audible" mode.
function systemSpeak(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.lang = v?.lang || 'en-US';
    u.rate = 1.05;
    u.volume = 1;
    keep = u;
    synth.resume();
    if (synth.speaking || synth.pending) { synth.cancel(); setTimeout(() => synth.speak(u), 90); }
    else synth.speak(u);
  } catch {}
}

export function beep(freq = 880, dur = 0.12, vol = 0.25) {
  if (!getState().settings.sound) return;
  try {
    unlockAudio();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {}
}

export function fanfare() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.16, 0.2), i * 110));
}

export function buzz(pattern = [60]) {
  try { navigator.vibrate?.(pattern); } catch {}
}

export async function enableNotifications() {
  if (!('Notification' in window)) return 'unsupported';
  const p = await Notification.requestPermission();
  return p;
}

export async function notify(title, body, tag) {
  const s = getState().settings;
  if (!s.notifications || !('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag, icon: '/icon-192.png', badge: '/icon-192.png' });
    else new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}

let wakeLock = null;
export async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}
