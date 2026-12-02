// Coral Coast GP — car physics: arcade, but honest. Speed lives along the
// car's nose, steering bites harder the slower you go, the handbrake trades
// grip for yaw (a drift), and the world pushes back when you leave the road
// or kiss the wall.

import { TRACK } from './config.js';
import { nearestSample, cornerSpeed } from './track.js';

/** A car on the track: position, heading, speed and the state a drift leaves. */
export function makeCar(def, name, color) {
  return {
    def,
    name,
    color,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    // Sideways velocity the drift keeps alive; it decays as grip returns.
    slide: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    // Progress bookkeeping, filled by the race each frame.
    sample: 0,
    lateral: 0,
    progress: 0,
    totalProgress: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    lapStartMs: 0,
    stuckT: 0,
    // What the driver asked for this frame.
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
  };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Step one car for `dt` seconds. `input` is { throttle 0..1, brake 0..1,
 * steer -1..1, handbrake } and the car answers with speed, drift and
 * contact flags the renderer and sound read.
 */
export function stepCar(car, input, dt, track) {
  const def = car.def;
  const onRoad = Math.abs(car.lateral) <= TRACK.halfWidth;
  car.offTrack = !onRoad;

  // --- longitudinal: throttle, braking, drag, off-road drag
  if (input.throttle > 0) {
    const pull = def.accel * (1 - car.speed / (def.topSpeed * 1.12));
    car.speed += pull * input.throttle * dt;
  }
  if (input.brake > 0) car.speed -= def.brake * input.brake * dt;
  if (!input.throttle && !input.brake) car.speed -= car.speed * 0.25 * dt;
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.12) * dt;
  if (car.speed < 0) car.speed = 0;
  if (car.speed > def.topSpeed) car.speed = def.topSpeed;

  // --- steering: quick at low speed, measured at full chat; the handbrake
  // loosens the rear so the car rotates instead of gripping.
  const speedFactor = clamp(car.speed / 240, 0.25, 1);
  const steerAuthority = def.grip * (1.25 - speedFactor * 0.55);
  const driftBoost = input.handbrake && car.speed > 140 ? 1.9 : 1;
  car.angle += input.steer * steerAuthority * driftBoost * speedFactor * dt;
  car.drifting = input.handbrake && car.speed > 140 && Math.abs(input.steer) > 0.15;

  // --- drift: the handbrake stores sideways speed; grip bleeds it away.
  const targetSlide = car.drifting ? input.steer * car.speed * 0.42 : 0;
  const gripRate = car.drifting ? 1.6 : car.offTrack ? 2.2 : 6.5;
  car.slide += (targetSlide - car.slide) * Math.min(1, gripRate * dt);

  // --- integrate: forward along the nose, sideways along the slide.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const nx = -fy;
  const ny = fx;
  car.x += (fx * car.speed + nx * car.slide) * dt;
  car.y += (fy * car.speed + ny * car.slide) * dt;

  // --- track contact: where the car is against the road, and the wall.
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.lateral = near.lateral;
  car.progress = near.index / track.count;
  const wallAt = TRACK.halfWidth + 26;
  car.scraping = false;
  if (Math.abs(car.lateral) > wallAt) {
    // Pushed back onto the road, speed scrubbed, sparks for the renderer.
    const p = near.point;
    const side = Math.sign(car.lateral);
    const nx2 = Math.cos(p.heading + Math.PI / 2);
    const ny2 = Math.sin(p.heading + Math.PI / 2);
    car.x = p.x + nx2 * side * wallAt;
    car.y = p.y + ny2 * side * wallAt;
    car.speed *= 1 - Math.min(0.55, 2.4 * dt);
    car.slide *= 0.4;
    car.scraping = true;
    // Nudge the nose back toward the road so a scrape does not wedge the car.
    const toRoad = p.heading - car.angle;
    let d = toRoad;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    car.angle += d * Math.min(1, 3 * dt);
  }

  // --- stuck: barely moving on the road for a while means spun around.
  if (car.speed < 12 && input.throttle > 0) car.stuckT += dt;
  else car.stuckT = 0;
  if (car.stuckT > 4) {
    const p = near.point;
    car.x = p.x;
    car.y = p.y;
    car.angle = p.heading;
    car.speed = 0;
    car.slide = 0;
    car.stuckT = 0;
  }
  return car;
}

/** The speed a corner ahead allows — shared by the AI and the brake hint. */
export function speedForCorner(track, car) {
  return cornerSpeed(track, car.sample, 26);
}
