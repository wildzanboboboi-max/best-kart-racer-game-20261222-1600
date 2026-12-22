// Emberline GP — items: what the boxes give, weighted by race
// position so the back of the field gets the comeback tools and the
// leader mostly gets defence. Original names, drawn as icons.

// Icons are drawn as shapes in render.js (drawItemIcon), keyed by id.
export const ITEMS = {
  chili:  { name: 'Chili Boost',   blurb: 'a burst of speed' },
  shield: { name: 'Coconut Guard', blurb: 'blocks one hit' },
  slick:  { name: 'Oil Slick',     blurb: 'drop it behind you' },
  ember:  { name: 'Ember Shell',   blurb: 'fires straight ahead' },
  flare:  { name: 'Solar Flare',   blurb: 'untouchable + fast' },
};

// position is 1-based in an 8-kart field.
export function rollItem(position, rand) {
  const table = position <= 2
    ? [['shield', 38], ['slick', 34], ['chili', 20], ['ember', 8]]
    : position <= 5
      ? [['chili', 34], ['ember', 28], ['shield', 20], ['slick', 18]]
      : [['chili', 36], ['ember', 26], ['flare', 22], ['shield', 16]];
  let total = 0;
  for (const [, w] of table) total += w;
  let roll = rand() * total;
  for (const [id, w] of table) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return 'chili';
}

// A dropped slick: spins the first kart that touches it (not its
// owner, briefly), then is gone. One hit, exactly once.
export function makeSlick(owner, x, y) {
  return { owner, x, y, r: 26, age: 0, dead: false };
}

// An ember shell: straight, fast, spins the first kart it meets.
export function makeShell(owner, x, y, angle) {
  return {
    owner, x, y, angle,
    vx: Math.cos(angle) * 620, vy: Math.sin(angle) * 620,
    r: 15, age: 0, dead: false,
  };
}
