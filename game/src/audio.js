// All sound is synthesized live with Web Audio: no audio files, no network. Every effect is
// a short oscillator/noise burst built from scratch.

/** Lazily-created AudioContext; created on the first user gesture so browsers allow it. */
let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** One short tone: frequency slides from `from` to `to` over `duration` seconds. */
function tone(from, to, duration, type, volume, when = 0) {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** A burst of filtered noise, for sizzles and pops. */
function noiseBurst(duration, volume, filterFreq, when = 0) {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

/** A coin landing in the till: two bright pings. */
export function sfxCoin() {
  tone(1320, 1320, 0.07, 'sine', 0.16);
  tone(1760, 1760, 0.12, 'sine', 0.16, 0.07);
}

/** A wok sizzle when a dish starts cooking. */
export function sfxSizzle() {
  noiseBurst(0.5, 0.12, 5200);
}

/** A happy slurp when a customer finishes eating. */
export function sfxSlurp() {
  tone(620, 180, 0.28, 'sine', 0.14);
  tone(880, 260, 0.2, 'triangle', 0.08, 0.1);
}

/** A short success jingle for day end / win. */
export function sfxJingle() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((note, i) => tone(note, note, 0.16, 'triangle', 0.16, i * 0.11));
}

/** A dull thud for an angry customer walking out. */
export function sfxGrumble() {
  tone(220, 110, 0.25, 'sawtooth', 0.08);
}

/** A soft click for menus and buttons. */
export function sfxClick() {
  tone(900, 700, 0.05, 'square', 0.06);
}

/** A cash-register cha-ching when a stall is built. */
export function sfxBuild() {
  tone(392, 392, 0.1, 'triangle', 0.14);
  tone(523, 523, 0.1, 'triangle', 0.14, 0.09);
  tone(659, 659, 0.18, 'triangle', 0.16, 0.18);
}
