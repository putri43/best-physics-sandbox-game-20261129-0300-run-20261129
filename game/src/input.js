// Input: mouse and keyboard, turned into a small event queue the main loop
// drains every frame. Toolbar clicks, build drags and driving keys all come
// through here; the game logic itself lives in main.js.
import { TOOLBAR } from './config.js';
import { toolbarButtons } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_TOGGLE_DRIVE = 2;
export const ACTION_QUAKE = 4;
export const ACTION_RESET = 8;

const TOOL_KEYS = { 1: 'beam', 2: 'cable', 3: 'erase', 4: 'rover', 5: 'bomb' };

/** Mouse position in the canvas's logical coordinates. */
function logicalPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
}

/**
 * Attach listeners to `canvas`. The returned input keeps the live mouse and
 * key state plus a queue of discrete events; call takeEvents() once a frame.
 */
export function createInput(canvas) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    keys: new Set(),
    tool: 'beam',
    driving: false,
    dragStart: null,
    events: [],
  };

  function push(event) {
    input.events.push(event);
  }

  function buttonAt(point) {
    for (const button of toolbarButtons()) {
      if (point.x >= button.x && point.x <= button.x + button.width && point.y >= button.y && point.y <= button.y + button.height) {
        return button;
      }
    }
    return null;
  }

  canvas.addEventListener('mousedown', (event) => {
    const point = logicalPoint(canvas, event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.mouse.down = true;
    if (point.y < TOOLBAR.height) {
      const button = buttonAt(point);
      if (button) push({ type: 'toolbar', id: button.id });
      return;
    }
    if (input.driving) {
      push({ type: 'click', point, tool: input.tool });
      return;
    }
    if (input.tool === 'beam' || input.tool === 'cable') {
      input.dragStart = point;
      push({ type: 'drag-start', point });
    } else {
      push({ type: 'click', point, tool: input.tool });
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = logicalPoint(canvas, event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
  });

  canvas.addEventListener('mouseup', (event) => {
    const point = logicalPoint(canvas, event);
    input.mouse.down = false;
    if (input.dragStart && point.y >= TOOLBAR.height) {
      push({ type: 'drag-end', from: input.dragStart, to: point });
    }
    input.dragStart = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    const tool = TOOL_KEYS[event.key];
    if (tool) {
      // Switch the tool synchronously: a click in the same instant must
      // already use the new tool, not the one from the last frame.
      input.tool = tool;
      push({ type: 'tool', tool });
    }
    else if (event.key === ' ') push({ type: 'drive-toggle' });
    else if (event.key.toLowerCase() === 'q') push({ type: 'quake' });
    else if (event.key.toLowerCase() === 'r') push({ type: 'reset' });
    else if (event.key === 'Enter') push({ type: 'confirm' });
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(event.key.toLowerCase())) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  /** Gas from the held keys: +1 forward, -1 reverse, 0 coasting. */
  input.gas = function gas() {
    const keys = input.keys;
    const forward = keys.has('arrowright') || keys.has('d') || keys.has('w');
    const back = keys.has('arrowleft') || keys.has('a') || keys.has('s');
    if (forward && !back) return 1;
    if (back && !forward) return -1;
    return 0;
  };

  /** Drain this frame's discrete events. */
  input.takeEvents = function takeEvents() {
    const events = input.events;
    input.events = [];
    return events;
  };

  return input;
}
