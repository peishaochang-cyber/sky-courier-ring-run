// terrain.js — the valley Sky Courier flies over: rolling hills, a river,
// pine woods, a harbour town and the home runway. Pure heightfield maths,
// no assets: the same function colours the ground and decides a crash.

export const WORLD = {
  size: 24000,          // metres, square, centred on the origin
  runway: { x: 0, z: 2600, heading: 0, length: 1400, width: 90 },
  harbour: { x: -5200, z: -3800 },
  town: { x: 4300, z: -2600 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Smooth value noise from a hashed lattice, two octaves.
function lattice(ix, iz) {
  let h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz), b = lattice(ix + 1, iz);
  const c = lattice(ix, iz + 1), d = lattice(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// The river: a lazy S-curve running north to south at x = riverX(z).
export function riverX(z) {
  return -2600 + Math.sin(z * 0.00035) * 1500 + Math.sin(z * 0.0011) * 420;
}

// Ground height in metres at world (x, z). Sea level is 0.
export function groundHeight(x, z) {
  const hills = noise(x * 0.00016 + 9, z * 0.00016 + 3) * 980
              + noise(x * 0.0007, z * 0.0007) * 210;
  const edge = clamp((Math.hypot(x, z) - 7000) / 4200, 0, 1);
  let h = hills * (0.34 + edge * 1.6) - 70;
  // Carve the river valley and the harbour bay.
  const river = Math.abs(x - riverX(z));
  h = Math.min(h, -14 + clamp(river / 260, 0, 1) * 260);
  const bay = Math.hypot(x - WORLD.harbour.x, z - WORLD.harbour.z);
  h = Math.min(h, -18 + clamp((bay - 900) / 1600, 0, 1) * 420);
  // Flatten the airfield plateau around the runway.
  const r = WORLD.runway;
  const along = Math.abs(z - r.z), across = Math.abs(x - r.x);
  const flat = clamp(Math.max((along - r.length / 2 - 500) / 900,
                              (across - 420) / 900), 0, 1);
  return h * flat + 42 * (1 - flat);
}

// What the ground is made of here, for colouring.
export function groundKind(x, z, h) {
  if (h < 2) return 'water';
  if (h < 14) return 'sand';
  const r = WORLD.runway;
  if (Math.abs(x - r.x) < r.width / 2 && Math.abs(z - r.z) < r.length / 2) return 'runway';
  if (Math.abs(x - r.x) < 300 && Math.abs(z - r.z) < r.length / 2 + 260) return 'airfield';
  const town = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  if (town < 1500 && noise(x * 0.004, z * 0.004) > 0.42) return 'town';
  if (h > 520) return 'rock';
  if (h > 330) return 'pine';
  return noise(x * 0.0011 + 40, z * 0.0011) > 0.55 ? 'meadow' : 'field';
}

export const GROUND_COLOURS = {
  water: '#2e6f9e', sand: '#d9c28a', runway: '#3c4148', airfield: '#7fae56',
  town: '#b8a58e', rock: '#8d8578', pine: '#3d6b41', meadow: '#69a84f',
  field: '#93b95c',
};

// The courier route: eight glowing rings strung over the valley, the last
// one lined up with the runway so a good run ends in a landing.
export const RINGS = [
  { x: 0,     y: 320, z: 900,   r: 85 },
  { x: -1500, y: 430, z: -600,  r: 85 },
  { x: -3400, y: 380, z: -2100, r: 80 },
  { x: -5200, y: 300, z: -3800, r: 80 },
  { x: -2400, y: 520, z: -5600, r: 75 },
  { x: 900,   y: 600, z: -6200, r: 75 },
  { x: 4300,  y: 420, z: -2600, r: 80 },
  { x: 2600,  y: 360, z: 400,   r: 80 },
  { x: 0,     y: 240, z: 1500,  r: 90 },
];

// Deterministic scatter (trees, houses, boats) so every flight and every
// screenshot sees the same valley.
export function scatter(seed, count, place) {
  const out = [];
  let s = seed >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < count; i++) {
    const x = (rnd() - 0.5) * WORLD.size * 0.92;
    const z = (rnd() - 0.5) * WORLD.size * 0.92;
    const h = groundHeight(x, z);
    const kind = groundKind(x, z, h);
    if (place(kind, h)) out.push({ x, z, h, kind, s: 0.7 + rnd() * 0.8, rot: rnd() * 6.283 });
  }
  return out;
}
