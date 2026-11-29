// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between three screens: title, play and result.
//
// ?shot=build|cross|collapse|result stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { ANCHORS, BEAM, BOMB, CABLE, STEP } from './config.js';
import { blastBeams, buildBeam, buildCable, createBridge, eraseAt, shakeBridge, snapPoint, snapToGrid, updateBridgeStress } from './bridge.js';
import { createPhysics, explodeAt, quakeWorld, stepPhysics } from './physics.js';
import { createRover, deliveryScore, driveRover, removeRover, roverLoadBodies, roverStatus, updateCargoStrap } from './rover.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_RESULT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playBoom, playCable, playCreak, playLose, playPlace, playSnap, playWin, setEngineHum, startAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const live = !shot;

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 480;
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

/** A fresh session: new physics, empty bridge, rover at the start line. */
function createSession() {
  const physics = createPhysics(ANCHORS);
  const bridge = createBridge(physics);
  const rover = createRover(physics);
  return {
    physics,
    bridge,
    rover,
    bombs: [],
    shake: 0,
    seconds: 0,
    screen: SCREEN_TITLE,
    result: null,
    message: '',
    messageUntil: 0,
    tool: 'beam',
    driving: false,
    ghost: null,
    spent: 0,
    cargoLost: false,
    delivered: false,
    suppressResult: false,
    stepCount: 0,
    reset() {
      const fresh = createSession();
      Object.assign(this, fresh, { screen: SCREEN_PLAY, message: 'Build a bridge, then drive across' });
    },
  };
}

const session = createSession();

// Debug handle for automated play-testing (rover position, bridge counts).
window.__canyon = session;

/** One fixed step of the live game: physics, stress, driving, bombs, result. */
export function stepGame(world, gas) {
  world.stepCount += 1;
  stepPhysics(world.physics);
  if (world.rover) {
    driveRover(world.rover, gas);
    updateCargoStrap(world.rover);
    const before = world.bridge.brokenCount;
    updateBridgeStress(world.bridge, roverLoadBodies(world.rover));
    if (world.bridge.brokenCount > before) {
      if (live) playSnap();
      for (const beam of world.bridge.beams) {
        if (beam.broken && !beam.dusted) {
          beam.dusted = true;
          renderer.spawnBurst(beam.body.position.x, beam.body.position.y, 26, ['#c98f4a', '#9c6a2e', '#8a5a3b'], 3, 0.15, 5, 60);
        }
      }
    }
    const stressed = world.bridge.beams.some((b) => !b.broken && b.stressSteps > 0);
    if (stressed && live && world.stepCount % 30 === 0) playCreak();
    const status = roverStatus(world.rover);
    world.cargoLost = status.cargoLost;
    world.delivered = status.onFarCliff && status.cargoAboard;
    if (!world.result && !world.suppressResult) {
      if (world.delivered) {
        world.result = { won: true, score: deliveryScore(world.bridge.spent, world.seconds, true) };
        world.screen = SCREEN_RESULT;
        if (live) {
          playWin();
          renderer.spawnConfetti();
        }
      } else if (status.cargoLost) {
        world.result = { won: false, score: deliveryScore(world.bridge.spent, world.seconds, false) };
        world.screen = SCREEN_RESULT;
        if (live) playLose();
      }
    }
    if (world.screen === SCREEN_PLAY && !world.result) world.seconds += STEP;
  }
  for (let i = world.bombs.length - 1; i >= 0; i -= 1) {
    const bomb = world.bombs[i];
    bomb.timer -= 1;
    if (bomb.timer <= 0) {
      world.bombs.splice(i, 1);
      explodeAt(world.physics, bomb, BOMB.radius, BOMB.impulse);
      blastBeams(world.bridge, bomb, BOMB.radius);
      renderer.spawnBurst(bomb.x, bomb.y, 60, ['#ff6b5e', '#ffd76a', '#8a8a8a', '#22242a'], 6, 0.2, 7, 70);
      world.shake = 16;
      if (live) playBoom();
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.6);
  if (world.message && world.stepCount > world.messageUntil) world.message = '';
  world.spent = world.bridge.spent;
}

function showMessage(text, seconds = 3) {
  session.message = text;
  session.messageUntil = session.stepCount + seconds * 60;
}

function runShot(name) {
  const valid = ['build', 'cross', 'collapse', 'result'].includes(name) ? name : 'build';
  const scene = stageShot(valid, session, stepGame);
  session.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(session);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    session.reset();
    announce('Playing. Build a bridge, then drive the rover across.');
  }

  function placeRover(point) {
    removeRover(session.rover);
    session.rover = createRover(session.physics, point.x, point.y - 30);
    showMessage('Rover placed — press SPACE and drive');
  }

  function handleEvents() {
    for (const event of input.takeEvents()) {
      startAudio();
      if (session.screen !== SCREEN_PLAY && (event.type === 'confirm' || event.type === 'click' || event.type === 'drag-end')) {
        startGame();
        continue;
      }
      if (event.type === 'reset') {
        startGame();
        continue;
      }
      if (session.screen !== SCREEN_PLAY) continue;
      if (event.type === 'tool') {
        input.tool = event.tool;
        session.tool = event.tool;
        session.driving = false;
      } else if (event.type === 'drive-toggle') {
        session.driving = !session.driving;
        input.driving = session.driving;
        showMessage(session.driving ? 'DRIVING — steer with ◀ ▶' : 'BUILDING — pick a tool');
      } else if (event.type === 'toolbar') {
        if (event.id === 'drive') {
          session.driving = !session.driving;
          input.driving = session.driving;
          showMessage(session.driving ? 'DRIVING — steer with ◀ ▶' : 'BUILDING — pick a tool');
        } else if (event.id === 'quake') {
          quakeWorld(session.physics, 0.004);
          shakeBridge(session.bridge, 40);
          session.shake = 12;
          playBoom();
          showMessage('Earthquake! Weak spans will give way…');
        } else if (event.id === 'reset') {
          startGame();
        } else {
          input.tool = event.id;
          session.tool = event.id;
          session.driving = false;
        }
      } else if (event.type === 'quake') {
        quakeWorld(session.physics, 0.004);
        shakeBridge(session.bridge, 40);
        session.shake = 12;
        playBoom();
      } else if (event.type === 'click' && !session.driving) {
        const point = snapToGrid(event.point);
        if (event.tool === 'erase') {
          const removed = eraseAt(session.bridge, point);
          showMessage(removed ? `Bulldozed ${removed} beam${removed > 1 ? 's' : ''}` : 'Nothing to bulldoze there');
        } else if (event.tool === 'rover') {
          placeRover(point);
        } else if (event.tool === 'bomb') {
          session.bombs.push({ x: point.x, y: point.y, timer: 36 });
          showMessage('Bomb planted — stand back!');
        }
      } else if (event.type === 'drag-end' && !session.driving) {
        const from = snapPoint(event.from);
        const to = snapPoint(event.to);
        if (session.tool === 'beam') {
          const { beam, reason } = buildBeam(session.bridge, from, to);
          if (beam) {
            playPlace();
            showMessage('Beam placed — 10 material');
          } else showMessage(reason || 'Cannot build there');
        } else if (session.tool === 'cable') {
          const { cable, reason } = buildCable(session.bridge, event.from, to);
          if (cable) {
            playCable();
            showMessage('Cable hung — 5 material');
          } else showMessage(reason || 'Cables hang from the high pegs');
        }
      }
    }
    // Ghost preview while dragging a beam or cable.
    if (input.dragStart && (session.tool === 'beam' || session.tool === 'cable') && !session.driving) {
      const from = snapPoint(input.dragStart);
      const to = snapPoint(input.mouse);
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      session.ghost = { from, to, valid: length <= (session.tool === 'beam' ? BEAM.maxLength : CABLE.maxLength) && length >= BEAM.minLength };
    } else if (!shot) {
      session.ghost = null;
    }
    input.tool = session.tool;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleEvents();
    if (session.screen === SCREEN_PLAY) {
      const gas = session.driving ? input.gas() : 0;
      while (accumulator >= STEP) {
        stepGame(session, gas);
        accumulator -= STEP;
      }
      if (live) setEngineHum(session.driving ? Math.abs(gas) : 0);
    } else {
      accumulator = 0;
      if (live) setEngineHum(0);
    }
    renderer.draw(session);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session.screen === SCREEN_PLAY) session.screen = SCREEN_TITLE;
  });

  announce('Canyon Crossing. Click or press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
