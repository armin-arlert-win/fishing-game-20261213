// Keyboard and pointer input. Held keys and buttons give the reel and the
// cast charge; one-shot presses (start, pause, spot keys, shop, buy) are
// queued as named events and taken once by the loop, so a press between two
// frames is never lost and never counted twice.

import { FIELD } from './config.js';

export const EVENT_CONFIRM = 'confirm';
export const EVENT_PAUSE = 'pause';
export const EVENT_ROD = 'rod';
export const EVENT_BAIT = 'bait';
export const EVENT_NEXT_DAY = 'nextday';
export const EVENT_SHOP = 'shop';
export const EVENT_MUTE = 'mute';

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let reel = false;
  let mouseDown = false;
  let keyDown = false;
  let events = [];
  let aimX = FIELD.width / 2;
  let aimY = FIELD.height / 2;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    aimX = (event.clientX - rect.left - offsetX) / scale;
    aimY = (event.clientY - rect.top - offsetY) / scale;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        keyDown = true;
        events.push(EVENT_CONFIRM);
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) events.push(EVENT_PAUSE);
    } else if (event.code === 'Digit1') events.push('spot-0');
    else if (event.code === 'Digit2') events.push('spot-1');
    else if (event.code === 'Digit3') events.push('spot-2');
    else if (event.code === 'KeyR') events.push(EVENT_ROD);
    else if (event.code === 'KeyB') events.push(EVENT_BAIT);
    else if (event.code === 'KeyN') events.push(EVENT_NEXT_DAY);
    else if (event.code === 'KeyS') events.push(EVENT_SHOP);
    else if (event.code === 'KeyM') events.push(EVENT_MUTE);
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (CONFIRM.has(event.code)) keyDown = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    keyDown = false;
    mouseDown = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    toLogical(event);
    mouseDown = true;
    events.push('pointer');
  });
  canvas.addEventListener('pointermove', toLogical);
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  return {
    /** True while the player holds Space or the mouse button: reel, or charge a cast. */
    reelHeld() {
      return mouseDown || keyDown;
    },
    /** The pointer's position in logical playfield coordinates. */
    aim() {
      return { x: aimX, y: aimY };
    },
    /** The one-shot presses since the last call, in order. */
    takeEvents() {
      const taken = events;
      events = [];
      return taken;
    },
  };
}
