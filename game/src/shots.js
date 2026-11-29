// The screenshot scenes behind ?shot=build|cross|collapse|result. Each one
// builds a real bridge with the same buildBeam/buildCable calls a player
// makes, then plays the real physics forward for a fixed number of steps,
// steered by a simple autopilot (full gas, brake when the goal is reached),
// so the frame is what a short game really looks like and the same steps
// always give the same frame.
import { buildBeam, buildCable } from './bridge.js';
import { deliveryScore, roverStatus } from './rover.js';
import { SCREEN_PLAY, SCREEN_RESULT } from './render.js';

/** Price the autopilot's free bridge at the real material rates, so the HUD is honest. */
function priceBridge(session) {
  const counts = { beams: 0, cables: 0 };
  for (const beam of session.bridge.beams) if (!beam.broken) counts.beams += 1;
  counts.cables = session.bridge.cables.length;
  session.bridge.spent = counts.beams * 10 + counts.cables * 5;
}

/** The strong bridge: deck beams, truss beams and two cables. */
export function buildStrongBridge(session) {
  const { bridge } = session;
  buildBeam(bridge, { x: 340, y: 364 }, { x: 640, y: 344 }, true);
  buildBeam(bridge, { x: 640, y: 344 }, { x: 940, y: 364 }, true);
  buildBeam(bridge, { x: 340, y: 420 }, { x: 640, y: 344 }, true);
  buildBeam(bridge, { x: 940, y: 420 }, { x: 640, y: 344 }, true);
  buildCable(bridge, { x: 300, y: 96 }, { x: 490, y: 354 }, true);
  buildCable(bridge, { x: 980, y: 96 }, { x: 790, y: 354 }, true);
  priceBridge(session);
}

/** The weak bridge: two deck beams, no cables, no truss — it will not hold. */
export function buildWeakBridge(session) {
  const { bridge } = session;
  buildBeam(bridge, { x: 340, y: 364 }, { x: 640, y: 344 }, true);
  buildBeam(bridge, { x: 640, y: 344 }, { x: 940, y: 364 }, true);
  priceBridge(session);
}

/** The half-built bridge: left span done, the right span still a ghost line. */
export function buildPartialBridge(session) {
  const { bridge } = session;
  buildBeam(bridge, { x: 340, y: 364 }, { x: 640, y: 344 }, true);
  buildBeam(bridge, { x: 340, y: 420 }, { x: 640, y: 344 }, true);
  buildCable(bridge, { x: 300, y: 96 }, { x: 490, y: 354 }, true);
  priceBridge(session);
}

/**
 * Drive forward until `stop(session)` is true or `maxSteps` pass, stepping
 * the real game (physics, bridge stress, win/lose checks) each step.
 */
function driveUntil(session, stepGame, stop, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    stepGame(session, 1);
    if (stop(session)) return i;
  }
  return maxSteps;
}

/**
 * Stage the named scene on a fresh session and return what to draw over it:
 * the screen, the result panel (if any), and the seconds on the clock.
 */
export function stageShot(name, session, stepGame) {
  session.reset();
  session.screen = SCREEN_PLAY;
  if (name === 'build') {
    buildPartialBridge(session);
    for (let i = 0; i < 60; i += 1) stepGame(session, 0);
    session.ghost = { from: { x: 640, y: 344 }, to: { x: 940, y: 364 }, valid: true };
    session.tool = 'beam';
    session.message = 'Snap a beam from the pillar peg to the far cliff';
    return { screen: SCREEN_PLAY, result: null, seconds: session.seconds };
  }
  if (name === 'cross') {
    buildStrongBridge(session);
    for (let i = 0; i < 30; i += 1) stepGame(session, 0);
    driveUntil(session, stepGame, (s) => roverStatus(s.rover).x >= 640, 600);
    session.tool = 'beam';
    session.driving = true;
    return { screen: SCREEN_PLAY, result: null, seconds: session.seconds };
  }
  if (name === 'collapse') {
    session.suppressResult = true;
    buildWeakBridge(session);
    for (let i = 0; i < 30; i += 1) stepGame(session, 0);
    driveUntil(session, stepGame, (s) => {
      const status = roverStatus(s.rover);
      return status.y > 400 && status.x > 420 && status.x < 900;
    }, 900);
    session.tool = 'beam';
    session.driving = true;
    return { screen: SCREEN_PLAY, result: null, seconds: session.seconds };
  }
  // result: the full crossing, cargo safe, score panel up.
  buildStrongBridge(session);
  for (let i = 0; i < 30; i += 1) stepGame(session, 0);
  driveUntil(session, stepGame, (s) => {
    const status = roverStatus(s.rover);
    return status.onFarCliff && status.cargoAboard;
  }, 1200);
  const status = roverStatus(session.rover);
  const score = deliveryScore(session.bridge.spent, session.seconds, status.cargoAboard);
  session.result = { won: true, score };
  session.screen = SCREEN_RESULT;
  return { screen: SCREEN_RESULT, result: session.result, seconds: session.seconds };
}
