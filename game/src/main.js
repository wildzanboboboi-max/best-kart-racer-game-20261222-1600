// Emberline GP — race direction: input, item use, pickups, hazards,
// countdown and finish flow, particles, and the screenshot poses
// (?shot=grid|race|drift|finish) that render the game's own frames.

import { makeItemBoxes, BOOST_PADS, TOTAL_LAPS, TRACK_LEN, pointAt } from './track.js';
import { makeField, stepKart, aiInput, collideKarts, updatePositions } from './karts.js';
import { rollItem, makeSlick, makeShell } from './items.js';
import { render, W, H } from './render.js';
import { initAudio, engineSound, engineOff, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// Deterministic item rolls in screenshot poses; Math.random in play.
let seed = 987654321;
const rand = shot
  ? () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
  : Math.random;

function newRace(phase = 'title') {
  return {
    phase,
    karts: makeField(),
    boxes: makeItemBoxes(),
    slicks: [], shells: [], particles: [], events: [],
    order: null, time: 0, countdown: 3.6, lastCount: 4,
    banner: null, confettiDone: false,
  };
}

let race = newRace();
updatePositions(race);
const keys = new Set();
let elapsed = 0;

function banner(text, seconds = 2.2) {
  race.banner = { text, until: elapsed + seconds };
}

function burst(x, y, color, n = 16, speed = 170) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, v = speed * (0.35 + rand() * 0.85);
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 2.5 + rand() * 4, color,
      life: 0.55 + rand() * 0.5, maxLife: 1,
    });
  }
}

function spinKart(kart, by) {
  if (kart.spin > 0 || kart.flare > 0) return;
  if (kart.shield > 0) {
    kart.shield = 0;
    burst(kart.x, kart.y, '#90e0ef', 18, 200);
    if (kart.isPlayer) { sfx.shieldBlock(); banner('Guard blocked it!'); }
    return;
  }
  kart.spin = 1.15;               // exactly one spin, then control returns
  kart.boost = 0;
  burst(kart.x, kart.y, '#ffd166', 20, 220);
  if (kart.isPlayer) { sfx.spin(); banner('Spun out!'); }
  else if (by && by.isPlayer) banner(`${kart.name} spun!`);
}

function useItem(kart) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boost = Math.max(kart.boost, 1.7);
    burst(kart.x, kart.y, '#fb8500', 14, 150);
    if (kart.isPlayer) sfx.boost();
  } else if (item === 'shield') {
    kart.shield = 9;
    if (kart.isPlayer) banner('Coconut Guard up');
  } else if (item === 'slick') {
    const bx = kart.x - Math.cos(kart.angle) * 44;
    const by = kart.y - Math.sin(kart.angle) * 44;
    race.slicks.push(makeSlick(kart, bx, by));
    if (kart.isPlayer) banner('Slick dropped');
  } else if (item === 'ember') {
    const fx = kart.x + Math.cos(kart.angle) * 42;
    const fy = kart.y + Math.sin(kart.angle) * 42;
    race.shells.push(makeShell(kart, fx, fy, kart.angle));
    if (kart.isPlayer) sfx.shellFire();
  } else if (item === 'flare') {
    kart.flare = 5.5;
    kart.boost = Math.max(kart.boost, 5.5);
    burst(kart.x, kart.y, '#ffd60a', 30, 260);
    if (kart.isPlayer) { sfx.boost(); banner('SOLAR FLARE!'); }
  }
}

function playerInput() {
  const steer = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) +
    (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  return {
    steer,
    throttle: keys.has('w') || keys.has('arrowup') ? 1 : 0,
    brake: keys.has('s') || keys.has('arrowdown'),
    drift: keys.has('shift') || keys.has(' '),
  };
}

function stepRace(dt) {
  race.events.length = 0;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n < race.lastCount && n >= 1) { race.lastCount = n; sfx.countBeep(); }
    if (race.countdown <= 0) {
      race.phase = 'race';
      race.time = 0;
      for (const kart of race.karts) kart.lapStart = 0;
      sfx.goBeep();
      banner('GO!', 1.4);
    }
    return;
  }
  if (race.phase !== 'race') return;
  race.time += dt;

  for (const kart of race.karts) {
    let input;
    if (kart.isPlayer) {
      input = playerInput();
      // Drift release: charge built in the corner pays out as boost.
      const wasDrifting = kart.wasDrifting;
      const charge = kart.driftCharge;
      stepKart(kart, input, race, dt);
      if (wasDrifting && !kart.wasDrifting && charge >= 0.45) {
        kart.boost = Math.max(kart.boost, 0.55 + charge * 0.85);
        sfx.boost();
        burst(kart.x, kart.y, charge >= 1 ? '#ffd60a' : '#90e0ef', 16, 170);
        if (charge >= 1) banner('Drift boost!', 1.2);
      }
      if (kart.drift && charge >= 1 && kart.driftCharge >= 1 &&
          !kart.driftPinged) {
        kart.driftPinged = true; sfx.driftReady();
      }
      if (!kart.drift) kart.driftPinged = false;
    } else {
      input = aiInput(kart, race, dt);
      const wasDrifting = kart.wasDrifting;
      const charge = kart.driftCharge;
      stepKart(kart, input, race, dt);
      if (wasDrifting && !kart.wasDrifting && charge >= 0.7) {
        kart.boost = Math.max(kart.boost, 0.8);
      }
      // Rivals spend items with intent: boosts on straights, shells
      // when someone is ahead, slicks when chased, guard at once.
      kart.aiItemTimer -= dt;
      if (kart.item && kart.aiItemTimer <= 0) {
        const ahead = race.karts.some((o) => o !== kart &&
          o.progress > kart.progress && o.progress - kart.progress < 520);
        const chased = race.karts.some((o) => o !== kart &&
          kart.progress > o.progress && kart.progress - o.progress < 420);
        if (kart.item === 'shield' || kart.item === 'flare' ||
            (kart.item === 'chili' && Math.abs(input.steer) < 0.35) ||
            (kart.item === 'ember' && ahead) ||
            (kart.item === 'slick' && chased)) {
          useItem(kart);
        }
        kart.aiItemTimer = 0.8 + rand() * 1.6;
      }
    }

    // Item-box pickup.
    if (!kart.item) {
      for (const box of race.boxes) {
        if (box.taken > 0) continue;
        if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
          box.taken = 6;
          kart.item = rollItem(kart.position, rand);
          kart.aiItemTimer = 1 + rand() * 2.5;
          burst(box.x, box.y, '#ffe66d', 14, 160);
          if (kart.isPlayer) sfx.pickup();
          break;
        }
      }
    }
    // Boost pads.
    for (const pad of BOOST_PADS) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 46) {
        if (kart.boost < 0.9) {
          kart.boost = 0.95;
          if (kart.isPlayer) sfx.boost();
        }
      }
    }
    // Dust while sliding or off-road.
    const speed = Math.hypot(kart.vx, kart.vy);
    if ((kart.drift || kart.surface !== 'road') && speed > 150 && rand() < 0.55) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 22,
        y: kart.y - Math.sin(kart.angle) * 22,
        vx: -kart.vx * 0.14, vy: -kart.vy * 0.14,
        r: 4 + rand() * 6,
        color: kart.surface === 'road' ? 'rgba(230,230,230,0.8)' : 'rgba(156,102,68,0.85)',
        life: 0.5, maxLife: 0.5,
      });
    }
  }

  collideKarts(race);
  updatePositions(race);

  for (const box of race.boxes) box.taken = Math.max(0, box.taken - dt);

  race.slicks = race.slicks.filter((slick) => {
    slick.age += dt;
    if (slick.age > 22) return false;
    for (const kart of race.karts) {
      if (kart === slick.owner && slick.age < 1.2) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < slick.r + 16) {
        spinKart(kart, slick.owner);
        return false;
      }
    }
    return true;
  });

  race.shells = race.shells.filter((shell) => {
    shell.age += dt;
    shell.x += shell.vx * dt;
    shell.y += shell.vy * dt;
    if (rand() < 0.8) {
      race.particles.push({
        x: shell.x, y: shell.y, vx: 0, vy: -24,
        r: 4 + rand() * 4, color: 'rgba(251,133,0,0.85)',
        life: 0.35, maxLife: 0.35,
      });
    }
    if (shell.age > 2.6) return false;
    for (const kart of race.karts) {
      if (kart === shell.owner && shell.age < 0.35) continue;
      if (Math.hypot(kart.x - shell.x, kart.y - shell.y) < shell.r + 19) {
        spinKart(kart, shell.owner);
        return false;
      }
    }
    return true;
  });

  race.particles = race.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.94; p.vy *= 0.94;
    return p.life > 0;
  });

  for (const ev of race.events) {
    if (ev.type === 'bump') sfx.bump();
    else if (ev.type === 'hit') spinKart(ev.kart, ev.by);
    else if (ev.type === 'lap') {
      if (ev.lap === TOTAL_LAPS) { banner('FINAL LAP!'); sfx.lap(); }
      else if (ev.lap <= TOTAL_LAPS) { banner(`Lap ${ev.lap} of ${TOTAL_LAPS}`); sfx.lap(); }
    } else if (ev.type === 'finish' && ev.kart.isPlayer) {
      race.phase = 'finished';
      updatePositions(race);
      sfx.finish();
      engineOff();
      status.textContent =
        `Finished ${ev.kart.position} of 8 in the Ashfall Kart Cup.`;
    }
  }
}

// ---- Screenshot poses: real frames of the game's own code, set up
// deterministically so the cover shows the complete kart racer.
function pose(name) {
  race = newRace('race');
  const place = (kart, s, lane, speed) => {
    const p = pointAt(s, lane);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = Math.cos(p.angle) * speed;
    kart.vy = Math.sin(p.angle) * speed;
    kart.hint = p.index; kart.s = s; kart.lastS = s;
    kart.progress = s; kart.lateral = lane;
  };
  if (name === 'grid') {
    race.phase = 'countdown';
    race.countdown = 2.4; race.lastCount = 3;
    // Nudge the camera anchor: player sits mid-grid as built.
  } else if (name === 'race') {
    // Player mid-pack with rivals ahead and behind, item row in frame.
    const base = 2980;
    const offsets = [0, 150, -130, 300, -270, 440, -400, 570];
    race.karts.forEach((kart, i) => {
      place(kart, base + offsets[i], [-18, 38, -48, 55, 6, -58, 24, -34][i], 330);
      kart.lap = 2; kart.progress += TRACK_LEN; // lap 2 of 3 on the HUD
    });
    race.karts[0].item = 'ember';
    race.karts[1].shield = 6;
    race.time = 38.6;
    race.karts[0].bestLap = 27.4;
    banner('Lap 2 of 3', 99);
  } else if (name === 'drift') {
    const base = 1180;
    const offsets = [0, 170, -150, 330, -300, 480, -440, 610];
    race.karts.forEach((kart, i) => {
      place(kart, base + offsets[i], [-22, 44, -52, 58, 8, -55, 26, -30][i], 350);
      kart.lap = 2; kart.progress += TRACK_LEN;
    });
    const player = race.karts[0];
    player.drift = 1; player.driftCharge = 1.25; player.boost = 1.4;
    player.item = 'chili';
    race.time = 52.3;
    race.karts[0].bestLap = 26.8;
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: player.x - 30 - rand() * 90, y: player.y + (rand() - 0.5) * 70,
        vx: -60, vy: 0, r: 3 + rand() * 6,
        color: i % 3 ? 'rgba(255,214,10,0.9)' : 'rgba(230,230,230,0.85)',
        life: 0.8, maxLife: 0.8,
      });
    }
    banner('Drift boost!', 99);
  } else if (name === 'finish') {
    // Rivals on their final approach to the line, player just over it.
    race.karts.forEach((kart, i) => {
      const s = TRACK_LEN - 240 - i * 95;
      place(kart, s, [-42, 40, -12, 54, 2, -56, 24, -32][i], 300);
      kart.lap = 3; kart.progress = TRACK_LEN * 2 + s;
    });
    const player = race.karts[0];
    place(player, 190, 0, 360);
    player.progress = TRACK_LEN * 3 + 190;
    player.lap = 4; player.finished = true; player.finishTime = 84.4;
    player.bestLap = 26.1;
    race.karts[1].finished = true; race.karts[1].finishTime = 86.9;
    race.time = 84.4;
    race.phase = 'finished';
    for (let i = 0; i < 90; i++) {
      race.particles.push({
        x: player.x + (rand() - 0.5) * 900,
        y: player.y + (rand() - 0.5) * 560,
        vx: (rand() - 0.5) * 60, vy: 40 + rand() * 80,
        r: 3 + rand() * 5,
        color: ['#ffd166', '#e63946', '#2a9d8f', '#4361ee', '#f4845f'][i % 5],
        life: 1.4, maxLife: 1.4,
      });
    }
  }
  updatePositions(race);
}

function startRace() {
  initAudio();
  race = newRace('countdown');
  updatePositions(race);
  status.textContent = 'Ashfall Kart Cup: countdown started.';
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
  keys.add(key);
  initAudio();
  if (key === 'enter' && (race.phase === 'title' || race.phase === 'finished')) startRace();
  else if (key === 'r' && race.phase !== 'title') startRace();
  else if (key === 'p') {
    if (race.phase === 'race') { race.phase = 'paused'; engineOff(); }
    else if (race.phase === 'paused') race.phase = 'race';
  } else if (key === 'm') {
    banner(toggleMute() ? 'Muted' : 'Sound on', 1.2);
  } else if ((key === 'e' || key === 'f') && race.phase === 'race') {
    useItem(race.karts[0]);
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (race.phase === 'title' || race.phase === 'finished') startRace();
  else if (race.phase === 'race') useItem(race.karts[0]);
});

if (shot) pose(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (!shot) {
    // Fixed substeps keep kart contact stable at any refresh rate.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
    const player = race.karts[0];
    if (race.phase === 'race') {
      engineSound(Math.min(1, Math.hypot(player.vx, player.vy) / 420),
        player.boost > 0);
    }
  }
  render(ctx, race, elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
