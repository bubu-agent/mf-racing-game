// Coral Coast GP — sound: everything synthesized with WebAudio, no files.
// An engine hum that follows speed, a skid hiss, countdown beeps and a
// little fanfare for the finish. Silent until the player first interacts.

export function makeSound() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

function ensure(s) {
  if (s.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    s.ctx = new Ctx();
    // Engine: two detuned saws through a low-pass, quiet under everything.
    s.engine = s.ctx.createOscillator();
    const osc2 = s.ctx.createOscillator();
    s.engine.type = 'sawtooth';
    osc2.type = 'sawtooth';
    s.engine.frequency.value = 60;
    osc2.frequency.value = 91;
    const filter = s.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    s.engineGain = s.ctx.createGain();
    s.engineGain.gain.value = 0;
    s.engine.connect(filter);
    osc2.connect(filter);
    filter.connect(s.engineGain);
    s.engineGain.connect(s.ctx.destination);
    s.engine.start();
    osc2.start();
    s.engine2 = osc2;
    // Skid: looped noise through a band-pass, silent until a drift.
    const len = s.ctx.sampleRate * 0.5;
    const buf = s.ctx.createBuffer(1, len, s.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    s.skid = s.ctx.createBufferSource();
    s.skid.buffer = buf;
    s.skid.loop = true;
    const bp = s.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    s.skidGain = s.ctx.createGain();
    s.skidGain.gain.value = 0;
    s.skid.connect(bp);
    bp.connect(s.skidGain);
    s.skidGain.connect(s.ctx.destination);
    s.skid.start();
    s.started = true;
    return true;
  } catch {
    return false;
  }
}

/** Call from the first user gesture; browsers block audio before one. */
export function unlockSound(s) {
  if (!ensure(s)) return;
  if (s.ctx.state === 'suspended') void s.ctx.resume();
}

/** Engine pitch follows speed; skid gain follows a drift. Mute silences all. */
export function updateSound(s, speed, topSpeed, drifting, offTrack) {
  if (!s.ctx || s.muted) {
    if (s.engineGain) s.engineGain.gain.value = 0;
    if (s.skidGain) s.skidGain.gain.value = 0;
    return;
  }
  const t = s.ctx.currentTime;
  const rev = 55 + (speed / topSpeed) * 165 + (offTrack ? 8 : 0);
  s.engine.frequency.setTargetAtTime(rev, t, 0.08);
  s.engine2.frequency.setTargetAtTime(rev * 1.5, t, 0.08);
  s.engineGain.gain.setTargetAtTime(speed > 20 ? 0.045 : 0, t, 0.1);
  s.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.06);
}

function beep(s, freq, dur, when = 0, vol = 0.12) {
  if (!s.ctx || s.muted) return;
  const t = s.ctx.currentTime + when;
  const o = s.ctx.createOscillator();
  const g = s.ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(s.ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function countdownBeep(s, step) {
  // step 3, 2, 1: low beep; step 0 (GO): a higher, longer one.
  if (step === 0) beep(s, 880, 0.4, 0, 0.16);
  else beep(s, 440, 0.16);
}

export function scrapeSound(s) {
  if (!s.ctx || s.muted) return;
  const t = s.ctx.currentTime;
  const len = s.ctx.sampleRate * 0.12;
  const buf = s.ctx.createBuffer(1, len, s.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = s.ctx.createBufferSource();
  src.buffer = buf;
  const hp = s.ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2400;
  const g = s.ctx.createGain();
  g.gain.value = 0.1;
  src.connect(hp);
  hp.connect(g);
  g.connect(s.ctx.destination);
  src.start(t);
}

export function finishFanfare(s) {
  if (!ensure(s) || s.muted) return;
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => beep(s, f, 0.28, i * 0.13, 0.14));
}

export function toggleMute(s) {
  s.muted = !s.muted;
  if (s.muted) {
    if (s.engineGain) s.engineGain.gain.value = 0;
    if (s.skidGain) s.skidGain.gain.value = 0;
  }
  return s.muted;
}
