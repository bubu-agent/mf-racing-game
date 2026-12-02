// Coral Coast GP — configuration: the track, the cars, the race.
// Everything tunable lives here so the rest of the game reads like a race,
// not a bag of magic numbers.

export const WORLD = { width: 2600, height: 1700 };

// The circuit, as control points the spline runs through. Shaped to be
// readable at a glance: a long beach straight along the bottom, a tight
// hairpin at the west end, a fast right-hand sweeper up the east side, and
// a set of S-curves across the north. Start/finish sits on the straight,
// just east of the hairpin exit.
export const TRACK_POINTS = [
  { x: 420, y: 1290 },
  { x: 760, y: 1330 },
  { x: 1180, y: 1300 },
  { x: 1620, y: 1330 },
  { x: 2050, y: 1280 },
  { x: 2320, y: 1120 },
  { x: 2380, y: 820 },
  { x: 2280, y: 540 },
  { x: 2000, y: 380 },
  { x: 1680, y: 470 },
  { x: 1420, y: 330 },
  { x: 1080, y: 300 },
  { x: 760, y: 380 },
  { x: 480, y: 560 },
  { x: 330, y: 820 },
  { x: 300, y: 1080 },
];

export const TRACK = {
  halfWidth: 62,
  kerbWidth: 12,
  // How many samples the closed spline is cut into (physics + rendering).
  samples: 720,
};

// Three cars that play differently. Same race, different answers to every
// corner: top speed, acceleration and grip are never all best at once.
export const CARS = [
  {
    id: 'comet',
    name: 'COMET',
    tag: 'Balanced · the all-rounder',
    color: '#ff4d3d',
    dark: '#b3271d',
    topSpeed: 560,
    accel: 430,
    grip: 3.4,
    brake: 760,
    // Silhouette: long-nose open-wheeler.
    shape: 'open',
  },
  {
    id: 'stingray',
    name: 'STINGRAY',
    tag: 'Top speed · late braker',
    color: '#19b8c4',
    dark: '#0d6f78',
    topSpeed: 640,
    accel: 350,
    grip: 3.0,
    brake: 700,
    // Silhouette: long GT coupe with a tail fin.
    shape: 'gt',
  },
  {
    id: 'pip',
    name: 'PIP',
    tag: 'Quick off the line · grips hard',
    color: '#ffb02e',
    dark: '#b97a08',
    topSpeed: 500,
    accel: 540,
    grip: 4.2,
    brake: 860,
    // Silhouette: short hatchback, upright and eager.
    shape: 'hatch',
  },
];

// The field: the player plus three rivals, each with a driving style that
// shows in how they take corners and how close they stay.
export const RIVALS = [
  { car: 'stingray', name: 'MARLA', skill: 0.97, color: '#19b8c4' },
  { car: 'comet', name: 'JUNO', skill: 0.93, color: '#ff4d3d' },
  { car: 'pip', name: 'BEX', skill: 0.89, color: '#ffb02e' },
];

export const RACE = {
  laps: 3,
  countdownMs: 3000,
  // A rival's pace is pulled toward the player's progress so the field
  // stays close for a whole race instead of spreading out by lap two.
  rubberBand: 0.16,
  // Seconds a car may sit still before the game nudges it back on track.
  stuckSeconds: 4,
};

export const VIEW = {
  width: 1280,
  height: 800,
  // Camera zoom while racing; the title screen zooms out to show the coast.
  zoom: 0.92,
  titleZoom: 0.42,
};

export const PALETTE = {
  grass: '#4d9b4f',
  grassDark: '#438a46',
  sand: '#e8cf96',
  sea: '#1f7fa8',
  seaDeep: '#16607f',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbRed: '#d93a2b',
  kerbWhite: '#f2ede2',
  line: '#f5f0dc',
  hud: '#10151c',
  hudPanel: 'rgba(12, 18, 26, 0.82)',
  text: '#f4f1e6',
  accent: '#ffb02e',
};
