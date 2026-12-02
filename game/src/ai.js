// Coral Coast GP — the rivals: each one steers at a point a little ahead
// on the racing line, brakes for the corner it can see coming, and has its
// pace pulled toward the player's progress so the field stays close.

import { TRACK } from './config.js';
import { pointAt, cornerSpeed } from './track.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Per-rival driving state: a racing-line offset and a little wobble. */
export function makeDriver(rival, index) {
  return {
    rival,
    // Each rival hugs a slightly different line through the corners.
    lineOffset: [-26, 0, 26][index % 3],
    wobblePhase: index * 2.1,
    wobbleT: 0,
  };
}

/**
 * What a rival asks its car to do this frame. `playerProgress` is the
 * player's total progress, so a rival ahead eases off and one behind digs
 * in — the rubber band that keeps a race a race.
 */
export function driveRival(driver, car, dt, track, playerProgress, raceTime) {
  driver.wobbleT += dt;
  const pts = track.points;
  const count = pts.length;

  // Aim at a point ahead on the racing line, not at the car itself: aiming
  // ahead is what keeps a driver smooth through a corner.
  const look = 16 + Math.floor(car.speed / 60);
  const target = pts[(car.sample + look) % count];
  const wobble = Math.sin(driver.wobbleT * 0.7 + driver.wobblePhase) * 8;
  const side = driver.lineOffset + wobble;
  const tx = target.x + Math.cos(target.heading + Math.PI / 2) * side;
  const ty = target.y + Math.sin(target.heading + Math.PI / 2) * side;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = clamp(diff * 2.4, -1, 1);

  // Brake early for the corner ahead: the allowed speed falls as the road
  // bends, and a rival at full chat into the hairpin would never make it.
  const allowed = cornerSpeed(track, car.sample, 30);
  const myTop = car.def.topSpeed * driver.rival.skill;
  const gap = car.totalProgress - playerProgress;
  const band = clamp(1 - gap * 0.16, 0.86, 1.12);
  const targetSpeed = Math.min(myTop, allowed) * band;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed * 1.06 ? 1 : 0;
  // A rival that has spun faces the wrong way: ease off until it recovers.
  const facingWrong = Math.abs(diff) > 2.2;
  return {
    throttle: facingWrong ? 0 : throttle,
    brake,
    steer,
    handbrake: false,
  };
}

/** Where a rival starts on the grid: slot 1..3, behind the player. */
export function rivalGridSlot(index) {
  return index + 1;
}
