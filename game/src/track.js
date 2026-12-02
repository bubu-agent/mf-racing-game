// Coral Coast GP — the track: a closed Catmull-Rom spline through the
// control points, sampled once, then queried for everything the race needs
// (where a car is, how sharp the road ahead is, where the start line is).

import { TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Build the sampled centreline: points, headings and a running distance. */
export function buildTrack() {
  const n = TRACK_POINTS.length;
  const per = Math.floor(TRACK.samples / n);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let k = 0; k < per; k++) pts.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Heading and cumulative distance per sample.
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Curvature ahead of each sample, smoothed: what the AI (and the
  // braking hint) reads to decide how fast a corner can be taken.
  for (let i = 0; i < pts.length; i++) {
    let turn = 0;
    for (let k = 1; k <= 6; k++) {
      const h1 = pts[(i + k - 1) % pts.length].heading;
      const h2 = pts[(i + k) % pts.length].heading;
      let d = h2 - h1;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += d;
    }
    pts[i].curve = turn;
  }
  return { points: pts, length, count: pts.length };
}

/**
 * The sample nearest a world position, with how far off the centreline the
 * position sits (signed: positive is the left of the direction of travel).
 * A coarse sweep every 4th sample, then a local refine, keeps this cheap
 * enough to run for four cars every frame.
 */
export function nearestSample(track, x, y, hint = 0) {
  const pts = track.points;
  const count = pts.length;
  let best = hint;
  let bestD = Infinity;
  const step = 4;
  for (let i = 0; i < count; i += step) {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  for (let k = -step; k <= step; k++) {
    const i = (best + k + count) % count;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const p = pts[best];
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, point: p, lateral, dist: Math.sqrt(bestD) };
}

/** Progress around the loop, 0..1, from a sample index. */
export function progressOf(track, index) {
  return index / track.count;
}

/** A point on the centreline at progress `t` (0..1, wraps). */
export function pointAt(track, t) {
  const wrapped = ((t % 1) + 1) % 1;
  const i = Math.floor(wrapped * track.count) % track.count;
  return track.points[i];
}

/**
 * The corner speed the road ahead allows, from curvature: a straight lets
 * the car run flat out, a hairpin demands an early lift. This is the number
 * that makes braking early pay.
 */
export function cornerSpeed(track, index, lookAhead = 26) {
  const pts = track.points;
  let worst = 0;
  for (let k = 0; k < lookAhead; k++) {
    const c = Math.abs(pts[(index + k) % pts.length].curve);
    if (c > worst) worst = c;
  }
  // worst ~0 on a straight, ~0.35 in the hairpin.
  const allowed = 640 - worst * 1250;
  return Math.max(170, Math.min(640, allowed));
}

/** Grid slots: two staggered rows on the road behind the start line, taken
 * from the centreline itself so a slot never lands off the asphalt where
 * the road bends away from the start heading. */
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -30 : 30;
  const idx = (track.count - 8 - row * 7 + track.count) % track.count;
  const p = track.points[idx];
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  return {
    x: p.x + nx * side,
    y: p.y + ny * side,
    angle: p.heading,
  };
}
