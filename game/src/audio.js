// Sound, synthesized live with WebAudio oscillators — no audio files, no
// network. Created lazily on the first user gesture; silent until then.
let context = null;
let engineOsc = null;
let engineGain = null;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  } catch {
    return null;
  }
  return context;
}

/** Start the synth (call from a user gesture). Returns true when sound is live. */
export function startAudio() {
  return ensureContext() !== null;
}

function tone(freq, duration, type, volume, slideTo) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

/** A short wooden knock when a beam is placed. */
export function playPlace() {
  tone(220, 0.09, 'triangle', 0.25, 140);
}

/** A metallic ping when a cable is hung. */
export function playCable() {
  tone(660, 0.12, 'sine', 0.2, 880);
}

/** A creak as an overloaded beam strains. */
export function playCreak() {
  tone(90, 0.35, 'sawtooth', 0.12, 55);
}

/** A low crunch when a beam snaps. */
export function playSnap() {
  tone(140, 0.4, 'sawtooth', 0.35, 40);
  tone(70, 0.3, 'square', 0.2, 35);
}

/** A deep boom for a bomb or a quake. */
export function playBoom() {
  tone(60, 0.7, 'sine', 0.5, 28);
  tone(45, 0.5, 'sawtooth', 0.25, 30);
}

/** A rising arpeggio when the cargo is delivered. */
export function playWin() {
  const ctx = ensureContext();
  if (!ctx) return;
  [523, 659, 784, 1047].forEach((freq, index) => {
    setTimeout(() => tone(freq, 0.25, 'triangle', 0.3), index * 110);
  });
}

/** A sad descending pair when the cargo is lost. */
export function playLose() {
  tone(330, 0.3, 'triangle', 0.25, 220);
  setTimeout(() => tone(220, 0.45, 'triangle', 0.25, 147), 160);
}

/** The rover's engine hum, following the gas pedal (0 to 1). */
export function setEngineHum(level) {
  const ctx = ensureContext();
  if (!ctx) return;
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineGain.gain.value = 0;
    engineOsc.connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  }
  engineGain.gain.setTargetAtTime(level * 0.06, ctx.currentTime, 0.1);
  engineOsc.frequency.setTargetAtTime(55 + level * 70, ctx.currentTime, 0.1);
}
