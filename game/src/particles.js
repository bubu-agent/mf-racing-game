// Coral Coast GP — particles and marks: tire smoke when a car drifts,
// sparks when it scrapes the wall, dust off the road, skid marks that stay
// on the asphalt, and confetti when a race is won.

export function makeParticles() {
  return { smoke: [], sparks: [], dust: [], marks: [], confetti: [] };
}

function push(list, item, max) {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
}

/** White-grey smoke from a drifting or spinning rear wheel. */
export function puffSmoke(p, x, y, strength = 1) {
  for (let i = 0; i < 2; i++) {
    push(
      p.smoke,
      {
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 24,
        vy: (Math.random() - 0.5) * 24 - 12,
        r: 7 + Math.random() * 9,
        life: 0.7 + Math.random() * 0.5,
        age: 0,
        strength,
      },
      240,
    );
  }
}

/** Orange sparks where a car scrapes the wall. */
export function sparkBurst(p, x, y) {
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 220;
    push(
      p.sparks,
      {
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.25,
        age: 0,
      },
      200,
    );
  }
}

/** Brown dust kicked up off the road. */
export function puffDust(p, x, y) {
  push(
    p.dust,
    { x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 6 + Math.random() * 6, life: 0.5, age: 0 },
    160,
  );
}

/** A skid mark: a short dark segment the drift leaves on the asphalt. */
export function addSkid(p, x1, y1, x2, y2, alpha) {
  push(p.marks, { x1, y1, x2, y2, alpha, age: 0, life: 9 }, 420);
}

/** Confetti over the finish-line moment. */
export function confettiBurst(p, x, y) {
  const colors = ['#ff4d3d', '#ffb02e', '#19b8c4', '#f4f1e6', '#7ed957'];
  for (let i = 0; i < 60; i++) {
    push(
      p.confetti,
      {
        x: x + (Math.random() - 0.5) * 260,
        y: y - Math.random() * 120,
        vx: (Math.random() - 0.5) * 90,
        vy: 40 + Math.random() * 90,
        color: colors[i % colors.length],
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 8,
        life: 2.2 + Math.random(),
        age: 0,
      },
      300,
    );
  }
}

export function updateParticles(p, dt) {
  for (const list of [p.smoke, p.sparks, p.dust, p.confetti]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      it.age += dt;
      if (it.age >= it.life) {
        list.splice(i, 1);
        continue;
      }
      it.x += (it.vx ?? 0) * dt;
      it.y += (it.vy ?? 0) * dt;
      if (it.vx !== undefined) it.vx *= 1 - 1.6 * dt;
      if (it.vy !== undefined && list === p.confetti) it.vy += 30 * dt;
      if (it.r !== undefined) it.r += 14 * dt;
      if (it.rot !== undefined) it.rot += it.vr * dt;
    }
  }
  for (let i = p.marks.length - 1; i >= 0; i--) {
    p.marks[i].age += dt;
    if (p.marks[i].age >= p.marks[i].life) p.marks.splice(i, 1);
  }
}
