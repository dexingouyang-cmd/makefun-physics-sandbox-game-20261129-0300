// Keyboard and pointer input. The toolbar lives on the canvas, so a click is first tested
// against its buttons (tool, preset, gravity, wind, pause, clear); anything else reaches the
// yard as a pointer action in logical 1280x720 coordinates. One-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost.

import { FIELD, PRESETS, TOOLS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLEAR = 4;
export const ACTION_RESET = 8;

export const TOOL_BUTTONS = TOOLS.map((t, i) => ({ id: t.id, x: 176 + i * 82, y: 8, w: 76, h: 44 }));
/** Scene presets live in the strip along the bottom of the screen, above the hint text. */
export const PRESET_BUTTONS = PRESETS.map((p, i) => ({ id: p.id, x: 8 + i * 66, y: 684, w: 60, h: 26 }));

function hit(buttons, x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function createInput(canvas) {
  let actions = 0;
  let pointer = { x: 0, y: 0, down: false, inToolbar: false, pressed: false, pressX: 0, pressY: 0 };
  let scale = 1; let ox = 0; let oy = 0;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    ox = (rect.width - FIELD.width * scale) / 2;
    oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  const listeners = {
    onTool: () => {}, onPreset: () => {}, onGravity: () => {}, onWind: () => {},
    onPause: () => {}, onClear: () => {}, onMute: () => {},
  };

  function toolbarTap(x, y) {
    const tool = hit(TOOL_BUTTONS, x, y);
    if (tool) { listeners.onTool(tool); return true; }
    // Right-hand cluster: gravity, wind, sound, pause, clear — laid out by the renderer.
    if (y >= 8 && y <= 52) {
      if (x >= 1000 && x < 1062) { listeners.onGravity(); return true; }
      if (x >= 1066 && x < 1128) { listeners.onWind(); return true; }
      if (x >= 1132 && x < 1170) { listeners.onMute(); return true; }
      if (x >= 1174 && x < 1212) { listeners.onPause(); return true; }
      if (x >= 1216 && x < 1268) { listeners.onClear(); return true; }
    }
    return false;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    pointer.x = p.x; pointer.y = p.y; pointer.down = true;
    if (p.y < FIELD.toolbarH && toolbarTap(p.x, p.y)) { pointer.down = false; return; }
    if (p.y < FIELD.toolbarH) { pointer.down = false; return; }
    const preset = hit(PRESET_BUTTONS, p.x, p.y);
    if (preset) { listeners.onPreset(preset); pointer.down = false; return; }
    // A one-shot press (ball, bomb, …) is latched: a quick click that lands and
    // lifts between two frames must still reach the world on the next step.
    pointer.pressed = true; pointer.pressX = p.x; pointer.pressY = p.y;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    pointer.x = p.x; pointer.y = p.y;
  });
  const up = () => { pointer.down = false; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  window.addEventListener('keydown', (event) => {
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) { listeners.onTool(tool.id); return; }
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESET;
    } else if (event.code === 'KeyG') listeners.onGravity();
    else if (event.code === 'KeyW') listeners.onWind();
    else if (event.code === 'KeyM') listeners.onMute();
  });
  window.addEventListener('blur', () => { pointer.down = false; pointer.pressed = false; });

  return {
    pointer,
    on(listenersIn) { Object.assign(listeners, listenersIn); },
    takeActions() { const taken = actions; actions = 0; return taken; },
    /** The latched press position, once — null when there is no unhandled press. */
    takePress() {
      if (!pointer.pressed) return null;
      pointer.pressed = false;
      return { x: pointer.pressX, y: pointer.pressY };
    },
  };
}
