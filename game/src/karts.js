// Emberline GP — the eight karts: grid placement, arcade physics
// with drift-boost, rival AI that follows racing lines, and race
// progress (lap, position, finish) measured along the centreline.

import { pointAt, nearestOnTrack, surfaceAt, TRACK_LEN, TOTAL_LAPS } from './track.js';

export const RACERS = [
  { name: 'You',   body: '#ffb703', trim: '#7c2d12', helmet: '#fff7e6' },
  { name: 'Bara',  body: '#e63946', trim: '#450a0a', helmet: '#ffe5e5' },
  { name: 'Sinta', body: '#2a9d8f', trim: '#042f2e', helmet: '#e0fff8' },
  { name: 'Kala',  body: '#4361ee', trim: '#11123b', helmet: '#e2e7ff' },
  { name: 'Rimba', body: '#57cc4f', trim: '#14532d', helmet: '#eaffea' },
  { name: 'Tala',  body: '#9d4edd', trim: '#2a0a44', helmet: '#f3e8ff' },
  { name: 'Ombak', body: '#00b4d8', trim: '#083344', helmet: '#e0f7ff' },
  { name: 'Giri',  body: '#f4845f', trim: '#431407', helmet: '#fff1e6' },
];

const TOP_SPEED = 385;       // world units / second on asphalt
const BOOST_SPEED = 545;
const ACCEL = 330;

export function makeField() {
  return RACERS.map((r, i) => {
    // Two-by-four starting grid behind the line, player in P5 so
    // there is a field to chase and items matter from lap one.
    const slot = i === 0 ? 4 : (i <= 4 ? i - 1 : i);
    const row = Math.floor(slot / 2), col = slot % 2;
    const s = -46 - row * 58, lane = col === 0 ? -42 : 42;
    const p = pointAt(s, lane);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
      hint: p.index, s, lateral: lane, surface: 'road',
      lap: 1, progress: s, position: slot + 1,
      item: null, boost: 0, shield: 0, flare: 0, spin: 0,
      drift: 0, driftDir: 0, driftCharge: 0, wasDrifting: false,
      skill: i === 0 ? 1 : 0.9 + ((i * 37) % 10) / 55, // 0.90–1.06
      laneBias: ((i * 53) % 90) - 45,
      aiItemTimer: 2 + (i % 4),
      finished: false, finishTime: null, bestLap: null,
      lapStart: 0, lastS: s, wrongWay: false,
      particles: [],
    };
  });
}

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// Rival steering: aim at a point ahead on the centreline with a
// personal lane offset that breathes through corners; lift off for
// sharp bends, use the shortcut rarely, rubber-band gently so the
// pack stays a race instead of a parade.
function aiInput(kart, race, dt) {
  const speed = Math.hypot(kart.vx, kart.vy);
  const look = 90 + speed * 0.55;
  const lane = Math.sin((kart.s + kart.id * 700) / 620) * 46 + kart.laneBias * 0.4;
  const target = pointAt(kart.s + look, Math.max(-62, Math.min(62, lane)));
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = (want - kart.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const player = race.karts[0];
  const gap = kart.progress - player.progress;
  const band = gap > 900 ? 0.94 : gap < -900 ? 1.045 : 1;
  const corner = Math.abs(diff) > 0.55 ? 0.62 : Math.abs(diff) > 0.3 ? 0.82 : 1;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: corner * band,
    brake: Math.abs(diff) > 0.85 && speed > 250,
    drift: Math.abs(diff) > 0.42 && speed > 260,
    useItem: false, // decided in main with the item rules
    dt,
  };
}

export function stepKart(kart, input, race, dt) {
  const speed = Math.hypot(kart.vx, kart.vy);
  const fwdX = Math.cos(kart.angle), fwdY = Math.sin(kart.angle);
  const fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
  } else {
    // Steering bites harder with speed, and hardest while drifting.
    const drifting = input.drift && Math.abs(input.steer) > 0.15 && fwdSpeed > 150;
    if (drifting && !kart.wasDrifting) {
      kart.driftDir = Math.sign(input.steer);
      kart.driftCharge = 0;
    }
    kart.wasDrifting = drifting;
    kart.drift = drifting ? kart.driftDir : 0;
    if (drifting) kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
    const steerRate = (drifting ? 2.55 : 1.95) *
      Math.min(1, Math.abs(fwdSpeed) / 170) * Math.sign(fwdSpeed || 1);
    kart.angle += input.steer * steerRate * dt;

    const boosting = kart.boost > 0 || kart.flare > 0;
    let top = boosting ? BOOST_SPEED : TOP_SPEED * (kart.isPlayer ? 1 : kart.skill);
    if (kart.surface === 'grass') top = Math.min(top, 165);
    if (kart.surface === 'dirt') top = Math.min(top, boosting ? 430 : 285);

    if (input.throttle > 0 && fwdSpeed < top) {
      const push = ACCEL * input.throttle * (boosting ? 1.5 : 1) * dt;
      kart.vx += fwdX * push; kart.vy += fwdY * push;
    }
    if (input.brake) {
      if (fwdSpeed > 24) { kart.vx -= fwdX * 430 * dt; kart.vy -= fwdY * 430 * dt; }
      else if (fwdSpeed > -120) { kart.vx -= fwdX * 190 * dt; kart.vy -= fwdY * 190 * dt; }
    }

    // Grip: velocity is pulled toward the kart's nose. Drifting
    // loosens that pull, which is what makes the kart slide wide
    // and charges the release boost.
    const grip = drifting ? 2.1 : kart.surface === 'grass' ? 5.5 : 7.5;
    const sp = Math.hypot(kart.vx, kart.vy);
    if (sp > 1) {
      const velAngle = Math.atan2(kart.vy, kart.vx);
      const aligned = angleLerp(velAngle, kart.angle, Math.min(1, grip * dt));
      kart.vx = Math.cos(aligned) * sp;
      kart.vy = Math.sin(aligned) * sp;
    }
    // Rolling drag, heavier off the asphalt.
    const drag = kart.surface === 'road' ? 0.32 : kart.surface === 'dirt' ? 0.85 : 1.7;
    const keep = Math.pow(Math.E, -drag * dt * (fwdSpeed > top ? 2.6 : 1));
    kart.vx *= keep; kart.vy *= keep;
    // Hard cap on speed magnitude: cornering must not let the
    // throttle pump the kart past its top speed sideways.
    const capped = Math.hypot(kart.vx, kart.vy);
    if (capped > top) {
      const scale = (top + (capped - top) * Math.pow(0.02, dt)) / capped;
      kart.vx *= scale; kart.vy *= scale;
    }
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.flare = Math.max(0, kart.flare - dt);

  // Progress along the centreline, unwrapped across the line.
  const near = nearestOnTrack(kart.x, kart.y, kart.hint);
  kart.hint = near.index;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(kart.x, kart.y, near.lateral);
  let ds = near.s - kart.lastS;
  if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
  if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
  kart.lastS = near.s;
  kart.s = near.s;
  kart.progress += ds;
  kart.wrongWay = ds < -0.4 && speed > 60;

  const lapNow = Math.floor(kart.progress / TRACK_LEN) + 1;
  if (lapNow > kart.lap && race.phase === 'race') {
    const lapTime = race.time - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 8) {
      kart.bestLap = kart.bestLap === null ? lapTime : Math.min(kart.bestLap, lapTime);
    }
    kart.lapStart = race.time;
    kart.lap = lapNow;
    if (kart.isPlayer) race.events.push({ type: 'lap', lap: lapNow });
    if (lapNow > TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = race.time;
      race.events.push({ type: 'finish', kart });
    }
  }
}

// Soft kart-to-kart contact: push apart, trade a little speed, and
// a flaring kart spins anyone it touches.
export function collideKarts(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d > 46) continue;
      const nx = dx / d, ny = dy / d, push = (46 - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        a.vx += nx * rel * 0.55; a.vy += ny * rel * 0.55;
        b.vx -= nx * rel * 0.55; b.vy -= ny * rel * 0.55;
        if (a.isPlayer || b.isPlayer) race.events.push({ type: 'bump' });
      }
      if (a.flare > 0 && b.spin <= 0) race.events.push({ type: 'hit', kart: b, by: a });
      if (b.flare > 0 && a.spin <= 0) race.events.push({ type: 'hit', kart: a, by: b });
    }
  }
}

// Rank by finish, then by unwrapped progress.
export function updatePositions(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
  race.order = order;
  return order;
}

export { aiInput };
