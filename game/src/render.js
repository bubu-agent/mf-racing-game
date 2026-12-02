// Coral Coast GP — rendering: the whole coast drawn fresh every frame on
// one canvas. The world (sea, sand, grass, asphalt, kerbs, stands), the
// cars with their own silhouettes, the effects, and the HUD that stays off
// the road. Nothing here changes game state.

import { PALETTE, TRACK, VIEW } from './config.js';

const TAU = Math.PI * 2;

/** Round-rect path helper (works in every desktop Chrome). */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** The coast under the track: sea at the top, beach, grass, a few palms. */
export function drawBackdrop(ctx, track, cam) {
  const { width, height } = VIEW;
  const vw = width / cam.zoom;
  const vh = height / cam.zoom;
  const vx = cam.x - 60;
  const vy = cam.y - 60;
  // Grass covers the whole visible world rect, not the origin corner.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(vx, vy, vw + 120, vh + 120);
  // Mown stripes across the grass, in world space so they scroll with it.
  ctx.fillStyle = PALETTE.grassDark;
  const stripe = 260;
  const x0 = Math.floor(vx / stripe) * stripe;
  for (let x = x0; x < vx + vw + stripe; x += stripe * 2) {
    ctx.fillRect(x, vy, stripe, vh + 120);
  }
  // The sea sits at the world's north edge (fixed y), with its beach.
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(vx, -100, vw + 120, 310);
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.fillRect(vx, -100, vw + 120, 60);
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(vx, 210, vw + 120, 46);
  // A few palms dotted where they never block the road.
  drawPalms(ctx, track);
}

const PALM_SPOTS = [
  [250, 300], [620, 250], [1050, 210], [1500, 250], [1900, 210], [2250, 300],
  [210, 1420], [900, 1460], [1450, 1450], [2100, 1440], [2480, 900], [150, 700],
];
function drawPalms(ctx, track) {
  for (const [x, y] of PALM_SPOTS) {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 26);
    ctx.stroke();
    ctx.strokeStyle = '#2f7d33';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 26);
      ctx.quadraticCurveTo(x + 4 + Math.cos(a) * 16, y - 26 + Math.sin(a) * 10, x + 4 + Math.cos(a) * 26, y - 26 + Math.sin(a) * 18);
      ctx.stroke();
    }
  }
}

/** The circuit: asphalt ribbon, red-white kerbs on the bends, start line. */
export function drawTrack(ctx, track) {
  const pts = track.points;
  const n = pts.length;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  // Runoff halo, then asphalt, then a centre dashed line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = (TRACK.halfWidth + 26) * 2;
  ctx.stroke();
  path();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  // Kerbs: red-white blocks hugging the edge where the road bends hardest.
  for (let i = 0; i < n; i += 2) {
    const p = pts[i];
    if (Math.abs(p.curve) < 0.045) continue;
    const nx = Math.cos(p.heading + Math.PI / 2);
    const ny = Math.sin(p.heading + Math.PI / 2);
    const side = p.curve > 0 ? 1 : -1;
    const cx = p.x + nx * side * (TRACK.halfWidth + 4);
    const cy = p.y + ny * side * (TRACK.halfWidth + 4);
    ctx.fillStyle = Math.floor(i / 2) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.heading);
    ctx.fillRect(-14, -8, 28, 16);
    ctx.restore();
  }
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  path();
  ctx.strokeStyle = 'rgba(245, 240, 220, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Start/finish: a checkered band across the road at sample 0.
  drawStartLine(ctx, track);
  // Grandstand block beside the straight and a tyre wall at the hairpin.
  drawGrandstand(ctx);
}

function drawStartLine(ctx, track) {
  const p = track.points[0];
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  const cell = 11;
  const cols = Math.floor((TRACK.halfWidth * 2) / cell);
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - rows / 2) * cell;
      const across = (c - cols / 2) * cell;
      const x = p.x + Math.cos(p.heading) * along + nx * across;
      const y = p.y + Math.sin(p.heading) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.heading);
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
}

function drawGrandstand(ctx) {
  // South of the main straight: three tiers and a roof, out of the way.
  ctx.save();
  ctx.translate(1300, 1470);
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(-190, 0, 380, 14);
  ctx.fillStyle = '#c98f4e';
  ctx.fillRect(-190, -16, 380, 16);
  ctx.fillStyle = '#e8b878';
  ctx.fillRect(-190, -32, 380, 16);
  ctx.fillStyle = '#274b63';
  ctx.fillRect(-200, -44, 400, 12);
  ctx.fillStyle = '#f4f1e6';
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(-182 + i * 16, -28, 6, 8);
  }
  ctx.restore();
}

/** Skid marks, smoke, sparks, dust and confetti, in world space. */
export function drawParticles(ctx, p) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const m of p.marks) {
    ctx.strokeStyle = `rgba(20, 20, 22, ${m.alpha * Math.max(0, 1 - m.age / m.life)})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  for (const d of p.dust) {
    const a = 0.35 * (1 - d.age / d.life);
    ctx.fillStyle = `rgba(190, 160, 110, ${a})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.fill();
  }
  for (const s of p.smoke) {
    const a = 0.32 * (1 - s.age / s.life) * s.strength;
    ctx.fillStyle = `rgba(235, 235, 230, ${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  for (const s of p.sparks) {
    const a = 1 - s.age / s.life;
    ctx.fillStyle = `rgba(255, ${Math.floor(170 * a + 60)}, 40, ${a})`;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  for (const c of p.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, 1 - c.age / c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * One car, drawn from above: a soft shadow, then the body in its own
 * silhouette (open-wheeler, GT coupe or hatchback), cockpit, nose stripe
 * and wheels that turn with the steering.
 */
export function drawCar(ctx, car, steer = 0) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow, offset down-right, so the car sits on the road.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 30, 16, car.angle, 0, TAU);
  ctx.fill();
  ctx.rotate(car.angle);
  const L = def.shape === 'hatch' ? 40 : 52;
  const W = def.shape === 'open' ? 26 : 30;
  // Wheels.
  ctx.fillStyle = '#14161a';
  const wheelTurn = steer * 0.35;
  const wheels = [
    [-L * 0.32, -W / 2 - 3, wheelTurn],
    [L * 0.32, -W / 2 - 3, wheelTurn],
    [-L * 0.32, W / 2 - 3, 0],
    [L * 0.32, W / 2 - 3, 0],
  ];
  for (const [wx, wy, turn] of wheels) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(turn);
    rr(ctx, -7, -4, 14, 8, 3);
    ctx.fill();
    ctx.restore();
  }
  // Body by silhouette.
  ctx.fillStyle = def.color;
  if (def.shape === 'open') {
    rr(ctx, -L / 2, -W / 2, L, W, 9);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 5, 8, W + 10); // rear wing
    ctx.fillRect(L / 2 - 2, -W / 2 - 6, 6, W + 12); // front wing
  } else if (def.shape === 'gt') {
    rr(ctx, -L / 2, -W / 2, L, W, 11);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 10, W + 4); // tail base
    ctx.fillRect(-L / 2 - 6, -W / 2 - 4, 6, W + 8); // rear spoiler lip
  } else {
    rr(ctx, -L / 2, -W / 2, L, W, 8);
    ctx.fill();
    ctx.fillStyle = def.dark;
    rr(ctx, -L / 2 + 2, -W / 2 + 3, 10, W - 6, 3); // upright tail
    ctx.fill();
  }
  // Cockpit + nose stripe, the same on every car so the field reads as one.
  ctx.fillStyle = '#18222e';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 9, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(L * 0.18, -3, L * 0.28, 6);
  ctx.restore();
}

/** Speed streaks at the screen edge when the car is flat out. */
export function drawSpeedLines(ctx, speed, topSpeed) {
  // Speed streaks at the screen edge when the car is flat out: short,
  // faint, and only at the edges, so they read as speed, not scratches.
  const f = Math.max(0, speed / topSpeed - 0.55) / 0.45;
  if (f <= 0) return;
  const { width, height } = VIEW;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.16 * f})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const y = ((i * 173 + 60) % height) + 20;
    const len = 26 + f * 46;
    const x = i % 2 === 0 ? 8 : width - 8 - len;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i % 2 === 0 ? len : -len), y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the HUD

function fmtTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const frac = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
}

/** The race HUD: lap, position, speed, times — a bar across the top, off the road. */
export function drawHud(ctx, race) {
  const { width } = VIEW;
  const player = race.cars[0];
  panel(ctx, 12, 10, width - 24, 64);
  ctx.fillStyle = PALETTE.text;
  ctx.textBaseline = 'middle';
  // Lap.
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, race.laps)}/${race.laps}`, 30, 34);
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b2';
  ctx.fillText(race.state === 'countdown' ? 'GET READY' : `POSITION ${race.position} / 4`, 30, 58);
  // Speed, big in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 34px system-ui, sans-serif';
  const kmh = Math.round(player.speed * 0.62);
  ctx.fillText(`${kmh}`, width / 2, 32);
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b2';
  ctx.fillText('km/h', width / 2, 58);
  // Times on the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(`TIME ${fmtTime(race.raceMs)}`, width - 30, 28);
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b2';
  ctx.fillText(`BEST LAP ${fmtTime(player.bestLapMs)}`, width - 30, 50);
  // Brake hint: a bar under the HUD that fills as a corner demands braking.
  if ((race.state === 'racing' || race.state === 'shot') && race.brakeHint > 0.55) {
    const bw = 260;
    const bx = width / 2 - bw / 2;
    ctx.fillStyle = 'rgba(217, 58, 43, 0.9)';
    rr(ctx, bx, 80, bw * race.brakeHint, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BRAKE!', width / 2, 102);
  }
  drawMinimap(ctx, race);
}

/** The whole circuit, shrunk, with the cars as dots — the track at a glance. */
export function drawMinimap(ctx, race) {
  const { width, height } = VIEW;
  const mw = 190;
  const mh = 124;
  const mx = width - mw - 16;
  const my = height - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / 2600;
  const sy = mh / 1700;
  const s = Math.min(sx, sy) * 0.92;
  const ox = mx + (mw - 2600 * s) / 2;
  const oy = my + (mh - 1700 * s) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = '#e8e2cf';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  const pts = race.track.points;
  ctx.moveTo(ox + pts[0].x * s, oy + pts[0].y * s);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(ox + pts[i].x * s, oy + pts[i].y * s);
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const p0 = pts[0];
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + p0.x * s - 4, oy + p0.y * s);
  ctx.lineTo(ox + p0.x * s + 4, oy + p0.y * s);
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car === race.cars[0] ? 5 : 3.5, 0, TAU);
    ctx.fill();
    if (car === race.cars[0]) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#c9c4b2';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CORAL COAST', mx + 8, my + 13);
}

/** The big countdown lights over the grid. */
export function drawCountdown(ctx, step, msLeft) {
  const { width, height } = VIEW;
  ctx.save();
  ctx.textAlign = 'center';
  if (step > 0) {
    ctx.fillStyle = 'rgba(12, 18, 26, 0.55)';
    ctx.fillRect(0, 0, width, height);
    // Lights sit high, clear of the grid, with the count below them.
    const cy = height / 2 - 150;
    for (let i = 0; i < 3; i++) {
      const on = i < step;
      ctx.fillStyle = on ? '#ff3b30' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(width / 2 - 70 + i * 70, cy, 30, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#10151c';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText(String(step), width / 2, cy + 90);
  } else {
    ctx.fillStyle = '#7ed957';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText('GO!', width / 2, height / 2 - 40);
  }
  ctx.restore();
}

/** A translucent banner with one line of text, centred. */
export function drawBanner(ctx, title, sub) {
  const { width, height } = VIEW;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12, 18, 26, 0.72)';
  ctx.fillRect(0, height / 2 - 84, width, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(title, width / 2, height / 2 - 8);
  if (sub) {
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillStyle = '#c9c4b2';
    ctx.fillText(sub, width / 2, height / 2 + 38);
  }
  ctx.restore();
}
