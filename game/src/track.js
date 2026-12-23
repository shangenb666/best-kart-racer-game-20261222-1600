// Track building: turns a track's section list into road segments with
// curves, hills, scenery, item-box rows, boost pads and one shortcut
// chute, plus the outline the minimap and menu cards draw.

import { SEGMENT_LENGTH, RUMBLE_LENGTH } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Deterministic scatter so every visit to a track looks the same and the
// screenshots are reproducible.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildTrack(definition, seed = 7) {
  const segments = [];
  const rand = seededRandom(seed * 7919 + definition.id.length * 131);
  let lastY = 0;

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      colourBand: Math.floor(n / RUMBLE_LENGTH) % 2,
      p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      itemBoxes: null,      // [{offset, active, timer}] on box-row segments
      boostPad: false,
      shortcut: false,
      startLine: false,
    });
    lastY = y;
  };

  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = lastY;
    const endY = startY + hill * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter),
        easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave),
        easeInOut(startY, endY, (enter + hold + n) / total));
    }
  };

  for (const [enter, hold, leave, curve, hill] of definition.sections) {
    addRoad(enter, hold, leave, curve, hill);
  }

  const count = segments.length;
  const length = count * SEGMENT_LENGTH;

  // Scenery: both verges, denser near bends, always clear of the surface.
  for (let n = 6; n < count; n++) {
    const seg = segments[n];
    const bend = Math.abs(seg.curve);
    if (rand() < 0.55 + bend * 0.06) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        type: definition.scenery[Math.floor(rand() * definition.scenery.length)],
        offset: side * (1.7 + rand() * 2.6),
        scale: 0.8 + rand() * 0.9,
      });
    }
    if (rand() < 0.30) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        type: definition.scenery[Math.floor(rand() * definition.scenery.length)],
        offset: side * (3.4 + rand() * 3.2),
        scale: 1.1 + rand() * 1.1,
      });
    }
    // Chevron boards on the outside of real bends warn of the racing line.
    if (bend >= 3.4 && n % 6 === 0) {
      seg.sprites.push({ type: 'chevron', offset: -Math.sign(seg.curve) * 1.45, scale: 0.9 });
    }
  }

  // Item-box rows: three boxes across the road every ~110 segments,
  // never on the start straight. 8-9 rows = 24-27 pickups per lap.
  let boxRows = 0;
  for (let n = 40; n < count - 12; n += 110) {
    segments[n].itemBoxes = [-0.55, 0, 0.55].map((offset) => ({
      offset, active: true, timer: 0, spin: rand() * Math.PI * 2,
    }));
    boxRows++;
  }

  // Boost pads on straights after bends reward a clean exit.
  let pads = 0;
  for (let n = 30; n < count - 20; n += 97) {
    if (Math.abs(segments[n].curve) < 1.2) {
      segments[n].boostPad = true;
      segments[n].boostOffset = (rand() - 0.5) * 0.9;
      pads++;
    }
  }

  // The shortcut chute: a dirt strip on the right shoulder for ~26
  // segments. Riding it skips the off-road penalty and feeds a boost,
  // but it is narrow and the exit rejoins across the racing line.
  const chuteStart = Math.floor(count * definition.shortcutAt);
  for (let n = chuteStart; n < chuteStart + 26 && n < count; n++) {
    segments[n].shortcut = true;
  }
  segments[chuteStart - 2].sprites.push({ type: 'shortcutSign', offset: 1.55, scale: 1.15 });
  segments[chuteStart + 24].boostPad = true;
  segments[chuteStart + 24].boostOffset = 1.25;

  // Start gantry + chequered line at segment 0, banner arches at thirds.
  segments[0].startLine = true;
  segments[2].sprites.push({ type: 'gantry', offset: 0, scale: 1 });
  for (const frac of [1 / 3, 2 / 3]) {
    const at = Math.floor(count * frac);
    segments[at].sprites.push({ type: 'arch', offset: 0, scale: 1 });
  }

  const bends = definition.sections.filter((s) => Math.abs(s[3]) >= 2).length;
  return {
    definition, segments, count, length, boxRows, pads,
    boxesPerLap: boxRows * 3, bends,
    kilometres: (length / 100000).toFixed(1),
    outline: trackOutline(segments),
  };
}

// Integrate heading from segment curves to get a closed-ish loop outline
// for the minimap. Normalised into a 0..1 box with the start at index 0.
function trackOutline(segments) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.0048;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push({ x, y });
  }
  // Close the loop by easing the drift out along the lap.
  const driftX = x - points[0].x;
  const driftY = y - points[0].y;
  points.forEach((p, i) => {
    const t = i / points.length;
    p.x -= driftX * t;
    p.y -= driftY * t;
  });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  return points.map((p) => ({
    x: 0.5 + (p.x - (minX + maxX) / 2) / span,
    y: 0.5 + (p.y - (minY + maxY) / 2) / span,
  }));
}

export function segmentAt(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEGMENT_LENGTH) % track.count];
}

export function outlinePoint(track, progress) {
  const frac = (((progress % track.length) + track.length) % track.length) / track.length;
  const at = frac * track.outline.length;
  const i = Math.floor(at) % track.outline.length;
  const j = (i + 1) % track.outline.length;
  const t = at - Math.floor(at);
  return {
    x: track.outline[i].x + (track.outline[j].x - track.outline[i].x) * t,
    y: track.outline[i].y + (track.outline[j].y - track.outline[i].y) * t,
  };
}

export { clamp, easeInOut };
