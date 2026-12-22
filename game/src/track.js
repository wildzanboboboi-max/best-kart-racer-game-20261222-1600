// Emberline GP — the Ashfall circuit: a closed spline, its surfaces,
// item-box rows, boost pads, the dirt shortcut and trackside decor.
// Everything here is deterministic; no randomness at load time.

export const ROAD_HALF = 96;          // half the asphalt width, world units
export const TOTAL_LAPS = 3;

// Centreline control points, clockwise from the start straight (top).
// The shape is a fast top straight, a tightening right-hander, an
// S-bend down the east side, a long southern sweeper, a hairpin in
// the south-west and a climb back to the line.
// Scaled up so a lap runs about half a minute at racing speed:
// three laps is a proper cup race, not a 35-second dash.
const SCALE = 2.2;
const CONTROL = [
  [0, -540], [370, -515], [625, -340], [560, -80], [765, 125],
  [645, 385], [305, 475], [35, 345], [-265, 525], [-605, 435],
  [-705, 140], [-520, -60], [-705, -305], [-435, -505], [-185, -385],
].map(([x, y]) => [x * SCALE, y * SCALE]);

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline densely and precompute arc length + heading.
export const SAMPLES = (() => {
  const pts = [];
  const n = CONTROL.length, per = 36;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  let len = 0;
  return pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const seg = Math.hypot(nx - x, ny - y);
    const s = { x, y, s: len, angle: Math.atan2(ny - y, nx - x), seg };
    len += seg;
    return s;
  }).map((s, i, all) => (s.total = len, s));
})();

export const TRACK_LEN = SAMPLES[0].total;
export const START_S = 0; // the line sits at sample 0, top straight

export function pointAt(s, lane = 0) {
  const wrapped = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  // Binary search the sample at or before this arc length.
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo], b = SAMPLES[(lo + 1) % SAMPLES.length];
  const t = a.seg > 0 ? (wrapped - a.s) / a.seg : 0;
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const nx = -Math.sin(a.angle), ny = Math.cos(a.angle);
  return { x: x + nx * lane, y: y + ny * lane, angle: a.angle, index: lo };
}

// Nearest centreline sample near a hint index (karts move smoothly,
// so a windowed search is exact and cheap). Returns arc length and
// signed lateral offset (positive = left of travel direction).
export function nearestOnTrack(x, y, hint = 0) {
  const n = SAMPLES.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = x - SAMPLES[i].x, dy = y - SAMPLES[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const c = SAMPLES[best];
  const dx = x - c.x, dy = y - c.y;
  const along = dx * Math.cos(c.angle) + dy * Math.sin(c.angle);
  const lateral = -dx * Math.sin(c.angle) + dy * Math.cos(c.angle);
  return { index: best, s: c.s + along, lateral, dist: Math.sqrt(bestD), angle: c.angle };
}

// The dirt shortcut: a chord cutting the north-east loop. Shorter
// than the asphalt, but loose — full speed is impossible on it, so
// it only pays with a boost in hand or clean drift line.
export const SHORTCUT = {
  ax: 415 * SCALE, ay: -505 * SCALE,
  bx: 575 * SCALE, by: -95 * SCALE, half: 58,
};

function distToSegment(x, y, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const t = Math.max(0, Math.min(1,
    ((x - ax) * abx + (y - ay) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(x - (ax + abx * t), y - (ay + aby * t));
}

// Surface under a point: 'road' | 'dirt' | 'grass', from the lateral
// offset the caller already computed plus the shortcut strip.
export function surfaceAt(x, y, lateral) {
  if (Math.abs(lateral) <= ROAD_HALF) return 'road';
  if (distToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by)
      <= SHORTCUT.half) return 'dirt';
  return 'grass';
}

// Item boxes: rows of three across the road, eight rows a lap, so a
// trailing kart is never far from a comeback chance.
export const ITEM_ROWS = 8;
export function makeItemBoxes() {
  const boxes = [];
  for (let r = 0; r < ITEM_ROWS; r++) {
    const s = (r + 0.55) / ITEM_ROWS * TRACK_LEN;
    for (const lane of [-52, 0, 52]) {
      const p = pointAt(s, lane);
      boxes.push({ x: p.x, y: p.y, s, lane, taken: 0 });
    }
  }
  return boxes;
}

// Boost pads on the racing line: two on straights, one feeding the
// shortcut exit so the brave line can be learned.
export const BOOST_PADS = [0.16, 0.47, 0.83].map((f, i) => {
  const p = pointAt(f * TRACK_LEN, [-30, 25, -15][i]);
  return { x: p.x, y: p.y, angle: p.angle };
});

// Deterministic decor: pines, ember rocks and lanterns scattered off
// the asphalt by a fixed-seed generator, kept clear of road+shortcut.
export const DECOR = (() => {
  let seed = 20261222;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const out = [];
  let guard = 0;
  while (out.length < 560 && guard++ < 12000) {
    const x = -2300 + rand() * 4700, y = -1800 + rand() * 3550;
    let clear = true;
    for (let i = 0; i < SAMPLES.length; i += 6) {
      if (Math.hypot(x - SAMPLES[i].x, y - SAMPLES[i].y) < ROAD_HALF + 42) {
        clear = false; break;
      }
    }
    if (clear && distToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay,
        SHORTCUT.bx, SHORTCUT.by) < SHORTCUT.half + 36) clear = false;
    if (!clear) continue;
    const kind = rand();
    out.push({
      x, y, r: 13 + rand() * 22,
      kind: kind < 0.62 ? 'pine' : kind < 0.85 ? 'rock' : 'lantern',
      shade: rand(),
    });
  }
  return out;
})();

// World bounds for the minimap.
export const BOUNDS = {
  minX: -900 * SCALE, maxX: 960 * SCALE,
  minY: -700 * SCALE, maxY: 660 * SCALE,
};
