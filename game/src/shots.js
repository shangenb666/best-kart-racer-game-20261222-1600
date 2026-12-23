// Screenshot presets: ?shot=cover|grid|drift|finish puts the game into
// a real mid-race state — same flags, items and standings the race sets —
// so the maker's screenshots show the game at its most complete. The
// simulation freezes there; nothing is drawn specially for the camera.

import { MAX_SPEED, LAPS } from './config.js';
import { startRace, setBanner, standings } from './state.js';

function placePack(race, gaps, lanes) {
  race.rivals.forEach((rival, i) => {
    rival.progress = race.player.progress + gaps[i];
    rival.x = lanes[i];
    rival.speed = MAX_SPEED * rival.pace;
  });
  standings(race);
}

export function applyShot(state, name) {
  if (!name) return false;
  state.shotFreeze = true;

  if (name === 'cover') {
    // Lap 2 in Ember Canyon, 3rd of 8, Ember Orb in the slot and the
    // decision up: fire at Mira now or hold it for the leader. Item
    // boxes, the pack ahead, standings and minimap all in one frame.
    state.trackIndex = 0;
    startRace(state);
    const race = state.race;
    const p = race.player;
    state.screen = 'race';
    // On the start straight of lap 2, item-box row at segment 40 in
    // clear view and the whole road running to the horizon.
    p.progress = race.track.length + 22 * 200;
    p.lap = 2;
    p.x = -0.18;
    p.speed = MAX_SPEED * 0.97;
    p.item = 'orb';
    p.roulette = 0;
    p.boostTimer = 0.9;
    p.lapTimes = [17.9];
    p.bestLap = 17.9;
    race.raceTime = 23.4;
    race.events = [{ text: 'Tobin dropped a Frost Slick ahead of you', timer: 4 }];
    placePack(race,
      [2200, 3900, -1100, -2500, -3900, -5400, -7200],
      [-0.45, 0.38, 0.55, -0.6, 0.2, -0.3, 0.62]);
    setBanner(state, 'LAP 2/3 — ORB READY: FIRE AT MIRA, OR HOLD FOR THE LEADER?', 99);
    state.skyOffset = 420;
    return true;
  }

  if (name === 'grid') {
    // The grid itself: 8 karts staggered under the gantry, lights lit.
    state.trackIndex = 0;
    startRace(state);
    state.screen = 'countdown';
    state.race.countdown = 2.4;
    state.race.player.speed = 0;
    setBanner(state, '', 0);
    state.skyOffset = 0;
    return true;
  }

  if (name === 'drift') {
    // Final lap on Frostpine Pass: orange drift charge about to pay
    // out, Turbo Pepper held, the leader in reach under the aurora.
    state.trackIndex = 2;
    state.colourIndex = 1;
    startRace(state);
    const race = state.race;
    const p = race.player;
    state.screen = 'race';
    p.progress = race.track.length * 2 + 128 * 200;
    p.lap = 3;
    p.x = 0.34;
    p.speed = MAX_SPEED * 0.94;
    p.item = 'pepper';
    p.roulette = 0;
    p.shieldTimer = 6;
    p.drift = { active: true, dir: -1, charge: 1.72 };
    p.steerVisual = -0.8;
    p.lapTimes = [18.6, 17.8];
    p.bestLap = 17.8;
    race.raceTime = 44.2;
    race.events = [{ text: 'Sable raised an Aegis Bubble', timer: 4 }];
    for (let i = 0; i < 34; i++) {
      race.particles.push({
        kind: i % 2 ? 'sparkOrange' : 'sparkBlue',
        x: (i % 9 - 4) * 0.30, y: (i % 6) * 0.22,
        vx: 0, vy: 0, life: 0.9, size: 7 + (i % 4) * 2.4,
      });
    }
    placePack(race,
      [2400, -1500, -2800, -4200, -5700, -7400, -9400],
      [0.42, -0.5, 0.58, -0.25, 0.3, -0.62, 0.1]);
    setBanner(state, 'FINAL LAP — ORANGE DRIFT READY: RELEASE FOR BOOST!', 99);
    state.skyOffset = 900;
    return true;
  }

  if (name === 'finish') {
    // Crossed first on Tideglass Coast: the full results table.
    state.trackIndex = 1;
    startRace(state);
    const race = state.race;
    const p = race.player;
    state.screen = 'results';
    p.progress = LAPS * race.track.length + 2400;
    p.lap = 3;
    p.speed = MAX_SPEED * 0.72;
    p.x = 0.1;
    p.finished = true;
    p.finishTime = 52.6;
    p.bestLap = 17.1;
    p.itemsUsed = 5;
    p.driftsBoosted = 7;
    race.raceTime = 52.6;
    const gaps = [0.8, 1.6, 2.5, 3.6, 4.8, 6.1, 7.5];
    race.rivals.forEach((rival, i) => {
      rival.progress = LAPS * race.track.length - gaps[i] * MAX_SPEED * 0.8;
      rival.x = [-0.45, 0.4, -0.2, 0.55, -0.6, 0.25, -0.35][i];
      rival.speed = MAX_SPEED * 0.8;
      if (i < 3) {
        rival.finished = true;
        rival.finishTime = 52.6 + gaps[i];
      }
    });
    standings(race);
    race.results = standings(race).map((racer) => ({
      name: racer.name, colour: racer.colour, isPlayer: racer.isPlayer,
      place: racer.place,
      time: racer.finished ? racer.finishTime : null,
      gap: racer.finished ? racer.finishTime - 52.6
        : (LAPS * race.track.length - racer.progress) / (MAX_SPEED * 0.8),
    }));
    setBanner(state, '', 0);
    state.skyOffset = 300;
    return true;
  }

  if (name === 'menu') {
    startRace(state);
    state.screen = 'menu';
    state.shotFreeze = true;
    return true;
  }
  return false;
}
