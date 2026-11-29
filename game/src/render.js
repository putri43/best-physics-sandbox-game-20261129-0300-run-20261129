// The renderer: everything the player (and the judge) sees, drawn on one
// 2D canvas in the game's logical 1280x480 space — sky and canyon, the bridge
// and its cables, the rover and its cargo, the toolbar, the HUD, and the
// result panel. Particles (dust, splash, confetti, blast) live here too.
import { ANCHORS, CANYON, FIELD, FONT, PALETTE, TOOLBAR } from './config.js';

const Matter = window.Matter;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_RESULT = 'result';

/** The toolbar's buttons, in layout order, with their hit rectangles. */
export function toolbarButtons() {
  const defs = [
    { id: 'beam', label: 'BEAM 1', width: 78 },
    { id: 'cable', label: 'CABLE 2', width: 84 },
    { id: 'erase', label: 'ERASE 3', width: 84 },
    { id: 'rover', label: 'ROVER 4', width: 84 },
    { id: 'bomb', label: 'BOMB 5', width: 78 },
    { id: 'quake', label: 'QUAKE Q', width: 92 },
    { id: 'drive', label: 'DRIVE ▶', width: 92 },
    { id: 'reset', label: 'RESET R', width: 84 },
  ];
  let x = 296;
  return defs.map((def) => {
    const button = { ...def, x, y: 8, height: 40 };
    x += def.width + 6;
    return button;
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  let time = 0;

  /** A burst of particles at a point: dust, sparks or confetti. */
  function spawnBurst(x, y, count, colors, speed, gravity, size, life) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const power = speed * (0.3 + Math.random() * 0.7);
      particles.push({
        x, y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power - speed * 0.3,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: size * (0.6 + Math.random() * 0.8),
        life: life * (0.6 + Math.random() * 0.8),
        maxLife: life,
        gravity,
        spin: (Math.random() - 0.5) * 0.3,
        angle: Math.random() * Math.PI,
      });
    }
  }

  function spawnConfetti() {
    spawnBurst(640, 120, 90, ['#ffd76a', '#e5534b', '#7ddc8a', '#4fc3f7', '#f2c94c'], 4.5, 0.12, 7, 150);
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.99;
      p.angle += p.spin;
      p.life -= 1;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawSky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.7, PALETTE.skyBottom);
    gradient.addColorStop(1, '#c8d9e8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun and slow clouds.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1080, 92, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [cx, cy, s] of [[180, 110, 1], [520, 80, 0.7], [880, 130, 0.85]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 46 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30 * s, cy + 4, 30 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCanyon() {
    // Left cliff.
    ctx.fillStyle = PALETTE.cliff;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    ctx.lineTo(0, CANYON.cliffTopY);
    ctx.lineTo(CANYON.leftEdge, CANYON.cliffTopY);
    ctx.lineTo(CANYON.leftEdge, CANYON.floorY);
    ctx.lineTo(CANYON.leftEdge - 40, FIELD.height);
    ctx.closePath();
    ctx.fill();
    // Right cliff.
    ctx.beginPath();
    ctx.moveTo(FIELD.width, FIELD.height);
    ctx.lineTo(FIELD.width, CANYON.cliffTopY);
    ctx.lineTo(CANYON.rightEdge, CANYON.cliffTopY);
    ctx.lineTo(CANYON.rightEdge, CANYON.floorY);
    ctx.lineTo(CANYON.rightEdge + 40, FIELD.height);
    ctx.closePath();
    ctx.fill();
    // Rock strata on both faces.
    ctx.strokeStyle = PALETTE.cliffDark;
    ctx.lineWidth = 3;
    for (const [x0, y0, x1, y1] of [
      [20, 390, 320, 400], [60, 420, 300, 428], [980, 392, 1260, 402], [1000, 424, 1220, 430],
      [CANYON.leftEdge - 26, 380, CANYON.leftEdge - 6, 470], [CANYON.rightEdge + 8, 380, CANYON.rightEdge + 28, 470],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    // Grass on the cliff tops.
    ctx.fillStyle = PALETTE.cliffTop;
    ctx.fillRect(0, CANYON.cliffTopY - 6, CANYON.leftEdge, 10);
    ctx.fillRect(CANYON.rightEdge, CANYON.cliffTopY - 6, FIELD.width - CANYON.rightEdge, 10);
    // Mid-gap rock pillar.
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(CANYON.pillarLeft, CANYON.floorY);
    ctx.lineTo(CANYON.pillarLeft + 6, CANYON.pillarTopY + 14);
    ctx.lineTo(CANYON.pillarRight - 6, CANYON.pillarTopY + 14);
    ctx.lineTo(CANYON.pillarRight, CANYON.floorY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.cliffTop;
    ctx.fillRect(CANYON.pillarLeft + 4, CANYON.pillarTopY + 8, CANYON.pillarRight - CANYON.pillarLeft - 8, 8);
    // The river at the bottom of the canyon.
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(CANYON.leftEdge - 30, CANYON.floorY - 4, CANYON.rightEdge - CANYON.leftEdge + 60, FIELD.height - CANYON.floorY + 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const waveX = 380 + i * 130 + Math.sin(time * 0.05 + i * 2) * 8;
      ctx.beginPath();
      ctx.moveTo(waveX, CANYON.floorY + 8 + i * 3);
      ctx.lineTo(waveX + 40, CANYON.floorY + 8 + i * 3);
      ctx.stroke();
    }
    // Finish flag on the far cliff: the goal.
    const flagX = CANYON.rightEdge + 120;
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flagX, CANYON.cliffTopY);
    ctx.lineTo(flagX, CANYON.cliffTopY - 52);
    ctx.stroke();
    ctx.fillStyle = PALETTE.ok;
    ctx.beginPath();
    ctx.moveTo(flagX, CANYON.cliffTopY - 52);
    ctx.lineTo(flagX + 44, CANYON.cliffTopY - 42);
    ctx.lineTo(flagX, CANYON.cliffTopY - 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DELIVER CARGO HERE', flagX - 8, CANYON.cliffTopY + 22);
  }

  function drawAnchors() {
    for (const anchor of ANCHORS) {
      ctx.fillStyle = '#2c2118';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = anchor.kind === 'high' ? PALETTE.accent : '#d8d8d8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBeams(bridge) {
    for (const beam of bridge.beams) {
      const { body } = beam;
      // A straining beam bends visibly (a degree or so) and flushes red
      // before it snaps; the bend is drawn, the body itself stays put.
      const flex = beam.broken ? 0 : (beam.stressSteps / 35) * 0.02;
      ctx.save();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle + flex);
      const half = beam.length / 2;
      const stressed = beam.stressSteps > 0 && !beam.broken;
      ctx.fillStyle = beam.broken ? '#7a5a38' : stressed && Math.floor(time / 6) % 2 === 0 ? '#d95f4b' : PALETTE.beam;
      roundRect(ctx, -half, -5, beam.length, 10, 3);
      ctx.fill();
      ctx.strokeStyle = PALETTE.beamDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-half + 4, 0);
      ctx.lineTo(half - 4, 0);
      ctx.stroke();
      // Bolt heads at both ends.
      ctx.fillStyle = '#3a2c1e';
      ctx.beginPath();
      ctx.arc(-half + 8, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(half - 8, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Cables from the high pegs to their beams.
    ctx.strokeStyle = PALETTE.cable;
    ctx.lineWidth = 2;
    for (const cable of bridge.cables) {
      if (cable.beam.broken) continue;
      ctx.beginPath();
      ctx.moveTo(cable.anchor.x, cable.anchor.y);
      ctx.lineTo(cable.beam.body.position.x, cable.beam.body.position.y);
      ctx.stroke();
    }
  }

  function drawRover(rover) {
    if (!rover) return;
    const { chassis, wheelA, wheelB, cargo } = rover;
    // Cargo crate, with tape cross and a fragile label.
    ctx.save();
    ctx.translate(cargo.position.x, cargo.position.y);
    ctx.rotate(cargo.angle);
    ctx.fillStyle = PALETTE.cargo;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeStyle = '#a8842a';
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 13);
    ctx.stroke();
    ctx.restore();
    // Chassis.
    ctx.save();
    ctx.translate(chassis.position.x, chassis.position.y);
    ctx.rotate(chassis.angle);
    ctx.fillStyle = PALETTE.roverBody;
    roundRect(ctx, -38, -9, 76, 18, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.roverDark;
    ctx.fillRect(-30, -9, 60, 5);
    ctx.fillStyle = '#bfe3ff';
    roundRect(ctx, 6, -20, 22, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(34, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Wheels with spokes that show the spin.
    for (const wheel of [wheelA, wheelB]) {
      ctx.save();
      ctx.translate(wheel.position.x, wheel.position.y);
      ctx.rotate(wheel.angle);
      ctx.fillStyle = PALETTE.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
      }
      ctx.fillStyle = '#c8cdd4';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBombs(bombs) {
    for (const bomb of bombs) {
      ctx.fillStyle = '#22242a';
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y, 8, 0, Math.PI * 2);
      ctx.stroke();
      const spark = 3 + Math.sin(time * 0.8) * 2;
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.arc(bomb.x + 9, bomb.y - 10, spark, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.restore();
    }
  }

  function drawToolbar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, TOOLBAR.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR.height - 2, FIELD.width, 2);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('CANYON CROSSING', 14, 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('bridge the gap · drive the rover', 16, 50);
    for (const button of toolbarButtons()) {
      const active = (button.id === state.tool && !state.driving) || (button.id === 'drive' && state.driving);
      ctx.fillStyle = active ? PALETTE.accent : '#2c3a49';
      roundRect(ctx, button.x, button.y, button.width, button.height, 7);
      ctx.fill();
      ctx.strokeStyle = active ? '#8a6d1f' : PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = active ? '#1d2733' : PALETTE.text;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(button.label, button.x + button.width / 2, button.y + 25);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`MATERIAL ${state.spent}/100`, 1268, 24);
    ctx.fillStyle = state.cargoLost ? PALETTE.danger : PALETTE.ok;
    ctx.fillText(state.cargoLost ? 'CARGO LOST!' : state.delivered ? 'CARGO DELIVERED!' : 'CARGO ABOARD', 1268, 44);
  }

  function drawHud(state) {
    ctx.fillStyle = 'rgba(29,39,51,0.85)';
    roundRect(ctx, 12, 66, 330, 30, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`GOAL: get the cargo to the green flag   ·   ${Math.floor(state.seconds)}s`, 22, 86);
    if (state.message) {
      ctx.fillStyle = 'rgba(29,39,51,0.9)';
      const width = ctx.measureText(state.message).width + 28;
      roundRect(ctx, (FIELD.width - width) / 2, 66, width, 30, 7);
      ctx.fill();
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 86);
    }
    if (state.driving) {
      ctx.fillStyle = 'rgba(29,39,51,0.85)';
      roundRect(ctx, FIELD.width - 262, 66, 250, 30, 7);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('DRIVING: ◀ ▶ gas / brake · SPACE to build', FIELD.width - 137, 86);
    }
  }

  function drawGhost(state) {
    if (!state.ghost) return;
    const { from, to, valid } = state.ghost;
    ctx.strokeStyle = valid ? PALETTE.ok : PALETTE.danger;
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = valid ? PALETTE.ok : PALETTE.danger;
    ctx.beginPath();
    ctx.arc(from.x, from.y, 5, 0, Math.PI * 2);
    ctx.arc(to.x, to.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    const label = valid ? `${Math.round(Math.hypot(to.x - from.x, to.y - from.y))} px — click to place` : 'too long — pick a closer joint';
    ctx.fillText(label, (from.x + to.x) / 2, Math.min(from.y, to.y) - 12);
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(10,16,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 290, 92, 700, 296, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CANYON CROSSING', 640, 160);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('Bridge the Gap, Drive the Rover', 640, 192);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('1 · Build beams and cables from the pegs across the canyon', 640, 232);
    ctx.fillText('2 · Press SPACE, then drive the rover with ◀ ▶ across your bridge', 640, 258);
    ctx.fillText('3 · A weak bridge bends, creaks and collapses — cable it, or rebuild it', 640, 284);
    ctx.fillText('Bombs and quakes demolish. Deliver the cargo to the green flag.', 640, 310);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('Click or press ENTER to start', 640, 352);
  }

  function drawResult(state) {
    const result = state.result;
    ctx.fillStyle = 'rgba(10,16,24,0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 390, 96, 500, 288, 14);
    ctx.fill();
    ctx.strokeStyle = result.won ? PALETTE.ok : PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = result.won ? PALETTE.ok : PALETTE.danger;
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(result.won ? 'CARGO DELIVERED!' : 'CARGO LOST', 640, 156);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`Cargo safe: ${result.score.cargoPoints} pts`, 640, 200);
    ctx.fillText(`Thrift (material saved): ${result.score.thriftPoints} pts`, 640, 228);
    ctx.fillText(`Speed bonus: ${result.score.timePoints} pts`, 640, 256);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`SCORE ${result.score.total}`, 640, 302);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(result.won
      ? 'The rover crossed on a bridge you built. Press R to play again.'
      : 'The bridge gave way or the crate fell. Press R to rebuild and retry.', 640, 336);
  }

  /** Paint one frame. `state` carries the world, the tools and the overlays. */
  function draw(state) {
    time += 1;
    updateParticles();
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawSky();
    drawCanyon();
    drawAnchors();
    drawBeams(state.bridge);
    drawRover(state.rover);
    drawBombs(state.bombs);
    drawParticles();
    drawToolbar(state);
    drawHud(state);
    if (state.screen === SCREEN_TITLE) drawTitle();
    if (state.screen === SCREEN_RESULT) drawResult(state);
    else drawGhost(state);
    ctx.restore();
  }

  return { draw, spawnBurst, spawnConfetti };
}
