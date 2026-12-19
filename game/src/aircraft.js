// aircraft.js — the courier plane: a little high-wing taildragger drawn
// with canvas paths, plus the flight model that moves it. Keyboard and
// mouse both fly it; the model is arcade-honest: lift needs speed, a
// stall drops the nose, and the ground is not forgiving.

export function newFlight() {
  return {
    x: 0, y: 42, z: 3300,          // lined up on the runway, facing north
    heading: 0,                    // radians; north is -z, heading 0 = north
    pitch: 0, roll: 0,
    speed: 0,                      // metres per second
    throttle: 0, vertical: 0,
    airborne: false, crashed: false, landed: false,
    rings: 0, score: 0, time: 0, message: '', messageAt: -9,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One physics step. input: {pitch, roll, throttle} each -1..1 (throttle
// is a rate). groundY is the terrain height under the plane.
export function stepFlight(f, input, groundY, dt) {
  if (f.crashed) return;
  f.time += dt;
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);

  const targetRoll = input.roll * 0.95;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.2);
  const authority = clamp(f.speed / 38, 0, 1);
  f.pitch = clamp(f.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
  if (!input.pitch) f.pitch += (0 - f.pitch) * Math.min(1, dt * 0.7);

  // Engine thrust against drag and gravity along the flight path.
  const thrust = f.throttle * 26;
  const drag = 0.0038 * f.speed * f.speed + Math.abs(f.roll) * 2.2;
  f.speed = clamp(f.speed + (thrust - drag - Math.sin(f.pitch) * 9.8) * dt, 0, 118);

  // Turn: banked lift swings the nose; on the ground the rudder steers.
  if (f.airborne) f.heading += Math.sin(f.roll) * dt * 0.62 * clamp(f.speed / 45, 0.4, 1.4);
  else f.heading += input.roll * dt * 0.5 * clamp(f.speed / 14, 0, 1);

  const stall = f.airborne && f.speed < 24;
  const climb = Math.sin(f.pitch) * f.speed - (stall ? (24 - f.speed) * 0.55 : 0);
  f.vertical = f.airborne ? climb : 0;

  const dx = Math.sin(f.heading), dz = -Math.cos(f.heading);
  f.x += dx * Math.cos(f.pitch) * f.speed * dt;
  f.z += dz * Math.cos(f.pitch) * f.speed * dt;
  f.y += f.vertical * dt;

  const gearY = groundY + 2.2;
  if (!f.airborne) {
    f.y = gearY;
    if (f.speed > 31 && f.pitch > 0.06) { f.airborne = true; say(f, 'Airborne — follow the amber ring'); }
  } else if (f.y <= gearY) {
    const gentle = f.vertical > -6.5 && Math.abs(f.roll) < 0.35 && f.pitch > -0.12;
    if (gentle && f.speed < 62) {
      f.airborne = false; f.y = gearY; f.pitch = 0; f.roll = 0;
      if (!f.landed) { f.landed = true; say(f, 'Touchdown! Roll to a stop'); }
    } else {
      f.crashed = true; f.y = gearY;
      say(f, f.speed >= 62 ? 'Too fast — you ran out of valley' : 'Hard arrival. The mail is damp.');
    }
  }
  // Keep the courier in the valley.
  const lim = 11500;
  f.x = clamp(f.x, -lim, lim); f.z = clamp(f.z, -lim, lim);
  f.y = Math.min(f.y, 2400);
}

export function say(f, text) { f.message = text; f.messageAt = f.time; }

// Draw the plane from behind and slightly above (the chase view), centred
// at (cx, cy), banked by roll and pitched by pitch. size ~ wingspan px.
export function drawAircraft(ctx, cx, cy, size, roll, pitch, throttle) {
  ctx.save();
  ctx.translate(cx, cy + pitch * size * 0.35);
  ctx.rotate(roll * 0.85);
  const s = size / 100;
  // Propeller blur disc and spinner.
  ctx.fillStyle = 'rgba(30,34,40,0.10)';
  ctx.beginPath(); ctx.ellipse(0, -18 * s, 26 * s, 15 * s, 0, 0, 6.283); ctx.fill();
  // Tailplane and fin.
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-34 * s, 34 * s); ctx.lineTo(34 * s, 34 * s);
  ctx.lineTo(26 * s, 44 * s); ctx.lineTo(-26 * s, 44 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a93226';
  ctx.beginPath();
  ctx.moveTo(-4 * s, 30 * s); ctx.lineTo(0, 2 * s); ctx.lineTo(5 * s, 30 * s);
  ctx.closePath(); ctx.fill();
  // Main wing with cream tips and roundels.
  const wing = ctx.createLinearGradient(-95 * s, 0, 95 * s, 0);
  wing.addColorStop(0, '#e8ddc4'); wing.addColorStop(0.18, '#c33d2e');
  wing.addColorStop(0.5, '#d94f3d'); wing.addColorStop(0.82, '#c33d2e');
  wing.addColorStop(1, '#e8ddc4');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-96 * s, 6 * s); ctx.quadraticCurveTo(-40 * s, -8 * s, 0, -7 * s);
  ctx.quadraticCurveTo(40 * s, -8 * s, 96 * s, 6 * s);
  ctx.lineTo(88 * s, 17 * s); ctx.quadraticCurveTo(0, 6 * s, -88 * s, 17 * s);
  ctx.closePath(); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.arc(side * 66 * s, 7 * s, 9 * s, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#2e5f8a';
    ctx.beginPath(); ctx.arc(side * 66 * s, 7 * s, 5.5 * s, 0, 6.283); ctx.fill();
  }
  // Fuselage, canopy and mail sacks.
  const body = ctx.createLinearGradient(0, -26 * s, 0, 46 * s);
  body.addColorStop(0, '#f0e3c8'); body.addColorStop(1, '#c9b48c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -30 * s);
  ctx.quadraticCurveTo(15 * s, -12 * s, 13 * s, 16 * s);
  ctx.quadraticCurveTo(10 * s, 38 * s, 0, 46 * s);
  ctx.quadraticCurveTo(-10 * s, 38 * s, -13 * s, 16 * s);
  ctx.quadraticCurveTo(-15 * s, -12 * s, 0, -30 * s);
  ctx.fill();
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.ellipse(0, -4 * s, 9.5 * s, 15 * s, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(190,225,245,0.75)';
  ctx.beginPath(); ctx.ellipse(-3 * s, -10 * s, 4 * s, 8 * s, -0.3, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#8a6b42';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 16 * s, 22 * s, 6 * s, 9 * s, side * 0.2, 0, 6.283); ctx.fill();
  }
  // Wheels on spats, and a warm exhaust shimmer at full throttle.
  ctx.fillStyle = '#33383f';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 20 * s, 24 * s, 5 * s, 10 * s, 0, 0, 6.283); ctx.fill();
  }
  if (throttle > 0.55) {
    ctx.fillStyle = 'rgba(255,214,150,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 50 * s, 7 * s, 12 * s, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}
