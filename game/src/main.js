// Coral Coast GP — the game itself: state machine (title, countdown, race,
// pause, finish), the race clock and lap logic, the camera, and the frame
// loop that ties physics, AI, particles, sound and rendering together.

import { CARS, RIVALS, RACE, VIEW, PALETTE } from './config.js';
import { buildTrack, gridSlot, nearestSample } from './track.js';
import { makeCar, stepCar, speedForCorner } from './physics.js';
import { makeDriver, driveRival } from './ai.js';
import { makeParticles, puffSmoke, puffDust, sparkBurst, addSkid, updateParticles } from './particles.js';
import { makeSound, unlockSound, updateSound, countdownBeep, scrapeSound, finishFanfare, toggleMute } from './sound.js';
import { makeInput, attachInput, drivingInput, wasPressed, endFrameInput } from './input.js';
import {
  drawBackdrop, drawTrack, drawParticles, drawCar, drawSpeedLines,
  drawHud, drawCountdown, drawBanner,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autodrive = params.get('autodrive') === '1';

// --- the race ---------------------------------------------------------------
const track = buildTrack();
const input = makeInput();
attachInput(input, canvas);
const sound = makeSound();
const particles = makeParticles();

const race = {
  track,
  cars: [],
  drivers: [],
  particles,
  state: 'title',
  laps: RACE.laps,
  selectedCar: 0,
  position: 4,
  raceMs: 0,
  countdownMs: 0,
  countdownStep: 3,
  lastBeepStep: -1,
  brakeHint: 0,
  results: null,
  paused: false,
  finishShownMs: 0,
  goFlashMs: 0,
  cam: { x: 0, y: 0, zoom: VIEW.titleZoom, shake: 0 },
  gridSlot: (i) => gridSlot(track, i),
};

function buildField() {
  const playerDef = CARS[race.selectedCar];
  const player = makeCar(playerDef, 'YOU', playerDef.color);
  const cars = [player];
  const drivers = [null];
  RIVALS.forEach((rival, i) => {
    const def = CARS.find((c) => c.id === rival.car);
    const car = makeCar(def, rival.name, rival.color);
    cars.push(car);
    drivers.push(makeDriver(rival, i));
  });
  race.cars = cars;
  race.drivers = drivers;
}

function placeOnGrid() {
  race.cars.forEach((car, i) => {
    const slot = gridSlot(track, i);
    car.x = slot.x;
    car.y = slot.y;
    car.angle = slot.angle;
    car.speed = 0;
    car.slide = 0;
    // Where the car sits on the road, so its progress is continuous from
    // the grid: the grid is just behind the line, near progress 0.98.
    const near = nearestSample(track, car.x, car.y, 0);
    car.sample = near.index;
    car.lateral = near.lateral;
    car.progress = near.index / track.count;
    car.totalProgress = car.progress;
    car.prevProgress = car.progress;
    car.lap = 1;
    car.finished = false;
    car.finishTime = 0;
    car.passedHalf = false;
    car.lastLapMs = 0;
    car.bestLapMs = 0;
    car.lapStartMs = 0;
    car.stuckT = 0;
    car.drifting = false;
    car.scraping = false;
  });
  race.position = 4;
  race.raceMs = 0;
  race.results = null;
  race.brakeHint = 0;
  race.finishShownMs = 0;
}

function startCountdown() {
  buildField();
  placeOnGrid();
  race.state = 'countdown';
  race.countdownMs = RACE.countdownMs;
  race.countdownStep = 3;
  race.lastBeepStep = -1;
  race.goFlashMs = 0;
  statusEl.textContent = 'Race starting. Three, two, one, go.';
}

function fmtTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const frac = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

/** Crossing the start line with the lap's checkpoints behind us counts. */
function checkLap(car, prevProgress, nowMs) {
  if (car.finished) return;
  // Halfway around first: without this, the grid — which sits just behind
  // the line — would count a lap the moment the lights go out. The window
  // is 0.3..0.7, not just > 0.5, because the grid itself sits past 0.9.
  if (car.progress > 0.3 && car.progress < 0.7) car.passedHalf = true;
  if (!car.passedHalf) return;
  if (prevProgress > 0.75 && car.progress < 0.25) {
    const lapMs = nowMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lap += 1;
    car.lapStartMs = nowMs;
    car.passedHalf = false;
    if (car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = nowMs;
      car.lap = RACE.laps;
    }
  }
}

function computePosition() {
  const order = [...race.cars].sort((a, b) => b.totalProgress - a.totalProgress);
  race.position = order.indexOf(race.cars[0]) + 1;
}

/**
 * Advance a car's total progress by the road it just covered, unwrapped
 * across the start line: progress wraps 0.99 -> 0.01, but the race goes on.
 */
function advanceProgress(car) {
  let d = car.progress - car.prevProgress;
  if (d < -0.5) d += 1;
  if (d > 0.5) d -= 1;
  car.totalProgress += d;
  car.prevProgress = car.progress;
}

function finishRace() {
  race.state = 'finished';
  race.finishShownMs = 0;
  const order = [...race.cars].sort((a, b) => (a.finishTime || Infinity) - (b.finishTime || Infinity));
  race.results = order.map((car) => ({
    name: car.name,
    car: car.def.name,
    time: car.finishTime,
    best: car.bestLapMs,
    you: car === race.cars[0],
  }));
  const player = race.cars[0];
  const place = order.indexOf(player) + 1;
  statusEl.textContent = `Race finished. You placed ${place} of 4.`;
  if (place === 1) finishFanfare(sound);
}

// --- per-frame update -------------------------------------------------------
function update(dt, nowMs) {
  const player = race.cars[0];

  if (race.state === 'title') {
    // The camera drifts slowly over the coast behind the title screen.
    const t = nowMs / 1000;
    race.cam.x = 1300 + Math.cos(t * 0.08) * 500 - VIEW.width / VIEW.titleZoom / 2;
    race.cam.y = 850 + Math.sin(t * 0.06) * 260 - VIEW.height / VIEW.titleZoom / 2;
    race.cam.zoom += (VIEW.titleZoom - race.cam.zoom) * Math.min(1, dt * 2);
    if (wasPressed(input, 'enter')) startCountdown();
    if (wasPressed(input, 'car1')) race.selectedCar = 0;
    if (wasPressed(input, 'car2')) race.selectedCar = 1;
    if (wasPressed(input, 'car3')) race.selectedCar = 2;
    return;
  }

  if (race.state === 'countdown') {
    race.countdownMs -= dt * 1000;
    const step = Math.max(0, Math.ceil(race.countdownMs / 1000));
    race.countdownStep = step;
    if (step !== race.lastBeepStep) {
      race.lastBeepStep = step;
      countdownBeep(sound, step);
    }
    if (race.countdownMs <= -450) {
      race.state = 'racing';
      race.goFlashMs = 700;
      // The lap clock starts at zero with the race clock, not the wall clock.
      race.cars.forEach((car) => {
        car.lapStartMs = 0;
      });
      statusEl.textContent = 'Go! Race the Coral Coast circuit, 3 laps.';
    }
    return;
  }

  if (race.state === 'racing') {
    race.raceMs += dt * 1000;
    if (race.goFlashMs > 0) race.goFlashMs -= dt * 1000;

    // The player drives (or the demo driver does, with ?autodrive=1).
    const prevProgress = player.progress;
    const drive = autodrive
      ? driveRival({ rival: { skill: 0.95 }, lineOffset: 0, wobblePhase: 0, wobbleT: nowMs / 1000 }, player, dt, track, player.totalProgress, nowMs)
      : drivingInput(input);
    const prevX = player.x;
    const prevY = player.y;
    stepCar(player, drive, dt, track);
    checkLap(player, prevProgress, race.raceMs);
    advanceProgress(player);
    if (player.scraping) {
      sparkBurst(particles, player.x, player.y);
      scrapeSound(sound);
      race.cam.shake = 6;
    }
    if (player.drifting) {
      const bx = Math.cos(player.angle + Math.PI);
      const by = Math.sin(player.angle + Math.PI);
      puffSmoke(particles, player.x + bx * 22, player.y + by * 22, 1);
      addSkid(particles, prevX, prevY, player.x, player.y, 0.8);
    } else if (player.offTrack && player.speed > 60) {
      puffDust(particles, player.x, player.y);
    }

    // The rivals race the same road.
    race.cars.forEach((car, i) => {
      if (i === 0 || car.finished) return;
      const prev = car.progress;
      const d = driveRival(race.drivers[i], car, dt, track, player.totalProgress, race.raceMs);
      stepCar(car, d, dt, track);
      checkLap(car, prev, race.raceMs);
      advanceProgress(car);
    });

    computePosition();
    // The brake hint: how hard the corner ahead wants braking, right now.
    const allowed = speedForCorner(track, player);
    race.brakeHint = player.speed > allowed ? Math.min(1, (player.speed - allowed) / 160 + 0.45) : 0;

    if (player.finished) finishRace();
    updateSound(sound, player.speed, player.def.topSpeed, player.drifting, player.offTrack);
    return;
  }

  if (race.state === 'finished') {
    race.finishShownMs += dt * 1000;
    // Cars roll on gently behind the results.
    race.cars.forEach((car, i) => {
      if (i === 0) return;
      if (!car.finished) {
        const prev = car.progress;
        const d = driveRival(race.drivers[i], car, dt, track, player.totalProgress, race.raceMs);
        stepCar(car, d, dt, track);
        checkLap(car, prev, race.raceMs + race.finishShownMs);
        advanceProgress(car);
      }
    });
    if (wasPressed(input, 'enter') || wasPressed(input, 'restart')) startCountdown();
  }
}

// --- rendering --------------------------------------------------------------
function drawTitle() {
  const { width, height } = VIEW;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 24, 0.45)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('CORAL COAST GP', width / 2, 150);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('A 3-lap sprint around the bay — brake late, drift the hairpin', width / 2, 192);
  // Car select: three cards, click or press 1 / 2 / 3.
  const cw = 300;
  const ch = 170;
  const gap = 30;
  const x0 = width / 2 - (cw * 3 + gap * 2) / 2;
  CARS.forEach((car, i) => {
    const x = x0 + i * (cw + gap);
    const y = 260;
    const hover =
      input.mouse.x >= x && input.mouse.x <= x + cw && input.mouse.y >= y && input.mouse.y <= y + ch;
    const selected = race.selectedCar === i;
    ctx.fillStyle = selected ? 'rgba(255, 176, 46, 0.92)' : hover ? 'rgba(20, 28, 38, 0.92)' : PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 14);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // The car, drawn large on its card.
    ctx.save();
    ctx.translate(x + cw / 2, y + 78);
    ctx.scale(1.9, 1.9);
    const ghost = { def: car, x: 0, y: 0, angle: 0, color: car.color };
    drawCar(ctx, ghost, 0);
    ctx.restore();
    ctx.fillStyle = selected ? '#10151c' : PALETTE.text;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(car.name, x + cw / 2, y + 138);
    ctx.font = '500 14px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#3a2c10' : '#c9c4b2';
    ctx.fillText(car.tag, x + cw / 2, y + 160);
    if (input.mouse.clicked && hover) {
      race.selectedCar = i;
      unlockSound(sound);
    }
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click START to race', width / 2, 500);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b2';
  ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE handbrake drift · P pause · M mute · R restart', width / 2, 536);
  ctx.fillText('3 laps · 4 cars · fastest lap wins the bragging rights', width / 2, 564);
  // START button.
  const bw = 240;
  const bh = 56;
  const bx = width / 2 - bw / 2;
  const by = 600;
  const hoverStart = input.mouse.x >= bx && input.mouse.x <= bx + bw && input.mouse.y >= by && input.mouse.y <= by + bh;
  ctx.fillStyle = hoverStart ? '#ff8c1a' : PALETTE.accent;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#10151c';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('START RACE', width / 2, by + 36);
  if (input.mouse.clicked && hoverStart) {
    unlockSound(sound);
    startCountdown();
  }
  ctx.restore();
}

function drawResults() {
  const { width, height } = VIEW;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 24, 0.55)';
  ctx.fillRect(0, 0, width, height);
  const pw = 640;
  const ph = 380;
  const px = width / 2 - pw / 2;
  const py = height / 2 - ph / 2 - 20;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 34px system-ui, sans-serif';
  const place = race.results.findIndex((r) => r.you) + 1;
  const placeWord = ['1st', '2nd', '3rd', '4th'][place - 1];
  ctx.fillText(place === 1 ? '🏁 YOU WIN — CORAL COAST GP!' : `FINISH — you placed ${placeWord}`, px + 32, py + 52);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4b2';
  ctx.fillText('POS   DRIVER        CAR         TOTAL TIME      BEST LAP', px + 32, py + 96);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(px + 32, py + 108);
  ctx.lineTo(px + pw - 32, py + 108);
  ctx.stroke();
  race.results.forEach((r, i) => {
    const y = py + 146 + i * 44;
    ctx.fillStyle = r.you ? PALETTE.accent : PALETTE.text;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, px + 32, y);
    ctx.fillText(r.name, px + 84, y);
    ctx.fillText(r.car, px + 240, y);
    ctx.fillText(r.time ? fmtTime(r.time) : 'DNF', px + 380, y);
    ctx.fillText(fmtTime(r.best), px + 510, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9c4b2';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race again · R restarts the grid', width / 2, py + ph - 22);
  ctx.restore();
}

function draw() {
  const player = race.cars[0];
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  // Camera: follow the player, zoomed in while racing, wide on the title.
  const zoom = race.state === 'title' ? race.cam.zoom : VIEW.zoom;
  let cx = race.cam.x;
  let cy = race.cam.y;
  if (race.state !== 'title') {
    const tx = player.x - VIEW.width / zoom / 2;
    const ty = player.y - VIEW.height / zoom / 2;
    race.cam.x += (tx - race.cam.x) * 0.12;
    race.cam.y += (ty - race.cam.y) * 0.12;
    race.cam.zoom = zoom;
    cx = race.cam.x;
    cy = race.cam.y;
  }
  if (race.cam.shake > 0) {
    cx += (Math.random() - 0.5) * race.cam.shake;
    cy += (Math.random() - 0.5) * race.cam.shake;
    race.cam.shake *= 0.86;
    if (race.cam.shake < 0.4) race.cam.shake = 0;
  }
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  drawBackdrop(ctx, track, { x: cx, y: cy, zoom });
  drawTrack(ctx, track);
  drawParticles(ctx, particles);
  // Rivals behind the player so the player's car reads first.
  for (let i = race.cars.length - 1; i >= 1; i--) {
    const car = race.cars[i];
    drawCar(ctx, car, 0);
  }
  if (player) drawCar(ctx, player, drivingInput(input).steer);
  ctx.restore();

  // Screen-space overlays.
  if (race.state !== 'title') drawSpeedLines(ctx, player.speed, player.def.topSpeed);
  if (race.state === 'countdown') drawCountdown(ctx, race.countdownStep, race.countdownMs);
  else if (race.shotName === 'grid') drawCountdown(ctx, 3, 3000);
  else if (race.state === 'racing' || race.state === 'finished' || race.state === 'shot') drawHud(ctx, race);
  if (race.state === 'racing' && race.goFlashMs > 0) drawCountdown(ctx, 0, 0);
  if (race.state === 'paused') drawBanner(ctx, 'PAUSED', 'Press P to keep racing · R restarts');
  if (race.state === 'finished') drawResults();
  if (race.state === 'title') drawTitle();
}

// --- the loop ----------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (wasPressed(input, 'mute')) toggleMute(sound);
  if (wasPressed(input, 'pause') && (race.state === 'racing' || race.state === 'paused')) {
    race.state = race.state === 'racing' ? 'paused' : 'racing';
  }
  if (wasPressed(input, 'restart') && race.state !== 'title') startCountdown();
  if (race.state !== 'paused' && !race.frozen) {
    update(dt, now);
    updateParticles(particles, dt);
  }
  draw();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

// --- boot -------------------------------------------------------------------
buildField();
placeOnGrid();
if (shotName) {
  // A staged scene freezes the race: the loop keeps drawing the staged
  // moment, so a screenshot always catches it.
  stageShot(shotName, race);
  race.frozen = true;
  race.shotName = shotName;
} else {
  race.state = 'title';
}

// Test hooks: the playtest reads the live race through these.
window.__race = race;
window.__track = track;
requestAnimationFrame(frame);
