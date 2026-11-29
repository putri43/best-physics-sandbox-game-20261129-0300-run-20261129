// The physics world: a thin wrapper around the vendored matter-js engine.
// It owns the engine, the static canyon, and the low-level body helpers; the
// bridge and rover modules decide what to build on top of it.
import { CANYON, FIELD, STEP } from './config.js';

const Matter = window.Matter;

/** A static body the world never moves: cliffs, canyon floor, anchor pegs. */
function staticBox(x, y, width, height, label) {
  return Matter.Bodies.rectangle(x, y, width, height, { isStatic: true, label, friction: 0.9 });
}

/**
 * Create a fresh physics world: engine, canyon cliffs, a mid-gap rock pillar,
 * the river at the bottom, and one static peg body per anchor point.
 */
export function createPhysics(anchors) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  const world = engine.world;
  const statics = [];
  // Left cliff: solid rock from the left edge to the gap, top surface at cliffTopY.
  statics.push(staticBox(CANYON.leftEdge / 2, (CANYON.cliffTopY + FIELD.height) / 2, CANYON.leftEdge, FIELD.height - CANYON.cliffTopY, 'cliff-left'));
  // Right cliff.
  statics.push(staticBox((CANYON.rightEdge + FIELD.width) / 2, (CANYON.cliffTopY + FIELD.height) / 2, FIELD.width - CANYON.rightEdge, FIELD.height - CANYON.cliffTopY, 'cliff-right'));
  // Canyon floor under the gap (the river bed the rover must not reach).
  statics.push(staticBox((CANYON.leftEdge + CANYON.rightEdge) / 2, CANYON.floorY + 30, CANYON.rightEdge - CANYON.leftEdge, 60, 'canyon-floor'));
  // Mid-gap rock pillar the bridge can rest on. The physics body tops out
  // at y=352, a few px below the drawn rock top (344): the beams' bottom
  // edges dip to ~349 there, so a beam that snaps and turns dynamic never
  // starts out wedged inside the pillar (that wedging explodes to NaN).
  statics.push(staticBox((CANYON.pillarLeft + CANYON.pillarRight) / 2, (352 + CANYON.floorY) / 2, CANYON.pillarRight - CANYON.pillarLeft, CANYON.floorY - 352, 'pillar'));
  const pegs = anchors.map((anchor) => {
    // Pegs are pin points only: they never collide, so a wheel rolls straight
    // over the spot where a beam is pinned.
    const peg = Matter.Bodies.circle(anchor.x, anchor.y, 4, { isStatic: true, label: 'anchor-peg', collisionFilter: { mask: 0 } });
    statics.push(peg);
    return peg;
  });
  Matter.Composite.add(world, statics);
  return { engine, world, pegs };
}

/** Advance the simulation by one fixed step. */
export function stepPhysics(physics) {
  Matter.Engine.update(physics.engine, STEP * 1000);
}

/**
 * A beam body: STATIC while it stands. Pin constraints cannot hold a long
 * beam rigid in matter-js (their torque correction scales with the beam's
 * inverse inertia, so a 300 px beam sags ~4 degrees and sheds its load), so
 * intact beams are static and only become dynamic when they snap.
 */
export function makeBeamBody(x, y, length, angle) {
  // Created dynamic, THEN frozen with setStatic: a body born static never
  // records its real mass, so un-freezing it later leaves mass Infinity and
  // the solver divides by zero (NaN) on its first collision.
  const body = Matter.Bodies.rectangle(x, y, length, 10, {
    angle,
    label: 'beam',
    friction: 0.8,
    frictionStatic: 0.9,
    restitution: 0.05,
    density: 0.0012,
    chamfer: { radius: 3 },
  });
  Matter.Body.setStatic(body, true);
  return body;
}

/** A snapped beam stops being static and tumbles as debris. It is lifted a
 * few px first, so a beam resting against a cliff edge never starts dynamic
 * while wedged inside a static body. */
export function setBeamDynamic(physics, body) {
  Matter.Body.setPosition(body, { x: body.position.x, y: body.position.y - 3 });
  Matter.Body.setStatic(body, false);
}

/** A stiff rod constraint joining two bodies at local offsets. */
export function makeJoint(bodyA, pointA, bodyB, pointB, stiffness = 1) {
  return Matter.Constraint.create({ bodyA, pointA, bodyB, pointB, stiffness, damping: 0.05, length: 0 });
}

export function addToWorld(physics, thing) {
  Matter.Composite.add(physics.world, thing);
}

export function removeFromWorld(physics, thing) {
  Matter.Composite.remove(physics.world, thing);
}

/** Every body whose centre is within `radius` of `point`. */
export function bodiesNear(physics, point, radius) {
  return Matter.Query.point(Matter.Composite.allBodies(physics.world), point)
    .concat(
      Matter.Composite.allBodies(physics.world).filter(
        (body) => Math.hypot(body.position.x - point.x, body.position.y - point.y) < radius,
      ),
    );
}

/** Push every dynamic body away from `point`, hardest at the centre. */
export function explodeAt(physics, point, radius, impulse) {
  for (const body of Matter.Composite.allBodies(physics.world)) {
    if (body.isStatic) continue;
    const dx = body.position.x - point.x;
    const dy = body.position.y - point.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius) continue;
    const power = impulse * (1 - dist / radius) * body.mass;
    Matter.Body.applyForce(body, body.position, { x: (dx / dist) * power, y: (dy / dist) * power - power * 0.6 });
    Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.3);
  }
}

/** Shake the whole world: a small random jolt to every dynamic body. */
export function quakeWorld(physics, strength) {
  for (const body of Matter.Composite.allBodies(physics.world)) {
    if (body.isStatic) continue;
    Matter.Body.applyForce(body, body.position, {
      x: (Math.random() - 0.5) * strength * body.mass,
      y: -Math.random() * strength * 0.4 * body.mass,
    });
  }
}

/**
 * The load on a beam: a rover part counts only when its foot (a point just
 * below its bottom edge) is actually inside the beam's outline — a wheel
 * rolling on the deck above must not load the truss beam 30 px beneath it.
 */
export function loadOnBeam(physics, beamBody, roverBodies) {
  let load = 0;
  for (const part of roverBodies) {
    if (!part) continue;
    const radius = part.circleRadius || 13;
    // A point a few px below the part's bottom edge: it counts as loaded
    // while the wheel is resting on the beam, even through a small bounce.
    const foot = { x: part.position.x, y: part.position.y + radius + 4 };
    if (Matter.Query.point([beamBody], foot).length > 0) {
      load += part.label === 'cargo' ? 0.8 : 1.0;
    }
  }
  return load;
}
