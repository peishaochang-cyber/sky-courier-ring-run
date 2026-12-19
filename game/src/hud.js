// hud.js — instruments and screens: altitude, airspeed and heading tapes,
// an artificial horizon, throttle and ring counters, and the title /
// delivery / crash cards. Everything is drawn, nothing is loaded.

const DEG = 180 / Math.PI;
export const headingDeg = (h) => ((h * DEG) % 360 + 360) % 360;
export const compass = (deg) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,24,36,0.62)';
  ctx.strokeStyle = 'rgba(255,214,150,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size, colour, align = 'center', weight = '700') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// The three instruments the brief asks for, always lit: altitude (m),
// airspeed (km/h) and heading (degrees + compass), plus vertical speed.
export function drawInstruments(ctx, W, H, f) {
  const alt = Math.max(0, Math.round(f.y));
  const kmh = Math.round(f.speed * 3.6);
  const hdg = Math.round(headingDeg(f.heading));
  panel(ctx, 18, H - 118, 196, 100);
  label(ctx, 'ALTITUDE', 116, H - 98, 13, '#ffd696');
  label(ctx, `${alt} m`, 116, H - 66, 34, '#ffffff');
  label(ctx, `${f.vertical >= 0 ? '▲' : '▼'} ${Math.abs(f.vertical).toFixed(1)} m/s`,
        116, H - 34, 14, f.vertical < -7 ? '#ff9a8a' : '#bfe3c8');

  panel(ctx, W - 214, H - 118, 196, 100);
  label(ctx, 'AIRSPEED', W - 116, H - 98, 13, '#ffd696');
  label(ctx, `${kmh} km/h`, W - 116, H - 66, 34, f.speed < 24 && f.airborne ? '#ff9a8a' : '#ffffff');
  label(ctx, f.airborne && f.speed < 24 ? 'STALL — nose down!' : `throttle ${Math.round(f.throttle * 100)}%`,
        W - 116, H - 34, 14, f.airborne && f.speed < 24 ? '#ff9a8a' : '#bfe3c8');

  // Heading tape across the top centre.
  panel(ctx, W / 2 - 170, 16, 340, 52);
  for (let mark = Math.floor((hdg - 60) / 15) * 15; mark <= hdg + 60; mark += 15) {
    const deg = ((mark % 360) + 360) % 360;
    const x = W / 2 + (mark - hdg) * 2.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, deg % 45 === 0 ? 40 : 46); ctx.stroke();
    if (deg % 45 === 0) label(ctx, compass(deg), x, 31, 13, '#ffffff');
  }
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 62); ctx.lineTo(W / 2 + 8, 62); ctx.lineTo(W / 2, 50);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(hdg).padStart(3, '0')}° ${compass(hdg)}`, W / 2, 84, 17, '#ffd696');

  drawHorizon(ctx, W / 2, H - 78, 46, f.roll, f.pitch);
}

function drawHorizon(ctx, cx, cy, r, roll, pitch) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-roll);
  const off = pitch * r * 1.5;
  ctx.fillStyle = '#5d9fd6'; ctx.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
  ctx.fillStyle = '#7a5c38'; ctx.fillRect(-r * 2, off, r * 4, r * 2);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 2, off); ctx.lineTo(r * 2, off); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,214,150,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx, cy + 6);
  ctx.lineTo(cx + 8, cy); ctx.lineTo(cx + 26, cy); ctx.stroke();
}

// Score block: rings threaded, points, clock, and a pointer to the ring.
export function drawScore(ctx, W, f, totalRings, ringBearing) {
  panel(ctx, 18, 16, 218, 86);
  label(ctx, `RINGS  ${f.rings} / ${totalRings}`, 127, 40, 20, '#ffffff');
  label(ctx, `score ${f.score}`, 127, 66, 16, '#ffd696');
  const mm = String(Math.floor(f.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  label(ctx, `${mm}:${ss}`, 127, 88, 14, '#bfe3c8');
  if (ringBearing !== null) {
    const rel = ringBearing - f.heading;
    ctx.save();
    ctx.translate(W - 64, 62); ctx.rotate(rel);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(11, 14); ctx.lineTo(0, 6); ctx.lineTo(-11, 14);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, 'next ring', W - 64, 104, 12, '#ffd696');
  }
}

export function drawMessage(ctx, W, H, f) {
  if (f.time - f.messageAt > 4 || !f.message) return;
  label(ctx, f.message, W / 2, H - 150, 21, '#ffffff');
}

function card(ctx, W, H, title, lines, accent) {
  ctx.fillStyle = 'rgba(8,20,32,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, H / 2 - 196, 660, 392);
  label(ctx, title, W / 2, H / 2 - 138, 52, accent, 'center', '800');
  lines.forEach((line, i) =>
    label(ctx, line, W / 2, H / 2 - 72 + i * 34, line.startsWith('—') ? 15 : 19,
          line.startsWith('—') ? '#9fc3d8' : '#eef6fb'));
}

export function drawTitle(ctx, W, H) {
  card(ctx, W, H, 'SKY COURIER', [
    'Ring Run — the valley mail, delivered by air',
    'Thread all 9 amber rings, then land back home.',
    'W / S or ↑ ↓  pitch      A / D or ← →  bank',
    'Shift / Ctrl  throttle    mouse steers too',
    'Space  brake on the ground    R  restart',
    '— press Enter or click to take off —',
  ], '#ffb347');
}

export function drawEnd(ctx, W, H, f, totalRings) {
  const won = f.landed && f.rings >= totalRings;
  const mm = String(Math.floor(f.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  card(ctx, W, H, f.crashed ? 'DOWN IN THE VALLEY' : won ? 'MAIL DELIVERED!' : 'BACK HOME',
    [
      f.crashed ? f.message : won
        ? 'Every ring threaded and a landing to tell the grandkids about.'
        : 'Landed safely — the rings you missed are still out there.',
      `rings ${f.rings} / ${totalRings}      score ${f.score}      time ${mm}:${ss}`,
      '— press R to fly again —',
    ], f.crashed ? '#ff9a8a' : '#9fe8b0');
}
