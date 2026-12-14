// Keyboard and mouse, translated into game intentions: press/release (cast, hook, reel),
// aim, and named key actions. Button clicks are offered to the UI first.
import { FIELD } from './config.js';
import { ROD_HAND } from './world.js';

export function createInput(canvas, handlers) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    if (p.x > ROD_HAND.x + 30) {
      const angle = (Math.atan2(ROD_HAND.y - p.y, p.x - ROD_HAND.x) * 180) / Math.PI;
      handlers.aim(angle);
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = toLogical(event);
    if (handlers.click(p.x, p.y)) return;
    handlers.press();
  });
  window.addEventListener('pointerup', () => handlers.release());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const keyActions = {
    ArrowUp: 'depthUp', KeyW: 'depthUp',
    ArrowDown: 'depthDown', KeyS: 'depthDown',
    ArrowLeft: 'aimDown', ArrowRight: 'aimUp',
    Digit1: 'spot0', Digit2: 'spot1', Digit3: 'spot2',
    KeyQ: 'baitCycle', Tab: 'shop', KeyL: 'shop', KeyB: 'shop',
    KeyP: 'pause', KeyM: 'mute', Escape: 'escape',
  };
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      if (!event.repeat) handlers.press();
      return;
    }
    const action = keyActions[event.code];
    if (action) {
      event.preventDefault();
      if (!event.repeat || action.startsWith('depth') || action.startsWith('aim')) handlers.key(action);
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') handlers.release();
  });
}
