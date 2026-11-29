// The rover: a chassis on two driven wheels, carrying a loose cargo crate.
// Gas spins the wheels forward, brake/reverse spins them back; the crate is
// not attached, so a hard landing or a collapsing bridge can throw it off.
import { CANYON, ROVER } from './config.js';
import { addToWorld, makeJoint, removeFromWorld } from './physics.js';

const Matter = window.Matter;

/** Build a fresh rover at (`x`, `y`), crate on its bed. */
export function createRover(physics, x = ROVER.startX, y = ROVER.startY) {
  const startX = x;
  const startY = y;
  const chassis = Matter.Bodies.rectangle(startX, startY, ROVER.chassisWidth, ROVER.chassisHeight, {
    label: 'chassis',
    friction: 0.6,
    restitution: 0.05,
    density: 0.002,
    chamfer: { radius: 6 },
  });
  const wheelA = Matter.Bodies.circle(startX - ROVER.wheelOffsetX, startY + 16, ROVER.wheelRadius, {
    label: 'wheel',
    friction: 1.0,
    frictionStatic: 1.0,
    restitution: 0.1,
    density: 0.002,
  });
  const wheelB = Matter.Bodies.circle(startX + ROVER.wheelOffsetX, startY + 16, ROVER.wheelRadius, {
    label: 'wheel',
    friction: 1.0,
    frictionStatic: 1.0,
    restitution: 0.1,
    density: 0.002,
  });
  const cargo = Matter.Bodies.rectangle(startX, startY - ROVER.cargoSize / 2 - ROVER.chassisHeight / 2, ROVER.cargoSize, ROVER.cargoSize, {
    label: 'cargo',
    friction: 1.0,
    restitution: 0.1,
    density: 0.001,
    chamfer: { radius: 3 },
  });
  const axleA = makeJoint(chassis, { x: -ROVER.wheelOffsetX, y: 16 }, wheelA, { x: 0, y: 0 });
  const axleB = makeJoint(chassis, { x: ROVER.wheelOffsetX, y: 16 }, wheelB, { x: 0, y: 0 });
  // A soft strap holds the crate on the bed while driving; a hard jolt
  // (a collapsing bridge) stretches it until it snaps and the crate is free.
  const strap = makeJoint(chassis, { x: 0, y: -9 }, cargo, { x: 0, y: 13 }, 0.08);
  Matter.Composite.add(physics.world, [chassis, wheelA, wheelB, cargo, axleA, axleB, strap]);
  return { physics, chassis, wheelA, wheelB, cargo, axleA, axleB, strap, gas: 0, delivered: false, cargoLost: false };
}

/** Remove the rover from the world (reset / rebuild). */
export function removeRover(rover) {
  if (!rover) return;
  Matter.Composite.remove(rover.physics.world, [rover.chassis, rover.wheelA, rover.wheelB, rover.cargo, rover.axleA, rover.axleB, rover.strap]);
}

/** Snap the cargo strap when a jolt stretches it past its breaking point. */
export function updateCargoStrap(rover) {
  if (!rover || !rover.strap) return;
  const stretch = Math.hypot(rover.cargo.position.x - rover.chassis.position.x, rover.cargo.position.y - rover.chassis.position.y);
  if (stretch > 45) {
    Matter.Composite.remove(rover.physics.world, rover.strap);
    rover.strap = null;
  }
}

/**
 * Drive: `gas` is -1 (reverse), 0, or 1 (forward). Wheels spin up to a capped
 * speed and push the chassis along; the crate rides along for free. A gentle
 * stabilizer keeps the chassis from wheelie-flipping under hard acceleration.
 */
export function driveRover(rover, gas) {
  rover.gas = gas;
  const { chassis } = rover;
  Matter.Body.setAngularVelocity(chassis, chassis.angularVelocity * 0.7 - chassis.angle * 0.08);
  if (gas === 0) return;
  for (const wheel of [rover.wheelA, rover.wheelB]) {
    const target = gas * ROVER.maxWheelSpeed;
    const next = wheel.angularVelocity + (target - wheel.angularVelocity) * 0.25;
    Matter.Body.setAngularVelocity(wheel, next);
    Matter.Body.applyForce(wheel, wheel.position, { x: gas * 0.0002 * wheel.mass, y: 0 });
  }
}

/** The bodies the bridge stress check weighs: wheels plus cargo. */
export function roverLoadBodies(rover) {
  if (!rover) return [];
  return [rover.wheelA, rover.wheelB, rover.cargo];
}

/** Where the rover is, for the HUD and the win check. */
export function roverStatus(rover) {
  if (!rover) return { x: 0, y: 0, onFarCliff: false, cargoAboard: false, cargoLost: false };
  const { chassis, cargo } = rover;
  const onFarCliff = chassis.position.x > CANYON.rightEdge + 30 && chassis.position.y < CANYON.cliffTopY + 10;
  const cargoAboard = Math.abs(cargo.position.x - chassis.position.x) < 70
    && Math.abs(cargo.position.y - chassis.position.y) < 60;
  const cargoLost = cargo.position.y > CANYON.floorY - 8 || cargo.position.x < 0;
  return { x: chassis.position.x, y: chassis.position.y, onFarCliff, cargoAboard, cargoLost };
}

/**
 * Score for a delivered run: cargo safe is worth 500, each unspent material
 * point 4, and every second under the 90-second par is worth 5.
 */
export function deliveryScore(spent, seconds, cargoAboard) {
  const cargoPoints = cargoAboard ? 500 : 0;
  const thriftPoints = Math.max(0, 100 - spent) * 4;
  const timePoints = Math.max(0, Math.round(90 - seconds)) * 5;
  return { cargoPoints, thriftPoints, timePoints, total: cargoPoints + thriftPoints + timePoints };
}
