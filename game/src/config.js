// Canyon Crossing: every tuning number and colour in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The toolbar lives at the
// top of the same canvas, so screenshots always show it.

export const FIELD = { width: 1280, height: 480 };

export const TOOLBAR = { height: 56 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** The canyon: solid cliffs left and right, open gap between them. */
export const CANYON = {
  leftEdge: 340,
  rightEdge: 940,
  cliffTopY: 360,
  floorY: 470,
  pillarLeft: 618,
  pillarRight: 662,
  pillarTopY: 344,
};

/** Fixed anchor points a beam or cable can start from. */
export const ANCHORS = [
  { x: 340, y: 160, kind: 'face' },
  { x: 340, y: 240, kind: 'face' },
  { x: 340, y: 420, kind: 'face' },
  { x: 340, y: 364, kind: 'deck' },
  { x: 940, y: 160, kind: 'face' },
  { x: 940, y: 240, kind: 'face' },
  { x: 940, y: 420, kind: 'face' },
  { x: 940, y: 364, kind: 'deck' },
  { x: 640, y: 344, kind: 'pillar' },
  { x: 300, y: 96, kind: 'high' },
  { x: 980, y: 96, kind: 'high' },
];

export const BEAM = {
  maxLength: 330,
  minLength: 40,
  thickness: 10,
  cost: 10,
  baseCapacity: 2.2,
  cableBonus: 1.2,
  breakDelaySteps: 35,
  maxFlexDegrees: 35,
};

export const CABLE = { cost: 5, maxLength: 420 };

export const BUDGET = 100;

export const ROVER = {
  startX: 210,
  startY: 330,
  chassisWidth: 76,
  chassisHeight: 18,
  wheelRadius: 15,
  wheelOffsetX: 26,
  cargoSize: 26,
  driveTorque: 0.9,
  maxWheelSpeed: 0.32,
};

export const BOMB = { radius: 130, impulse: 0.045 };

export const PALETTE = {
  skyTop: '#2b4a6f',
  skyBottom: '#8fb6d9',
  sun: '#ffd76a',
  cliff: '#8a5a3b',
  cliffDark: '#6b4229',
  cliffTop: '#5d7a45',
  rock: '#7d6a5c',
  water: '#2f6f8f',
  beam: '#c98f4a',
  beamDark: '#9c6a2e',
  cable: '#e8e8e8',
  roverBody: '#e5534b',
  roverDark: '#a8322b',
  wheel: '#22242a',
  cargo: '#f2c94c',
  panel: '#1d2733',
  panelEdge: '#3d4f63',
  text: '#f2f5f7',
  muted: '#aeb9c6',
  accent: '#ffd76a',
  danger: '#ff6b5e',
  ok: '#7ddc8a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
