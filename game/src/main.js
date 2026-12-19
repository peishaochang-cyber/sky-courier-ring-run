// main.js — Sky Courier: Ring Run. A chase-view flight game over a
// procedural valley: take off from the home strip, thread nine amber
// rings over river, harbour and town, and land back where you started.
// Canvas 2D only, no assets, no network: terrain.js makes the valley,
// aircraft.js flies and draws the plane, hud.js lights the instruments.

import { WORLD, RINGS, groundHeight, groundKind, GROUND_COLOURS, scatter } from './terrain.js';
import { newFlight, stepFlight, drawAircraft, say } from './aircraft.js';
import { drawInstruments, drawScore, drawMessage, drawTitle, drawEnd } from './hud.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const FOCAL = 620;

const trees = scatter(12345, 2600, (kind) => kind === 'pine' || kind === 'meadow');
const houses = scatter(777, 900, (kind) => kind === 'town');
const boats = scatter(4242, 260, (kind) => kind === 'water');
const clouds = scatter(99, 90, () => true).map((c) => ({ ...c, y: 900 + (c.s - 0.7) * 700 }));

let flight = newFlight();
let mode = 'title';            // title | flying | ended
const keys = new Set();
let mouse = null;

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(Number(shot));

function setupShot(n) {
  flight = newFlight();
  if (n === 1) {               // title over the valley
    Object.assign(flight, { x: -900, y: 520, z: 2600, heading: 0.35, speed: 62,
      throttle: 0.8, airborne: true, pitch: 0.04 });
    mode = 'title';
  } else if (n === 2) {        // banking toward the harbour ring
    Object.assign(flight, { x: -4550, y: 340, z: -3150, heading: -0.79, speed: 74,
      throttle: 0.85, airborne: true, roll: -0.42, pitch: 0.02, rings: 3,
      score: 340, time: 96 });
    mode = 'flying';
  } else if (n === 3) {        // final approach over the home strip
    Object.assign(flight, { x: 0, y: 250, z: 4550, heading: 0, speed: 48,
      throttle: 0.35, airborne: true, pitch: -0.07, rings: 9, score: 1080, time: 214 });
    mode = 'flying';
  } else {                     // delivered
    Object.assign(flight, { x: 0, y: 44, z: 2500, heading: 0, speed: 0,
      throttle: 0, airborne: false, landed: true, rings: 9, score: 1280, time: 231 });
    mode = 'ended';
  }
  say(flight, n === 2 ? 'Ring 4 — over the harbour' : n === 3 ? 'Final ring done — bring her home' : '');
}

// ---- camera -------------------------------------------------------------
// World point -> screen, or null behind the camera. Camera rides behind
// and above the plane, looking along its heading, tilted by its pitch.
function project(x, y, z) {
  const dx = x - flight.x, dz = z - flight.z;
  const sin = Math.sin(flight.heading), cos = Math.cos(flight.heading);
  const ahead = dx * sin - dz * cos;
  const right = dx * cos + dz * sin;
  if (ahead < 12) return null;
  const camY = flight.y + 26;
  const horizon = H * 0.46 + flight.pitch * 340;
  return {
    x: W / 2 + (right / ahead) * FOCAL - flight.roll * 60,
    y: horizon + ((camY - y) / ahead) * FOCAL,
    depth: ahead, scale: FOCAL / ahead,
  };
}

function fog(colour, depth) {
  const t = Math.min(1, Math.max(0, (depth - 2600) / 6500));
  if (t <= 0) return colour;
  const n = parseInt(colour.slice(1), 16);
  const mix = (c, sky) => Math.round(c + (sky - c) * t);
  const r = mix(n >> 16, 168), g = mix((n >> 8) & 255, 198), b = mix(n & 255, 224);
  return `rgb(${r},${g},${b})`;
}

// Height shading: sunlit crests, shadowed valley floors.
function shade(colour, h) {
  const n = parseInt(colour.slice(1), 16);
  const t = Math.max(0.72, Math.min(1.22, 0.86 + h / 900));
  const c = (v) => Math.min(255, Math.round(v * t));
  const hex = (v) => c(v).toString(16).padStart(2, '0');
  return `#${hex(n >> 16)}${hex((n >> 8) & 255)}${hex(n & 255)}`;
}

// ---- scenery ------------------------------------------------------------
function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, '#3f7fb8'); sky.addColorStop(0.55, '#87b7d9');
  sky.addColorStop(1, '#dcecf2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = project(flight.x + Math.sin(2.4) * 9000, 2600, flight.z - Math.cos(2.4) * 9000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 150);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,226,150,0.55)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 160, sun.y - 160, 320, 320);
  }
  for (const c of clouds) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.depth > 11000) continue;
    const w = 420 * p.scale * c.s;
    if (w < 6) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.12, 0.36], [0.45, 0.1, 0.4], [0.1, -0.22, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, 6.283);
      ctx.fill();
    }
  }
}

// Ground as a fan of quads in camera space, far rows first, each quad
// coloured by what the terrain is made of there.
function drawGround() {
  const depths = [];
  for (let d = 40; d < 10500; d *= 1.11) depths.push(d);
  const sin = Math.sin(flight.heading), cos = Math.cos(flight.heading);
  const toWorld = (ahead, right) => ({
    x: flight.x + sin * ahead + cos * right,
    z: flight.z - cos * ahead + sin * right,
  });
  for (let i = depths.length - 2; i >= 0; i--) {
    const d0 = depths[i], d1 = depths[i + 1];
    const steps = 44;
    for (let j = 0; j < steps; j++) {
      const r0 = -d1 * 1.25 + (2.5 * d1 * j) / steps;
      const r1 = -d1 * 1.25 + (2.5 * d1 * (j + 1)) / steps;
      const corners = [[d0, r0 * d0 / d1], [d0, r1 * d0 / d1], [d1, r1], [d1, r0]]
        .map(([a, r]) => {
          const w = toWorld(a, r);
          return { w, h: groundHeight(w.x, w.z) };
        });
      const pts = corners.map((c) => project(c.w.x, c.h, c.w.z));
      if (pts.some((p) => !p)) continue;
      const mid = corners[2].w, midH = corners[2].h;
      const kind = groundKind(mid.x, mid.z, midH);
      let colour = GROUND_COLOURS[kind];
      if (kind === 'water') colour = (Math.floor(mid.x / 300) + Math.floor(mid.z / 300)) % 2 ? '#2e6f9e' : '#357aa8';
      ctx.fillStyle = fog(shade(colour, midH), d1);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.closePath(); ctx.fill();
    }
  }
  drawRunwayMarkings();
}

function quad(x0, z0, x1, z1, y, colour) {
  const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => project(x, y, z));
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
  ctx.closePath(); ctx.fill();
}

function drawRunwayMarkings() {
  const r = WORLD.runway, y = 43;
  quad(r.x - r.width / 2, r.z - r.length / 2, r.x + r.width / 2, r.z + r.length / 2, y, '#3c4148');
  for (let z = r.z - r.length / 2 + 90; z < r.z + r.length / 2 - 60; z += 150) {
    quad(r.x - 4, z, r.x + 4, z + 70, y + 0.4, '#f4f0e2');
  }
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      quad(r.x + i * 11 - 3, r.z + end * (r.length / 2 - 70),
           r.x + i * 11 + 3, r.z + end * (r.length / 2 - 18), y + 0.4, '#f4f0e2');
    }
  }
  // Windsack and hangars beside the strip.
  const sock = project(r.x + 130, 62, r.z + 420);
  if (sock) {
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, 3 * sock.scale);
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y + 20 * sock.scale);
    ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#e8762c';
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x + 34 * sock.scale, sock.y + 5 * sock.scale);
    ctx.lineTo(sock.x, sock.y + 10 * sock.scale);
    ctx.closePath(); ctx.fill();
  }
}

function drawObjects() {
  const items = [];
  for (const t of trees) items.push({ ...t, type: 'tree' });
  for (const h of houses) items.push({ ...h, type: 'house' });
  for (const b of boats) items.push({ ...b, type: 'boat' });
  const drawn = [];
  for (const it of items) {
    const p = project(it.x, it.h, it.z);
    if (p && p.depth < 5200 && p.x > -80 && p.x < W + 80) drawn.push({ it, p });
  }
  drawn.sort((a, b) => b.p.depth - a.p.depth);
  for (const { it, p } of drawn) {
    const s = p.scale * it.s;
    if (it.type === 'tree') {
      const hgt = 34 * s;
      if (hgt < 2) continue;
      ctx.fillStyle = fog('#5a4632', p.depth);
      ctx.fillRect(p.x - 1.6 * s, p.y - hgt * 0.3, 3.2 * s, hgt * 0.3);
      ctx.fillStyle = fog(it.kind === 'pine' ? '#2f5d38' : '#4c8a45', p.depth);
      for (let tier = 0; tier < 3; tier++) {
        const wdt = (15 - tier * 3.6) * s, base = p.y - hgt * (0.22 + tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.x - wdt, base); ctx.lineTo(p.x + wdt, base);
        ctx.lineTo(p.x, base - hgt * 0.42); ctx.closePath(); ctx.fill();
      }
    } else if (it.type === 'house') {
      const wdt = 46 * s, hgt = 26 * s;
      if (wdt < 3) continue;
      ctx.fillStyle = fog('#e6dbc6', p.depth);
      ctx.fillRect(p.x - wdt / 2, p.y - hgt, wdt, hgt);
      ctx.fillStyle = fog('#a8503c', p.depth);
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.62, p.y - hgt); ctx.lineTo(p.x + wdt * 0.62, p.y - hgt);
      ctx.lineTo(p.x, p.y - hgt - 18 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = fog('#ffd98a', p.depth);
      ctx.fillRect(p.x - wdt * 0.28, p.y - hgt * 0.66, wdt * 0.18, hgt * 0.3);
      ctx.fillRect(p.x + wdt * 0.12, p.y - hgt * 0.66, wdt * 0.18, hgt * 0.3);
    } else {
      const wdt = 40 * s;
      if (wdt < 3) continue;
      ctx.fillStyle = fog('#f2ead8', p.depth);
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, p.y); ctx.lineTo(p.x + wdt / 2, p.y);
      ctx.lineTo(p.x + wdt * 0.3, p.y + 7 * s); ctx.lineTo(p.x - wdt * 0.3, p.y + 7 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = fog('#ffffff', p.depth);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 44 * s); ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + wdt * 0.42, p.y); ctx.closePath(); ctx.fill();
    }
  }
}

// Rings: the next one burns amber, later ones wait pale, done ones fade.
function drawRings() {
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const ring = RINGS[i];
    const p = project(ring.x, ring.y, ring.z);
    if (!p) continue;
    const radius = ring.r * p.scale;
    if (radius < 3) continue;
    const next = i === flight.rings;
    ctx.strokeStyle = next ? '#ffb347' : i < flight.rings ? 'rgba(160,230,170,0.35)' : 'rgba(255,236,200,0.55)';
    ctx.lineWidth = Math.max(2, radius * 0.09);
    ctx.shadowColor = next ? 'rgba(255,170,60,0.9)' : 'transparent';
    ctx.shadowBlur = next ? 22 : 0;
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, 6.283); ctx.stroke();
    ctx.shadowBlur = 0;
    if (next) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = `800 ${Math.max(13, radius * 0.34)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p.x, p.y - radius - 16);
      // Light pillar so the ring reads from across the valley.
      const base = project(ring.x, groundHeight(ring.x, ring.z), ring.z);
      if (base) {
        ctx.strokeStyle = 'rgba(255,179,71,0.30)';
        ctx.lineWidth = Math.max(2, radius * 0.16);
        ctx.beginPath(); ctx.moveTo(p.x, p.y + radius); ctx.lineTo(base.x, base.y); ctx.stroke();
      }
    }
  }
}

// ---- game flow ----------------------------------------------------------
function readInput() {
  const input = { pitch: 0, roll: 0, throttle: 0 };
  if (keys.has('arrowup') || keys.has('w')) input.pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) input.pitch -= 1;
  if (keys.has('arrowleft') || keys.has('a')) input.roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.roll += 1;
  if (keys.has('shift')) input.throttle += 1;
  if (keys.has('control')) input.throttle -= 1;
  if (mouse && !input.roll && !input.pitch) {
    input.roll = Math.max(-1, Math.min(1, (mouse.x - W / 2) / 260));
    input.pitch = Math.max(-1, Math.min(1, (H / 2 - mouse.y) / 300));
  }
  return input;
}

function update(dt) {
  if (mode !== 'flying') return;
  const input = readInput();
  if (keys.has(' ') && !flight.airborne) flight.speed = Math.max(0, flight.speed - 22 * dt);
  stepFlight(flight, input, groundHeight(flight.x, flight.z), dt);

  const ring = RINGS[flight.rings];
  if (ring && flight.airborne) {
    const dist = Math.hypot(flight.x - ring.x, flight.y - ring.y, flight.z - ring.z);
    if (dist < ring.r * 0.92) {
      const bonus = Math.round(60 * (1 - dist / ring.r));
      flight.rings++; flight.score += 100 + bonus;
      say(flight, flight.rings >= RINGS.length
        ? 'All rings! Land on the home strip'
        : `Ring ${flight.rings} of ${RINGS.length}  +${100 + bonus}`);
    }
  }
  if (flight.crashed) mode = 'ended';
  if (flight.landed && !flight.airborne && flight.speed < 1.5 && flight.time > 5) {
    if (flight.rings >= RINGS.length) flight.score += 200;
    mode = 'ended';
  }
}

function render() {
  drawSky();
  drawGround();
  drawObjects();
  drawRings();
  const bob = mode === 'flying' ? Math.sin(flight.time * 7) * 2.2 : 0;
  drawAircraft(ctx, W / 2, H * 0.66 + bob, 205, flight.roll, flight.pitch, flight.throttle);
  const ring = RINGS[flight.rings];
  const bearing = ring && mode === 'flying'
    ? Math.atan2(ring.x - flight.x, -(ring.z - flight.z)) : null;
  drawInstruments(ctx, W, H, flight);
  drawScore(ctx, W, flight, RINGS.length, bearing);
  drawMessage(ctx, W, H, flight);
  if (mode === 'title') drawTitle(ctx, W, H);
  if (mode === 'ended') drawEnd(ctx, W, H, flight, RINGS.length);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === 'enter' && mode === 'title') { mode = 'flying'; say(flight, 'Shift for throttle — roll north'); }
  if (key === 'r') { flight = newFlight(); mode = 'flying'; say(flight, 'Shift for throttle — roll north'); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
});
canvas.addEventListener('click', () => {
  if (mode === 'title') { mode = 'flying'; say(flight, 'Shift for throttle — roll north'); }
});
