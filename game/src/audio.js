// Emberline GP — every sound synthesised with WebAudio: engine hum,
// countdown beeps, pickups, boosts, spins and the finish jingle.
// No audio files, no network. Starts on the first user gesture.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}
export function isMuted() { return muted; }

// Engine pitch follows the player's speed and boost state.
export function engineSound(speed01, boosting) {
  if (!ctx || muted || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(62 + speed01 * 165 + (boosting ? 55 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(0.018 + speed01 * 0.03, t, 0.09);
}
export function engineOff() {
  if (ctx && engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.12),
  goBeep: () => tone(880, 0.42, 'square', 0.16),
  pickup: () => { tone(660, 0.1, 'sine', 0.15); tone(990, 0.16, 'sine', 0.15, null, 0.08); },
  boost: () => tone(320, 0.45, 'sawtooth', 0.1, 980),
  driftReady: () => tone(1320, 0.12, 'triangle', 0.13),
  spin: () => tone(720, 0.55, 'triangle', 0.16, 140),
  shieldBlock: () => tone(520, 0.2, 'triangle', 0.16, 780),
  shellFire: () => tone(240, 0.3, 'sawtooth', 0.1, 720),
  lap: () => { tone(784, 0.14, 'triangle', 0.15); tone(1046, 0.22, 'triangle', 0.15, null, 0.12); },
  bump: () => tone(120, 0.12, 'sine', 0.18, 60),
  finish: () => [523, 659, 784, 1046].forEach((f, i) =>
    tone(f, 0.34, 'triangle', 0.17, null, i * 0.16)),
};
