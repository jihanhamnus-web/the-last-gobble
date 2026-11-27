// Keyboard and pointer input collector.
// Separates continuous held directions from edge-triggered one-shot action flags.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_RESTART = 8;

const KEY_MAP = new Map([
  ['ArrowLeft', 'left'],
  ['KeyA', 'left'],
  ['ArrowRight', 'right'],
  ['KeyD', 'right'],
  ['ArrowUp', 'jump'],
  ['KeyW', 'jump'],
  ['Space', 'jump'],
  ['ArrowDown', 'down'],
  ['KeyS', 'down'],
  ['Enter', 'confirm'],
  ['KeyP', 'pause'],
  ['Escape', 'pause'],
  ['ShiftLeft', 'dash'],
  ['ShiftRight', 'dash'],
  ['KeyX', 'dash'],
  ['KeyR', 'restart'],
]);

export function createInput(surface) {
  const held = { left: false, right: false, jump: false, down: false };
  let queued = 0;

  function onKeyDown(ev) {
    const role = KEY_MAP.get(ev.code);
    if (!role) return;
    ev.preventDefault();
    if (role === 'left' || role === 'right' || role === 'down') {
      held[role] = true;
      return;
    }
    if (role === 'jump') {
      held.jump = true;
      if (!ev.repeat) queued |= ACTION_CONFIRM;
      return;
    }
    if (ev.repeat) return;
    if (role === 'confirm') queued |= ACTION_CONFIRM;
    else if (role === 'pause') queued |= ACTION_PAUSE;
    else if (role === 'dash') queued |= ACTION_DASH;
    else if (role === 'restart') queued |= ACTION_RESTART;
  }

  function onKeyUp(ev) {
    const role = KEY_MAP.get(ev.code);
    if (role === 'left' || role === 'right' || role === 'jump' || role === 'down') {
      held[role] = false;
    }
  }

  function clearHeld() {
    held.left = false;
    held.right = false;
    held.jump = false;
    held.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearHeld);

  surface.addEventListener('pointerdown', (ev) => {
    queued |= ev.button === 2 ? ACTION_DASH : ACTION_CONFIRM;
  });
  surface.addEventListener('contextmenu', (ev) => ev.preventDefault());

  return {
    move() {
      return Number(held.right) - Number(held.left);
    },
    jumpHeld() {
      return held.jump;
    },
    downHeld() {
      return held.down;
    },
    takeActions() {
      const snapshot = queued;
      queued = 0;
      return snapshot;
    },
  };
}
