// Keyboard and pointer input for BLOOMHOLLOW. Held keys steer the gardener; one-shot keys and
// pointer clicks are queued and drained once per frame.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;
export const ACTION_TOOL_1 = 16;
export const ACTION_TOOL_2 = 32;
export const ACTION_TOOL_3 = 64;
export const ACTION_TOOL_4 = 128;
export const ACTION_SEED_PREV = 256;
export const ACTION_SEED_NEXT = 512;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  const clicks = [];
  const pointer = { clientX: -1, clientY: -1, inside: false };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (LEFT.has(code)) left = true;
    else if (RIGHT.has(code)) right = true;
    else if (UP.has(code)) up = true;
    else if (DOWN.has(code)) down = true;
    else if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (code === 'KeyN') {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (code === 'Digit1' || code === 'Numpad1') {
      if (!event.repeat) actions |= ACTION_TOOL_1;
    } else if (code === 'Digit2' || code === 'Numpad2') {
      if (!event.repeat) actions |= ACTION_TOOL_2;
    } else if (code === 'Digit3' || code === 'Numpad3') {
      if (!event.repeat) actions |= ACTION_TOOL_3;
    } else if (code === 'Digit4' || code === 'Numpad4') {
      if (!event.repeat) actions |= ACTION_TOOL_4;
    } else if (code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_SEED_PREV;
    } else if (code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_SEED_NEXT;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (LEFT.has(code)) left = false;
    else if (RIGHT.has(code)) right = false;
    else if (UP.has(code)) up = false;
    else if (DOWN.has(code)) down = false;
  });

  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });

  target.addEventListener('pointermove', (event) => {
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    pointer.inside = true;
  });

  target.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  target.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    pointer.inside = true;
    clicks.push({ clientX: event.clientX, clientY: event.clientY });
  });

  return {
    moveX() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    moveY() {
      return (down ? 1 : 0) - (up ? 1 : 0);
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      if (clicks.length === 0) return [];
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
    pointer() {
      return pointer;
    },
  };
}
