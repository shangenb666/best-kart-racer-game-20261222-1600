// Race state: one object the physics mutates and the renderer reads.
// Screens: menu -> countdown -> race -> results, with pause as an overlay.

import { TRACKS, RIVALS, PLAYER_COLOURS, LAPS } from './config.js';
import { buildTrack } from './track.js';

export function createState() {
  return {
    screen: 'menu',
    paused: false,
    muted: false,
    trackIndex: 0,
    colourIndex: 0,
    tracks: TRACKS.map((def, i) => buildTrack(def, i + 3)),
    race: null,
    banner: '',
    bannerTimer: 0,
    shotFreeze: false,
    clickRegions: [],
    time: 0,
  };
}

export function startRace(state) {
  const track = state.tracks[state.trackIndex];
  // Fresh item boxes each race: rebuild so taken boxes come back.
  const fresh = buildTrack(track.definition, state.trackIndex + 3);
  state.tracks[state.trackIndex] = fresh;

  const playerColour = PLAYER_COLOURS[state.colourIndex];
  const rivals = RIVALS.map((def, i) => ({
    name: def.name,
    colour: def.colour,
    suit: def.suit,
    pace: def.pace,
    nerve: def.nerve,
    isPlayer: false,
    // Staggered grid ahead of the player: two columns, front row first.
    progress: 3400 - i * 400,
    x: i % 2 === 0 ? -0.42 : 0.42,
    lane: i % 2 === 0 ? -0.42 : 0.42,
    speed: 0,
    spinTimer: 0,
    slowTimer: 0,
    boostTimer: 0,
    shieldTimer: 0,
    itemTimer: 7 + i * 1.7,
    wobble: i * 1.37,
    finished: false,
    finishTime: null,
    place: i + 1,
  }));

  state.race = {
    track: fresh,
    countdown: 3.6,
    goFlash: 0,
    raceTime: 0,
    player: {
      name: 'YOU',
      colour: playerColour.body,
      suit: playerColour.suit,
      isPlayer: true,
      progress: 0,
      x: 0,
      speed: 0,
      steerVisual: 0,
      lap: 1,
      lapStart: 0,
      lapTimes: [],
      bestLap: null,
      item: null,
      roulette: 0,
      boostTimer: 0,
      shieldTimer: 0,
      cometTimer: 0,
      spinTimer: 0,
      spinAngle: 0,
      drift: { active: false, dir: 0, charge: 0 },
      offroad: false,
      onChute: false,
      finished: false,
      finishTime: null,
      place: 8,
      itemsUsed: 0,
      driftsBoosted: 0,
      bumps: 0,
    },
    rivals,
    projectiles: [],   // ember orbs in flight
    slicks: [],        // dropped frost slicks {progress, x, owner, age}
    particles: [],
    events: [],        // {text, timer} feed lines under the banner
    finishedCount: 0,
    results: null,
  };
  state.screen = 'countdown';
  state.paused = false;
  setBanner(state, `${fresh.definition.name} — ${LAPS} laps · 8 karts · first across the line wins`, 3.4);
}

export function setBanner(state, text, seconds = 2.6) {
  state.banner = text;
  state.bannerTimer = seconds;
}

export function pushEvent(state, text) {
  if (!state.race) return;
  state.race.events.unshift({ text, timer: 4.5 });
  state.race.events = state.race.events.slice(0, 3);
}

// Everyone sorted for the standings tower: finishers by finish time,
// then the rest by progress. Also stamps each racer's live place.
export function standings(race) {
  const all = [race.player, ...race.rivals];
  const sorted = [...all].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((racer, i) => { racer.place = i + 1; });
  return sorted;
}

export function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(place) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place - 1] || `${place}th`;
}
