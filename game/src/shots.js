// Coral Coast GP — staged scenes for the entry's screenshots, behind
// ?shot=race|grid|battle|finish. Each one arranges real game state — the
// cars on the track, the lap, the speed, the smoke and skid marks — into a
// moment the game itself can reach, then lets the normal renderer draw it.
// Nothing here draws anything of its own, so a screenshot is always the
// game's own render.

import { pointAt } from './track.js';
import { puffSmoke, addSkid, confettiBurst } from './particles.js';

/** Put a car on the centreline at progress `t`, facing along the road. */
function placeOnTrack(race, car, t, speed, offset = 0) {
  const p = pointAt(race.track, t);
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  car.x = p.x + nx * offset;
  car.y = p.y + ny * offset;
  car.angle = p.heading;
  car.speed = speed;
  car.slide = 0;
  car.sample = Math.floor((((t % 1) + 1) % 1) * race.track.count);
  car.lateral = offset;
  car.progress = ((t % 1) + 1) % 1;
}

function setRaceClock(race, lap, raceMs, bestLapMs) {
  const player = race.cars[0];
  player.lap = lap;
  race.raceMs = raceMs;
  player.bestLapMs = bestLapMs;
  player.lastLapMs = bestLapMs;
}

/** Stage `name` and leave the race frozen for the screenshot. */
export function stageShot(name, race) {
  const [player, ...rivals] = race.cars;
  race.paused = false;
  if (name === 'grid') {
    // The start: four cars on the grid, three red lights, engines revving.
    race.state = 'countdown';
    race.countdownStep = 3;
    race.countdownMs = 3000;
    race.raceMs = 0;
    player.lap = 1;
    player.bestLapMs = 0;
    race.cars.forEach((car, i) => {
      const slot = race.gridSlot(i);
      car.x = slot.x;
      car.y = slot.y;
      car.angle = slot.angle;
      car.speed = 0;
      car.slide = 0;
      car.lap = 1;
      car.totalProgress = 0;
      car.progress = 0;
      car.finished = false;
    });
    race.position = 4;
    race.brakeHint = 0;
    return 'shot';
  }

  if (name === 'race') {
    // Lap 2, hairpin, the player drifting wide with smoke and skid marks.
    race.state = 'shot';
    setRaceClock(race, 2, 97420, 31240);
    placeOnTrack(race, player, 0.865, 320, -18);
    player.angle += 0.35;
    player.slide = 130;
    player.drifting = true;
    placeOnTrack(race, rivals[0], 0.888, 300, 22);
    placeOnTrack(race, rivals[1], 0.852, 330, 20);
    placeOnTrack(race, rivals[2], 0.828, 310, -24);
    // Order the field by progress so the HUD reads 2nd of 4.
    player.totalProgress = 1 + 0.865;
    rivals[0].totalProgress = 1 + 0.888;
    rivals[1].totalProgress = 1 + 0.852;
    rivals[2].totalProgress = 1 + 0.828;
    race.position = 2;
    race.brakeHint = 0.85;
    // The drift's evidence: smoke at the rear wheels, marks on the asphalt.
    const bx = Math.cos(player.angle + Math.PI);
    const by = Math.sin(player.angle + Math.PI);
    for (let k = 0; k < 8; k++) {
      puffSmoke(race.particles, player.x + bx * (20 + k * 14), player.y + by * (20 + k * 14), 1);
    }
    for (let k = 0; k < 6; k++) {
      const ax = player.x + bx * (30 + k * 16);
      const ay = player.y + by * (30 + k * 16);
      addSkid(race.particles, ax, ay - 8, ax + 12, ay - 8, 0.85);
      addSkid(race.particles, ax, ay + 8, ax + 12, ay + 8, 0.85);
    }
    return 'shot';
  }

  if (name === 'battle') {
    // Lap 1, main straight, four cars nose to tail at full chat.
    race.state = 'shot';
    setRaceClock(race, 1, 18400, 0);
    placeOnTrack(race, rivals[0], 0.045, 540, -24);
    placeOnTrack(race, player, 0.038, 545, 18);
    placeOnTrack(race, rivals[1], 0.031, 535, -20);
    placeOnTrack(race, rivals[2], 0.024, 530, 24);
    player.totalProgress = 0.038;
    rivals[0].totalProgress = 0.045;
    rivals[1].totalProgress = 0.031;
    rivals[2].totalProgress = 0.024;
    race.position = 2;
    race.brakeHint = 0;
    return 'shot';
  }

  if (name === 'finish') {
    // The chequered flag: the player takes the win, confetti over the line.
    race.state = 'finished';
    setRaceClock(race, 3, 95480, 30110);
    player.lap = 3;
    player.finished = true;
    player.finishTime = 95480;
    placeOnTrack(race, player, 0.004, 210, 0);
    rivals[0].finished = true;
    rivals[0].finishTime = 96820;
    rivals[1].finished = true;
    rivals[1].finishTime = 98150;
    rivals[2].finished = false;
    placeOnTrack(race, rivals[0], 0.996, 200, 20);
    placeOnTrack(race, rivals[1], 0.99, 190, -20);
    placeOnTrack(race, rivals[2], 0.985, 180, 24);
    race.position = 1;
    race.results = [
      { name: player.name, car: player.def.name, time: 95480, best: 30110, you: true },
      { name: 'MARLA', car: 'STINGRAY', time: 96820, best: 30440, you: false },
      { name: 'JUNO', car: 'COMET', time: 98150, best: 31200, you: false },
      { name: 'BEX', car: 'PIP', time: 0, best: 31880, you: false },
    ];
    confettiBurst(race.particles, player.x, player.y - 40);
    return 'shot';
  }
  return null;
}
