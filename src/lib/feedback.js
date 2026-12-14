import { getState } from './store.js';

let ctx;
// Audio Session API (Safari 16.4+).
//  mix:  'ambient'  - plays alongside Spotify, but iPhone mutes it when the silent switch is on.
//  loud: 'playback' - plays even on silent, but iPhone may pause other music.
export function applySoundMode() {
  const type = getState().settings.soundMode === 'loud' ? 'playback' : 'ambient';
  try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch {}
}

let speechUnlocked = false;
export function unlockAudio() {
  applySoundMode();
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
  // iOS only lets speech start from a tap: speaking once inside a tap unlocks it for later.
  // Only when the voice coach is on: iPhone's speech engine can pause Spotify.
  if (!speechUnlocked && getState().settings.voice && 'speechSynthesis' in window) {
    speechUnlocked = true;
    try { const u = new SpeechSynthesisUtterance('.'); u.volume = 0.01; u.rate = 2; keep = u; window.speechSynthesis.speak(u); } catch {}
  }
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
  const s = getState().settings;
  if ((!s.voice && !force) || !text || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.lang = v?.lang || 'en-US';
    u.rate = 1.05;
    u.volume = 1;
    keep = u;
    synth.resume(); // iOS sometimes leaves the queue paused
    // iOS drops an utterance queued in the same tick as cancel(); give it a beat.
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
