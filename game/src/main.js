// CINDER CIRCUIT entry point: canvas setup, the fixed-step loop, screen
// actions (start / pause / restart / menu) and the status line.

import { VIEW, MAX_SPEED } from './config.js';
import { createState, startRace } from './state.js';
import { segmentAt } from './track.js';
import { updateRace, usePlayerItem } from './physics.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const state = createState();
state.skyOffset = 0;

// A preview race behind the menu so the title sits over the real track.
startRace(state);
state.screen = 'menu';

const actions = {
  start() {
    sfx.unlock();
    sfx.click();
    startRace(state);
  },
  preview() {
    sfx.click();
    const keep = state.screen;
    startRace(state);
    state.screen = keep === 'menu' ? 'menu' : keep;
  },
  confirm() {
    if (state.screen === 'menu') actions.start();
    else if (state.screen === 'results') actions.restart();
  },
  pause() {
    if (state.screen === 'race' || state.screen === 'countdown') {
      state.paused = !state.paused;
      sfx.click();
    }
  },
  restart() {
    if (state.screen === 'menu') return;
    sfx.click();
    startRace(state);
  },
  menu() {
    sfx.click();
    startRace(state);
    state.screen = 'menu';
    state.paused = false;
  },
  mute() {
    state.muted = !state.muted;
    sfx.setMuted(state.muted);
  },
  useItem() {
    if (state.screen === 'race' && !state.paused) usePlayerItem(state);
  },
};

const input = createInput(canvas, state, actions);
applyShot(state, new URLSearchParams(location.search).get('shot'));

// Losing the tab mid-race pauses instead of handing the pack a free lap.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'race' && !state.shotFreeze) {
    state.paused = true;
  }
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let statusTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (!state.paused && !state.shotFreeze) {
    accumulator += dt;
    while (accumulator >= STEP) {
      updateRace(state, input, STEP);
      accumulator -= STEP;
    }
    // Banner and event timers tick in real time.
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.race) {
      for (const event of state.race.events) event.timer -= dt;
      state.race.events = state.race.events.filter((e) => e.timer > 0);
      // Parallax: sky slides against the bend the player is in.
      const seg = segmentAt(state.race.track, state.race.player.progress);
      state.skyOffset += seg.curve * (state.race.player.speed / MAX_SPEED) * dt * 130;
    }
  }

  const racing = state.screen === 'race' && !state.paused;
  sfx.engine(state.race ? state.race.player.speed / MAX_SPEED : 0, racing);

  render(ctx, state, actions);

  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 0.6;
    if (state.screen === 'menu') {
      status.textContent = 'Cinder Circuit menu. Choose a track and start the race.';
    } else if (state.race) {
      const p = state.race.player;
      status.textContent = `Lap ${p.lap} of 3, place ${p.place} of 8`
        + (p.item ? `, holding ${p.item}` : '');
    }
  }
}
requestAnimationFrame(frame);
