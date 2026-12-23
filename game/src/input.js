// Keyboard + mouse input. Keys drive; holding the mouse steers toward
// that side of the screen; clicks are dispatched to the renderer's
// registered regions (menu cards, buttons, the item slot).

import { VIEW } from './config.js';
import { sfx } from './audio.js';

export function createInput(canvas, state, actions) {
  const input = {
    up: false, down: false, left: false, right: false,
    drift: false, useItem: false, mouseSteer: 0, mouseDown: false,
  };

  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'drift', ShiftRight: 'drift',
  };

  window.addEventListener('keydown', (event) => {
    sfx.unlock();
    if (keyMap[event.code]) {
      input[keyMap[event.code]] = true;
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyF') {
      if (state.screen === 'race' && event.code !== 'Enter') input.useItem = true;
      else actions.confirm();
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions.pause();
    } else if (event.code === 'KeyM') {
      actions.mute();
    } else if (event.code === 'KeyR') {
      actions.restart();
    } else if (state.screen === 'menu' && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
      state.trackIndex = Number(event.code.slice(-1)) - 1;
      sfx.click();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) input[keyMap[event.code]] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.drift = false;
    input.mouseDown = false;
    input.mouseSteer = 0;
  });

  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW.width,
      y: (event.clientY - rect.top) / rect.height * VIEW.height,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    sfx.unlock();
    const point = toGame(event);
    // Registered regions first: buttons and cards win over steering.
    for (const region of state.clickRegions) {
      if (point.x >= region.x && point.x <= region.x + region.w
          && point.y >= region.y && point.y <= region.y + region.h) {
        region.onClick();
        return;
      }
    }
    if (state.screen === 'race') {
      input.mouseDown = true;
      input.mouseSteer = point.x < VIEW.width / 2 ? -0.85 : 0.85;
      input.up = true; // holding the mouse also holds the throttle
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!input.mouseDown) return;
    const point = toGame(event);
    const centre = VIEW.width / 2;
    input.mouseSteer = Math.max(-1, Math.min(1, (point.x - centre) / (VIEW.width * 0.28)));
  });
  const release = () => {
    if (input.mouseDown) input.up = false;
    input.mouseDown = false;
    input.mouseSteer = 0;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);

  return input;
}
