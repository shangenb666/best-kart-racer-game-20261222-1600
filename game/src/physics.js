// Race simulation: player driving (steer, drift-charge, off-road,
// shortcut chute), rival AI with rubber-banding, item pickups and use,
// projectiles, slicks, collisions, laps and the finish.

import { MAX_SPEED, LAPS, ITEMS, ITEM_TABLE, SEGMENT_LENGTH } from './config.js';
import { segmentAt, clamp } from './track.js';
import { setBanner, pushEvent, standings, ordinal } from './state.js';
import { sfx } from './audio.js';

const ACCEL = MAX_SPEED / 3.6;
const BRAKE = -MAX_SPEED / 1.1;
const DECEL = -MAX_SPEED / 7;
const OFFROAD_LIMIT = MAX_SPEED * 0.34;
const CENTRIFUGAL = 0.31;

function addParticles(race, kind, count, spread = 1) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      kind,
      x: (Math.random() - 0.5) * spread,
      y: Math.random() * 0.4,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 1 + Math.random() * 2.4,
      life: 0.45 + Math.random() * 0.5,
      size: 3 + Math.random() * 7,
    });
  }
  if (race.particles.length > 260) race.particles.splice(0, race.particles.length - 260);
}

export function updateRace(state, input, dt) {
  const race = state.race;
  if (!race) return;

  if (state.screen === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after >= 1) sfx.count();
    if (race.countdown <= 0) {
      state.screen = 'race';
      race.goFlash = 0.9;
      sfx.go();
      setBanner(state, 'GO! Drift the hairpins, grab a box, mind the pack', 2.4);
    }
    updateParticles(race, dt);
    return;
  }
  if (state.screen !== 'race') { updateParticles(race, dt); return; }

  race.raceTime += dt;
  race.goFlash = Math.max(0, race.goFlash - dt);
  race.bumpTimer = Math.max(0, (race.bumpTimer || 0) - dt);
  updatePlayer(state, input, dt);
  for (const rival of race.rivals) updateRival(state, rival, dt);
  updateProjectiles(state, dt);
  updateSlicks(state, dt);
  updateItemBoxes(race, dt);
  updateParticles(race, dt);
  standings(race);
  checkFinish(state);
}

function updatePlayer(state, input, dt) {
  const race = state.race;
  const p = race.player;
  const track = race.track;
  const segment = segmentAt(track, p.progress);
  const speedPct = p.speed / MAX_SPEED;
  const startProgress = p.progress;

  // Timers.
  p.boostTimer = Math.max(0, p.boostTimer - dt);
  p.shieldTimer = Math.max(0, p.shieldTimer - dt);
  p.cometTimer = Math.max(0, p.cometTimer - dt);
  if (p.roulette > 0) {
    p.roulette -= dt;
    if (p.roulette <= 0) {
      setBanner(state, `${ITEMS[p.item].name} ready — ${ITEMS[p.item].decision}`, 3.2);
      sfx.itemReady();
    }
  }

  const boosting = p.boostTimer > 0 || p.cometTimer > 0;
  const topSpeed = MAX_SPEED * (p.cometTimer > 0 ? 1.38 : p.boostTimer > 0 ? 1.42 : 1);

  // Steering: keys, or holding the mouse toward a side of the screen.
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;
  if (input.mouseSteer) steer = input.mouseSteer;
  p.steerVisual += (steer - p.steerVisual) * Math.min(1, dt * 10);

  const dx = dt * 2.1 * speedPct;
  const drifting = p.drift.active;

  // Drift: hold SHIFT while steering at speed. Charge builds through
  // blue then orange sparks; releasing pays the charge out as boost.
  if (!drifting && input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.52 && p.spinTimer <= 0) {
    p.drift.active = true;
    p.drift.dir = Math.sign(steer);
    p.drift.charge = 0;
    sfx.driftStart();
  }
  if (p.drift.active) {
    if (!input.drift || p.speed < MAX_SPEED * 0.3 || p.spinTimer > 0) {
      if (p.drift.charge >= 0.65) {
        const tier = p.drift.charge >= 1.55 ? 2 : 1;
        p.boostTimer = Math.max(p.boostTimer, tier === 2 ? 1.7 : 0.95);
        p.driftsBoosted++;
        addParticles(race, 'flame', 26, 0.7);
        setBanner(state, tier === 2 ? 'ORANGE DRIFT BOOST!' : 'Drift boost!', 1.4);
        sfx.boost(tier);
      }
      p.drift.active = false;
      p.drift.charge = 0;
    } else {
      p.drift.charge += dt * (steer === p.drift.dir ? 1.15 : 0.55);
      const tier = p.drift.charge >= 1.55 ? 'sparkOrange' : p.drift.charge >= 0.65 ? 'sparkBlue' : 'smoke';
      addParticles(race, tier, 3, 0.9);
      if (Math.random() < dt * 14) sfx.driftTick();
    }
  }

  const steerPower = p.drift.active ? 1.55 : 1;
  if (p.spinTimer > 0) {
    p.spinTimer -= dt;
    p.spinAngle += dt * 11;
    p.speed = Math.max(MAX_SPEED * 0.16, p.speed + BRAKE * 0.55 * dt);
  } else {
    p.spinAngle = 0;
    p.x += dx * steer * steerPower;
    if (input.up) p.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
    else if (input.down) p.speed += BRAKE * dt;
    else p.speed += DECEL * dt;
  }

  // Centrifugal push on bends; drifting into the bend cancels most of it.
  const grip = p.drift.active && Math.sign(segment.curve) === p.drift.dir ? 0.35 : 1;
  p.x -= dx * speedPct * segment.curve * CENTRIFUGAL * grip;

  p.x = clamp(p.x, -2.35, 2.35);
  p.onChute = segment.shortcut && p.x > 1.02 && p.x < 1.78;
  p.offroad = Math.abs(p.x) > 1.04 && !p.onChute;
  if (p.offroad && p.speed > OFFROAD_LIMIT) {
    p.speed += (OFFROAD_LIMIT - p.speed) * Math.min(1, dt * 2.6);
    addParticles(race, 'dust', 2, 1.1);
  }
  if (p.onChute && p.speed > MAX_SPEED * 0.5) {
    addParticles(race, 'dust', 1, 0.6);
  }
  p.speed = clamp(p.speed, 0, topSpeed * 1.02);
  if (!boosting && p.speed > MAX_SPEED) {
    p.speed = Math.max(MAX_SPEED, p.speed - MAX_SPEED * 0.55 * dt);
  }
  p.progress += p.speed * dt;
  if (boosting) addParticles(race, 'flame', 2, 0.45);

  // Boost pads.
  if (segment.boostPad && Math.abs(p.x - (segment.boostOffset || 0)) < 0.42
      && p.speed > MAX_SPEED * 0.3) {
    if (p.boostTimer < 0.4) { sfx.pad(); pushEvent(state, 'Boost pad!'); }
    p.boostTimer = Math.max(p.boostTimer, 1.15);
  }

  // Item-box pickup: drive through a live box with an empty slot. At
  // full speed a frame covers more than one segment, so sweep every
  // segment crossed this frame or boxes get skipped between frames.
  const fromSeg = Math.floor(startProgress / SEGMENT_LENGTH);
  const toSeg = Math.floor(p.progress / SEGMENT_LENGTH);
  for (let s = fromSeg; s <= toSeg; s++) {
    collectItemBox(state, p, track.segments[((s % track.count) + track.count) % track.count]);
  }
  if (input.useItem) { input.useItem = false; usePlayerItem(state); }

  // Lap counting and the finish line.
  const lapNow = Math.min(LAPS, Math.floor(p.progress / track.length) + 1);
  if (lapNow > p.lap) {
    const lapTime = race.raceTime - p.lapStart;
    p.lapTimes.push(lapTime);
    p.bestLap = p.bestLap == null ? lapTime : Math.min(p.bestLap, lapTime);
    p.lapStart = race.raceTime;
    p.lap = lapNow;
    if (lapNow === LAPS) {
      setBanner(state, `FINAL LAP — you are ${ordinal(p.place)}. Everything you held is for now.`, 3.2);
      sfx.finalLap();
    } else {
      setBanner(state, `LAP ${lapNow} / ${LAPS} — ${ordinal(p.place)} of 8`, 2.6);
      sfx.lap();
    }
  }
  if (!p.finished && p.progress >= LAPS * track.length) {
    p.finished = true;
    p.finishTime = race.raceTime;
    p.lapTimes.push(race.raceTime - p.lapStart);
    race.finishedCount++;
  }

  // Slipstream: sitting in a rival's wake for a second pays a slingshot
  // boost — the pack is a resource, not just traffic.
  let inWake = false;
  for (const rival of race.rivals) {
    const gap = rival.progress - p.progress;
    if (gap > 500 && gap < 2100 && Math.abs(rival.x - p.x) < 0.30
        && p.speed > MAX_SPEED * 0.6 && rival.spinTimer <= 0) {
      inWake = true;
      break;
    }
  }
  race.slipTimer = inWake ? (race.slipTimer || 0) + dt : 0;
  if (race.slipTimer > 1.0) {
    race.slipTimer = -2.5; // cooldown before the next slingshot
    p.boostTimer = Math.max(p.boostTimer, 1.05);
    addParticles(race, 'sparkBlue', 18, 0.8);
    pushEvent(state, 'Slipstream slingshot!');
    sfx.pad();
  }

  // Bump rivals: side contact scrubs speed; a comet spins them instead.
  for (const rival of race.rivals) {
    const gap = rival.progress - p.progress;
    if (Math.abs(gap) < 260 && Math.abs(rival.x - p.x) < 0.34 && rival.spinTimer <= 0) {
      if (p.cometTimer > 0) {
        spinRival(state, rival, 'Comet bump!');
      } else if (gap > 0 && p.speed > rival.speed) {
        p.speed = rival.speed * 0.97;
        p.x += (p.x < rival.x ? -1 : 1) * dt * 2.6;
        rival.x += (rival.x < p.x ? -1 : 1) * dt * 1.2;
        if (!race.bumpTimer || race.bumpTimer <= 0) {
          race.bumpTimer = 0.5;
          p.bumps++;
          addParticles(race, 'smoke', 6, 0.6);
          sfx.bump();
        }
      }
    }
  }
  void startProgress;
}

function collectItemBox(state, racer, segment) {
  if (!segment.itemBoxes) return;
  for (const box of segment.itemBoxes) {
    if (!box.active) continue;
    if (Math.abs(racer.x - box.offset) > 0.34) continue;
    // Rivals leave most boxes standing; the player's race is item-driven.
    if (!racer.isPlayer && Math.random() > 0.35) continue;
    box.active = false;
    box.timer = 1.4;
    if (racer.isPlayer) {
      if (!racer.item && racer.roulette <= 0) {
        const table = ITEM_TABLE[clamp(racer.place - 1, 0, 7)];
        racer.item = table[Math.floor(Math.random() * table.length)];
        racer.roulette = 0.85;
        addParticles(state.race, 'sparkBlue', 14, 0.8);
        sfx.pickup();
      }
    } else if (Math.random() < 0.5) {
      racer.boostTimer = Math.max(racer.boostTimer, 1.1);
    }
  }
}

export function usePlayerItem(state) {
  const race = state.race;
  const p = race.player;
  if (!p.item || p.roulette > 0 || state.screen !== 'race') return;
  const item = p.item;
  p.item = null;
  p.itemsUsed++;
  if (item === 'pepper') {
    p.boostTimer = Math.max(p.boostTimer, 2.4);
    addParticles(race, 'flame', 30, 0.7);
    setBanner(state, 'TURBO PEPPER — flame boost!', 1.8);
    sfx.boost(2);
  } else if (item === 'orb') {
    race.projectiles.push({ progress: p.progress + 420, x: p.x, speed: MAX_SPEED * 1.55, life: 5 });
    setBanner(state, 'Ember Orb away — homing on the kart ahead', 1.8);
    sfx.orb();
  } else if (item === 'slick') {
    race.slicks.push({ progress: p.progress - 520, x: p.x, owner: 'YOU', age: 0 });
    setBanner(state, 'Frost Slick dropped in the racing line', 1.8);
    sfx.slick();
  } else if (item === 'bubble') {
    p.shieldTimer = 9;
    setBanner(state, 'Aegis Bubble up — one hit blocked', 1.8);
    sfx.shield();
  } else if (item === 'comet') {
    p.cometTimer = 5;
    p.boostTimer = Math.max(p.boostTimer, 5);
    addParticles(race, 'sparkOrange', 34, 0.9);
    setBanner(state, 'COMET CROWN — untouchable for 5 s!', 2.2);
    sfx.comet();
  } else if (item === 'bell') {
    let hit = 0;
    for (const rival of race.rivals) {
      if (rival.progress > p.progress && !rival.finished) {
        rival.slowTimer = Math.max(rival.slowTimer, 3);
        hit++;
      }
    }
    setBanner(state, `STORM BELL — ${hit} kart${hit === 1 ? '' : 's'} ahead crawling!`, 2.4);
    sfx.bell();
  }
}

function spinRival(state, rival, why) {
  if (rival.shieldTimer > 0) {
    rival.shieldTimer = 0;
    pushEvent(state, `${rival.name}'s bubble ate the hit`);
    return;
  }
  rival.spinTimer = 1.7;
  rival.speed *= 0.32;
  pushEvent(state, `${rival.name} spins! ${why}`);
  sfx.hit();
}

function hitPlayer(state, why) {
  const p = state.race.player;
  if (p.cometTimer > 0) { pushEvent(state, `Comet shrugs off: ${why}`); return; }
  if (p.shieldTimer > 0) {
    p.shieldTimer = 0;
    setBanner(state, `Aegis Bubble blocked it — ${why}`, 2);
    sfx.shieldBlock();
    return;
  }
  if (p.spinTimer > 0) return;
  p.spinTimer = 1.45;
  p.drift.active = false;
  p.drift.charge = 0;
  setBanner(state, `SPUN OUT — ${why}`, 2.2);
  addParticles(state.race, 'smoke', 22, 1);
  sfx.hit();
}

function updateRival(state, rival, dt) {
  const race = state.race;
  const track = race.track;
  const p = race.player;
  const segment = segmentAt(track, rival.progress);
  const ahead = segmentAt(track, rival.progress + SEGMENT_LENGTH * 9);

  rival.spinTimer = Math.max(0, rival.spinTimer - dt);
  rival.slowTimer = Math.max(0, rival.slowTimer - dt);
  rival.boostTimer = Math.max(0, rival.boostTimer - dt);
  rival.shieldTimer = Math.max(0, rival.shieldTimer - dt);
  rival.wobble += dt;

  // Rubber-banding: the pack stays a race, never a procession. Leaders
  // ease off a touch, the tail finds pace, nobody teleports.
  const gap = rival.progress - p.progress;
  let band = 1;
  if (gap > 5200) band = 0.905;
  else if (gap > 2600) band = 0.940;
  else if (gap > 1200) band = 0.972;
  else if (gap < -5200) band = 1.040;
  else if (gap < -2600) band = 1.020;

  const bendLoad = Math.max(Math.abs(segment.curve), Math.abs(ahead.curve) * 0.8);
  const cornerCap = MAX_SPEED * (1 - Math.max(0, bendLoad - 1.6) * 0.052 * (1.15 - rival.nerve));
  let target = MAX_SPEED * rival.pace * band;
  target = Math.min(target, Math.max(MAX_SPEED * 0.55, cornerCap));
  if (rival.boostTimer > 0) target = MAX_SPEED * 1.3;
  if (rival.slowTimer > 0) target *= 0.46;
  if (rival.spinTimer > 0) target = MAX_SPEED * 0.14;
  if (rival.finished) target = MAX_SPEED * 0.62;

  const rate = rival.speed < target ? MAX_SPEED / 4.6 : MAX_SPEED / 1.5;
  rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
  rival.progress += rival.speed * dt;

  // Lane choice: drift toward the inside of the coming bend, wander a
  // little, and sidestep slicks they can see.
  let lane = clamp(-ahead.curve * 0.16, -0.62, 0.62) + Math.sin(rival.wobble * 0.7) * 0.16;
  for (const slick of race.slicks) {
    const d = slick.progress - rival.progress;
    if (d > 0 && d < 1500 && Math.abs(slick.x - rival.x) < 0.4) {
      lane = slick.x + (rival.x < slick.x ? -0.75 : 0.75);
    }
  }
  rival.lane = clamp(lane, -0.85, 0.85);
  rival.x += clamp(rival.lane - rival.x, -dt * 1.15, dt * 1.15);
  rival.x -= dt * (rival.speed / MAX_SPEED) ** 2 * segment.curve * CENTRIFUGAL * 0.55;
  rival.x = clamp(rival.x, -1.25, 1.25);

  collectItemBox(state, rival, segment);

  // Rival items: telegraphed, fair, and never while spun.
  rival.itemTimer -= dt;
  if (rival.itemTimer <= 0 && !rival.finished && rival.spinTimer <= 0) {
    rival.itemTimer = 9 + Math.random() * 8;
    const roll = Math.random();
    if (roll < 0.34) {
      rival.boostTimer = 1.5;
      pushEvent(state, `${rival.name} burns a Turbo Pepper`);
    } else if (roll < 0.58 && gap > 900 && gap < 9000) {
      race.slicks.push({ progress: rival.progress - 520, x: rival.x, owner: rival.name, age: 0 });
      pushEvent(state, `${rival.name} dropped a Frost Slick ahead of you`);
    } else if (roll < 0.78) {
      rival.shieldTimer = 7;
      pushEvent(state, `${rival.name} raised an Aegis Bubble`);
    } else if (gap < -1200 && gap > -11000) {
      race.projectiles.push({
        progress: rival.progress + 420, x: rival.x,
        speed: MAX_SPEED * 1.5, life: 5, targetPlayer: true, owner: rival.name,
      });
      pushEvent(state, `${rival.name} fired an Ember Orb at you!`);
      sfx.orb();
    }
  }

  if (!rival.finished && rival.progress >= LAPS * track.length) {
    rival.finished = true;
    rival.finishTime = race.raceTime;
    race.finishedCount++;
    pushEvent(state, `${rival.name} crosses the finish`);
  }
}

function updateProjectiles(state, dt) {
  const race = state.race;
  const p = race.player;
  race.projectiles = race.projectiles.filter((orb) => {
    orb.life -= dt;
    orb.progress += orb.speed * dt;
    if (orb.life <= 0) return false;
    if (orb.targetPlayer) {
      orb.x += clamp(p.x - orb.x, -dt * 1.5, dt * 1.5);
      if (orb.progress >= p.progress - 120 && orb.progress < p.progress + 900
          && Math.abs(orb.x - p.x) < 0.42) {
        hitPlayer(state, `${orb.owner}'s Ember Orb`);
        return false;
      }
      return orb.progress < p.progress + 14000;
    }
    // Player's orb homes on the nearest rival ahead of it.
    let target = null;
    for (const rival of race.rivals) {
      const d = rival.progress - orb.progress;
      if (d > -200 && d < 9000 && (!target || d < target.progress - orb.progress)) target = rival;
    }
    if (target) {
      orb.x += clamp(target.x - orb.x, -dt * 2.1, dt * 2.1);
      if (Math.abs(target.progress - orb.progress) < 300 && Math.abs(target.x - orb.x) < 0.46) {
        spinRival(state, target, 'Ember Orb connects');
        return false;
      }
    }
    return true;
  });
}

function updateSlicks(state, dt) {
  const race = state.race;
  const p = race.player;
  race.slicks = race.slicks.filter((slick) => {
    slick.age += dt;
    if (slick.age > 26) return false;
    if (slick.age > 0.8 && Math.abs(slick.progress - p.progress) < 240
        && Math.abs(slick.x - p.x) < 0.36 && slick.owner !== 'YOU') {
      hitPlayer(state, `${slick.owner}'s Frost Slick`);
      return false;
    }
    for (const rival of race.rivals) {
      if (slick.age > 0.8 && slick.owner !== rival.name
          && Math.abs(slick.progress - rival.progress) < 240
          && Math.abs(slick.x - rival.x) < 0.36 && rival.spinTimer <= 0) {
        spinRival(state, rival, 'Frost Slick');
        return false;
      }
    }
    return true;
  });
}

function updateItemBoxes(race, dt) {
  for (const segment of race.track.segments) {
    if (!segment.itemBoxes) continue;
    for (const box of segment.itemBoxes) {
      box.spin += dt * 2.4;
      if (!box.active) {
        box.timer -= dt;
        if (box.timer <= 0) box.active = true;
      }
    }
  }
}

function updateParticles(race, dt) {
  race.particles = race.particles.filter((pt) => {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy -= dt * 3.2;
    return pt.life > 0;
  });
}

function checkFinish(state) {
  const race = state.race;
  const p = race.player;
  if (!p.finished || state.screen === 'results') return;
  // Short celebration roll, then the results table. Rivals still out on
  // track are placed by progress with a projected gap.
  race.finishRoll = (race.finishRoll || 0) + 1;
  if (race.finishRoll < 110) return;
  const sorted = standings(race);
  race.results = sorted.map((racer) => ({
    name: racer.name,
    colour: racer.colour,
    isPlayer: racer.isPlayer,
    place: racer.place,
    time: racer.finished ? racer.finishTime : null,
    gap: racer.finished
      ? racer.finishTime - sorted[0].finishTime
      : (LAPS * race.track.length - racer.progress) / (MAX_SPEED * 0.8),
  }));
  state.screen = 'results';
  sfx.fanfare(p.place === 1);
}
