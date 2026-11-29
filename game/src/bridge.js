// The bridge: nodes, beams, cables and the stress that breaks them.
//
// A lesson from the physics engine, learned the hard way: matter-js pin
// constraints cannot hold a long beam rigid — their torque correction scales
// with the beam's inverse inertia, so a 300 px beam sags ~4 degrees and
// sheds its load. So intact beams are STATIC bodies (a real bridge deck does
// not sag), and the drama comes from the stress model instead: an overloaded
// beam creaks, flexes visibly, and snaps — becoming dynamic debris — and any
// beam that loses its support to an anchor falls with it.
import { ANCHORS, BEAM, CABLE } from './config.js';
import { addToWorld, loadOnBeam, makeBeamBody, removeFromWorld, setBeamDynamic } from './physics.js';

/** Snap a point to the 20 px build grid. */
export function snapToGrid(point) {
  return { x: Math.round(point.x / 20) * 20, y: Math.round(point.y / 20) * 20 };
}

/** The nearest fixed anchor within 26 px, else null. */
export function nearestAnchor(point) {
  let best = null;
  let bestDist = 26;
  for (const anchor of ANCHORS) {
    const dist = Math.hypot(anchor.x - point.x, anchor.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = anchor;
    }
  }
  return best;
}

/** The build snap: a nearby fixed anchor wins, else the grid. */
export function snapPoint(point) {
  return nearestAnchor(point) ?? snapToGrid(point);
}

function nodeKey(point) {
  return `${Math.round(point.x)},${Math.round(point.y)}`;
}

/** A fresh, empty bridge: nodes (anchor points + beam joints), beams, cables. */
export function createBridge(physics) {
  const nodes = new Map();
  for (const anchor of ANCHORS) nodes.set(nodeKey(anchor), { x: anchor.x, y: anchor.y, anchor: true });
  return { physics, nodes, beams: [], cables: [], spent: 0, brokenCount: 0 };
}

/** The node at `point`, creating a free joint node when none is there yet. */
function nodeAt(bridge, point) {
  const key = nodeKey(point);
  let node = bridge.nodes.get(key);
  if (!node) {
    node = { x: point.x, y: point.y, anchor: false };
    bridge.nodes.set(key, node);
  }
  return node;
}

/** True when `node` is joined to at least one intact beam already standing. */
function sharesBeam(bridge, node) {
  return bridge.beams.some(
    (other) => !other.broken
      && ((other.nodeA.x === node.x && other.nodeA.y === node.y) || (other.nodeB.x === node.x && other.nodeB.y === node.y)),
  );
}

/**
 * Build a beam between two points. Returns the beam, or null with `reason`
 * when the span is too long, too short, unsupported, or the budget is spent.
 * `free` skips the budget (used by the deterministic screenshot autopilot).
 * A beam must touch a peg or an existing beam: nothing floats in mid-air.
 */
export function buildBeam(bridge, from, to, free = false) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length > BEAM.maxLength) return { beam: null, reason: 'span too long' };
  if (length < BEAM.minLength) return { beam: null, reason: 'span too short' };
  if (!free && bridge.spent + BEAM.cost > 100) return { beam: null, reason: 'out of material' };
  const nodeA = nodeAt(bridge, from);
  const nodeB = nodeAt(bridge, to);
  const supported = nodeA.anchor || nodeB.anchor || sharesBeam(bridge, nodeA) || sharesBeam(bridge, nodeB);
  if (!supported) return { beam: null, reason: 'needs a peg or another beam to hold it' };
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const body = makeBeamBody(midX, midY, length, angle);
  addToWorld(bridge.physics, body);
  const beam = {
    body,
    nodeA,
    nodeB,
    length,
    angle,
    cables: 0,
    stressSteps: 0,
    broken: false,
    dusted: false,
  };
  bridge.beams.push(beam);
  if (!free) bridge.spent += BEAM.cost;
  return { beam, reason: null };
}

/** A beam's load capacity: base, less for long spans, more per cable. */
export function beamCapacity(beam) {
  return BEAM.baseCapacity - (beam.length / BEAM.maxLength) * 0.5 + beam.cables * BEAM.cableBonus;
}

/**
 * Hang a cable from a high anchor point to the middle of the nearest beam.
 * Cables are drawn lines that add load capacity; they carry no constraint of
 * their own. Returns the cable, or null when no beam is near the drop point.
 */
export function buildCable(bridge, anchorPoint, dropPoint, free = false) {
  const anchor = nearestAnchor(anchorPoint);
  if (!anchor || anchor.kind !== 'high') return { cable: null, reason: 'cables hang from the high pegs' };
  let best = null;
  let bestDist = 60;
  for (const beam of bridge.beams) {
    if (beam.broken) continue;
    const dist = Math.hypot(beam.body.position.x - dropPoint.x, beam.body.position.y - dropPoint.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = beam;
    }
  }
  if (!best) return { cable: null, reason: 'no beam under the drop point' };
  const length = Math.hypot(best.body.position.x - anchor.x, best.body.position.y - anchor.y);
  if (length > CABLE.maxLength) return { cable: null, reason: 'cable too long' };
  if (!free && bridge.spent + CABLE.cost > 100) return { cable: null, reason: 'out of material' };
  best.cables += 1;
  const cable = { beam: best, anchor };
  bridge.cables.push(cable);
  if (!free) bridge.spent += CABLE.cost;
  return { cable, reason: null };
}

/** Remove a beam from the world entirely (the bulldozer). */
export function removeBeam(bridge, beam) {
  removeFromWorld(bridge.physics, beam.body);
  bridge.beams = bridge.beams.filter((b) => b !== beam);
  bridge.cables = bridge.cables.filter((c) => c.beam !== beam);
  dropUnsupportedBeams(bridge);
}

/** Bulldoze: remove every beam whose body is within 40 px of `point`. */
export function eraseAt(bridge, point) {
  let removed = 0;
  for (const beam of [...bridge.beams]) {
    if (beam.broken) continue;
    if (Math.hypot(beam.body.position.x - point.x, beam.body.position.y - point.y) < 40) {
      removeBeam(bridge, beam);
      removed += 1;
    }
  }
  return removed;
}

/**
 * Snap a beam: it stops being static and tumbles as debris. `silent` skips
 * the broken counter (used by the bulldozer, which is a refund, not a
 * failure) — the bulldozer removes beams outright, so this is only called
 * for breaks.
 */
export function collapseBeam(bridge, beam, silent = false) {
  if (beam.broken) return;
  beam.broken = true;
  setBeamDynamic(bridge.physics, beam.body);
  if (!silent) bridge.brokenCount += 1;
}

/**
 * Support check: walk the node graph from the anchor pegs; any intact beam
 * no longer connected to a peg loses its support and falls as debris.
 */
export function dropUnsupportedBeams(bridge) {
  const supportedNodes = new Set();
  for (const node of bridge.nodes.values()) {
    if (node.anchor) supportedNodes.add(nodeKey(node));
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const beam of bridge.beams) {
      if (beam.broken) continue;
      const a = nodeKey(beam.nodeA);
      const b = nodeKey(beam.nodeB);
      if (supportedNodes.has(a) && !supportedNodes.has(b)) {
        supportedNodes.add(b);
        changed = true;
      } else if (supportedNodes.has(b) && !supportedNodes.has(a)) {
        supportedNodes.add(a);
        changed = true;
      }
    }
  }
  for (const beam of bridge.beams) {
    if (beam.broken) continue;
    if (!supportedNodes.has(nodeKey(beam.nodeA)) && !supportedNodes.has(nodeKey(beam.nodeB))) {
      collapseBeam(bridge, beam);
    }
  }
}

/** Per-step stress check: overloaded beams count up, then snap. */
export function updateBridgeStress(bridge, roverBodies) {
  for (const beam of bridge.beams) {
    if (beam.broken) continue;
    const load = loadOnBeam(bridge.physics, beam.body, roverBodies);
    if (load > beamCapacity(beam)) {
      beam.stressSteps += 1;
      if (beam.stressSteps >= BEAM.breakDelaySteps) collapseBeam(bridge, beam);
    } else if (beam.stressSteps > 0) {
      beam.stressSteps = Math.max(0, beam.stressSteps - 2);
    }
  }
  dropUnsupportedBeams(bridge);
}

/** A quake strains every standing beam toward its breaking point. */
export function shakeBridge(bridge, amount) {
  for (const beam of bridge.beams) {
    if (beam.broken) continue;
    beam.stressSteps += amount;
    if (beam.stressSteps >= BEAM.breakDelaySteps) collapseBeam(bridge, beam);
  }
  dropUnsupportedBeams(bridge);
}

/** Remove every beam inside a blast radius. Returns how many broke. */
export function blastBeams(bridge, point, radius) {
  let count = 0;
  for (const beam of [...bridge.beams]) {
    if (beam.broken) continue;
    if (Math.hypot(beam.body.position.x - point.x, beam.body.position.y - point.y) < radius) {
      collapseBeam(bridge, beam);
      count += 1;
    }
  }
  dropUnsupportedBeams(bridge);
  return count;
}

export function bridgeCounts(bridge) {
  return {
    beams: bridge.beams.filter((b) => !b.broken).length,
    cables: bridge.cables.length,
    spent: bridge.spent,
    broken: bridge.brokenCount,
  };
}
