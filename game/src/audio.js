// Synthesised sound: engine hum, drift squeal, item chimes, hits and a
// small chiptune loop. Everything is WebAudio oscillators — no audio files,
// no network. Audio only starts after a user gesture (browser policy).

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let driftOsc = null;
let driftGain = null;
let musicTimer = 0;
let musicStep = 0;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 900;
  engineOsc.connect(engineFilter).connect(engineGain).connect(master);
  engineOsc.start();
  driftOsc = ctx.createOscillator();
  driftOsc.type = 'triangle';
  driftOsc.frequency.value = 1400;
  driftGain = ctx.createGain();
  driftGain.gain.value = 0;
  driftOsc.connect(driftGain).connect(master);
  driftOsc.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function blip(freq, dur, type = 'square', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  count(final) { blip(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.2); },
  pickup() { blip(660, 0.1, 'square', 0.14); blip(990, 0.14, 'square', 0.14, null, 0.08); },
  roulette() { blip(1200, 0.05, 'square', 0.07); },
  boost() { blip(300, 0.45, 'sawtooth', 0.16, 1400); },
  shield() { blip(520, 0.3, 'sine', 0.18, 780); },
  fire() { blip(1500, 0.22, 'sawtooth', 0.12, 500); },
  hit() { blip(220, 0.35, 'sawtooth', 0.2, 60); blip(90, 0.3, 'square', 0.18, 45, 0.02); },
  spin() { blip(900, 0.6, 'triangle', 0.16, 200); },
  bump() { blip(140, 0.12, 'square', 0.14, 80); },
  lap() { blip(784, 0.14, 'square', 0.16); blip(1047, 0.22, 'square', 0.16, null, 0.12); },
  finalLap() { [659, 784, 1047].forEach((f, i) => blip(f, 0.2, 'square', 0.17, null, i * 0.13)); },
  bell() { blip(1568, 0.7, 'sine', 0.2); blip(2093, 0.6, 'sine', 0.12, null, 0.05); },
  finish() { [523, 659, 784, 1047, 1319].forEach((f, i) => blip(f, 0.32, 'square', 0.17, null, i * 0.15)); },
  select() { blip(740, 0.07, 'square', 0.1); },
  confirm() { blip(587, 0.1, 'square', 0.14); blip(880, 0.16, 'square', 0.14, null, 0.09); },
  eliminate() { blip(400, 0.6, 'sawtooth', 0.18, 70); },
};

// Per-frame engine + drift voices, driven by the player's kart.
export function updateEngine(speedRatio, drifting, boosting) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const freq = 70 + Math.abs(speedRatio) * 260 + (boosting ? 60 : 0);
  engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
  engineGain.gain.setTargetAtTime(0.035 + Math.abs(speedRatio) * 0.05, t, 0.08);
  driftGain.gain.setTargetAtTime(drifting ? 0.045 : 0, t, 0.05);
  if (drifting) driftOsc.frequency.setTargetAtTime(1250 + Math.sin(t * 30) * 180, t, 0.03);
}
export function stopEngine() {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(0, t, 0.1);
  driftGain.gain.setTargetAtTime(0, t, 0.05);
}

// A bright 8-bar loop in C major pentatonic; bass on beats, lead arpeggio.
const LEAD = [523, 659, 784, 659, 880, 784, 659, 587, 523, 659, 784, 1047, 880, 784, 659, 587];
const BASS = [131, 131, 175, 196, 131, 131, 147, 165];
export function updateMusic(dt, playing) {
  if (!ctx || muted || !playing) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 0.21;
  const step = musicStep++;
  blip(LEAD[step % LEAD.length], 0.18, 'triangle', 0.055);
  if (step % 2 === 0) blip(BASS[(step / 2) % BASS.length], 0.34, 'sine', 0.11);
  if (step % 4 === 2) blip(6000, 0.03, 'square', 0.015);
}
