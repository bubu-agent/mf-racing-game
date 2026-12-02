// Coral Coast GP — input: keyboard state plus the mouse, read as a plain
// object each frame. No key is ever read twice from the event itself.

export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, down: false },
    // Edge-triggered presses, consumed by the game each frame.
    pressed: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'handbrake',
  Enter: 'enter',
  KeyR: 'restart',
  KeyP: 'pause',
  KeyM: 'mute',
  Escape: 'escape',
  Digit1: 'car1',
  Digit2: 'car2',
  Digit3: 'car3',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    if (name === 'handbrake' || name === 'up' || name === 'down' || name === 'left' || name === 'right') e.preventDefault();
    if (!e.repeat) input.pressed.add(name);
    input.keys.add(name);
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) input.keys.delete(name);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouse.down = true;
    input.mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
}

/** Driving intent for this frame: throttle, brake, steer, handbrake. */
export function drivingInput(input) {
  return {
    throttle: input.keys.has('up') ? 1 : 0,
    brake: input.keys.has('down') ? 1 : 0,
    steer: (input.keys.has('left') ? -1 : 0) + (input.keys.has('right') ? 1 : 0),
    handbrake: input.keys.has('handbrake'),
  };
}

/** Was `name` pressed since the last frame? Consumes the press. */
export function wasPressed(input, name) {
  if (!input.pressed.has(name)) return false;
  input.pressed.delete(name);
  return true;
}

/** Clear the edge presses at the end of a frame. */
export function endFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
