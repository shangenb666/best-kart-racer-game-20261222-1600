// Rendering: pseudo-3D road projection, parallax sky, scenery and kart
// sprites interleaved by segment, then the HUD, menu, countdown, pause
// and results screens. Everything is canvas vector drawing.

import {
  VIEW, SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH,
  PLAYER_Z, DRAW_DISTANCE, MAX_SPEED, LAPS, ITEMS, PLAYER_COLOURS, CONTROLS,
} from './config.js';
import { segmentAt, outlinePoint, clamp } from './track.js';
import { standings, formatTime, ordinal } from './state.js';
import { drawKart, drawItemIcon, drawItemBox, drawScenery, roundRect } from './sprites.js';

const W = VIEW.width;
const H = VIEW.height;
const SPRITE_WIDTH = {
  cactus: 820, pine: 1050, palm: 1250, rock: 1050, crystal: 760,
  snowman: 680, umbrella: 1150, lantern: 460, banner: 720,
  chevron: 820, shortcutSign: 1350,
};

function text(ctx, str, x, y, size, colour = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill = 'rgba(12,14,28,0.72)', stroke = 'rgba(255,255,255,0.22)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function button(ctx, state, x, y, w, h, label, onClick, primary = false) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { grad.addColorStop(0, '#ff7a3c'); grad.addColorStop(1, '#e63b2e'); }
  else { grad.addColorStop(0, 'rgba(50,56,84,0.95)'); grad.addColorStop(1, 'rgba(30,34,56,0.95)'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, Math.min(30, h * 0.44), '#ffffff', 'center', 900);
  state.clickRegions.push({ x, y, w, h, onClick });
}

export function render(ctx, state, actions) {
  state.clickRegions = [];
  const race = state.race;
  if (race) {
    drawSky(ctx, state);
    drawRoad(ctx, state);
    if (state.screen !== 'menu') drawPlayerKart(ctx, state);
  } else {
    ctx.fillStyle = '#141830';
    ctx.fillRect(0, 0, W, H);
  }
  if (state.screen === 'menu') drawMenu(ctx, state, actions);
  else if (state.screen === 'results') { drawHud(ctx, state, actions); drawResults(ctx, state, actions); }
  else {
    drawHud(ctx, state, actions);
    if (state.screen === 'countdown') drawCountdown(ctx, state);
    if (race && race.goFlash > 0) drawGo(ctx, race);
  }
  if (state.paused) drawPause(ctx, state, actions);
}

// ---------------------------------------------------------------- sky
function drawSky(ctx, state) {
  const pal = state.race.track.definition.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const offset = state.skyOffset || 0;
  // Sun / moon with halo.
  const sunX = W * 0.72 - (offset * 0.35 % W);
  const sunY = H * 0.20;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,240,190,0.85)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Stars on the dusk tracks.
  if (state.race.track.definition.id !== 'tide') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 173.3 - offset * 0.12) % W + W) % W;
      const sy = (i * 67.7) % (H * 0.34);
      ctx.globalAlpha = 0.35 + ((i * 29) % 10) / 16;
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }
  // Aurora ribbons over Frostpine.
  if (state.race.track.definition.id === 'frost') {
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = ['rgba(80,255,190,0.34)', 'rgba(90,200,255,0.26)', 'rgba(190,120,255,0.20)'][band];
      ctx.lineWidth = 26 - band * 6;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 40) {
        const y = 66 + band * 34 + Math.sin(x * 0.006 + band * 1.7 + state.time * 0.25) * 26;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  drawRidge(ctx, pal.far, H * 0.52, 92, offset * 0.22, 0.0042, 1.7);
  drawRidge(ctx, pal.near, H * 0.58, 64, offset * 0.48, 0.0068, 4.1);
}

function drawRidge(ctx, colour, baseY, amp, offset, freq, phase) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += 24) {
    const y = baseY
      - Math.abs(Math.sin((x + offset) * freq + phase)) * amp
      - Math.sin((x + offset) * freq * 2.7 + phase * 2) * amp * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY + amp + 4);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- road
function project(point, cameraX, cameraY, cameraZ, loopOffset) {
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ + loopOffset;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(W / 2 + point.screen.scale * point.camera.x * W / 2);
  point.screen.y = Math.round(H / 2 - point.screen.scale * point.camera.y * H / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function drawRoad(ctx, state) {
  const race = state.race;
  const track = race.track;
  const pal = track.definition.palette;
  const p = race.player;
  // Wrap the camera into the track's own coordinates: progress grows
  // past the finish line every lap, segment world z does not.
  const cameraZ = (((p.progress - PLAYER_Z) % track.length) + track.length) % track.length;
  const base = segmentAt(track, cameraZ);
  const basePct = (((cameraZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = segmentAt(track, p.progress);
  const playerPct = ((p.progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y
    + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPct;

  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePct);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(base.index + n) % track.count];
    const looped = seg.index < base.index;
    seg.looped = looped;
    seg.clip = maxY;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 1.6);
    project(seg.p1, p.x * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, cameraZ, looped ? track.length : 0);
    project(seg.p2, p.x * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, cameraZ, looped ? track.length : 0);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.visible = false;
      continue;
    }
    seg.visible = true;
    drawSegment(ctx, seg, pal);
    maxY = seg.p1.screen.y;
  }

  // Entities bucketed by segment so they interleave with the scenery.
  const buckets = new Map();
  const bucket = (progress, entry) => {
    const segIndex = Math.floor((((progress % track.length) + track.length) % track.length) / SEGMENT_LENGTH);
    const rel = (segIndex - base.index + track.count) % track.count;
    if (rel >= DRAW_DISTANCE) return;
    if (!buckets.has(segIndex)) buckets.set(segIndex, []);
    buckets.get(segIndex).push(entry);
  };
  for (const rival of race.rivals) bucket(rival.progress, { kind: 'kart', rival });
  for (const orb of race.projectiles) bucket(orb.progress, { kind: 'orb', orb });
  for (const slick of race.slicks) bucket(slick.progress, { kind: 'slick', slick });

  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = track.segments[(base.index + n) % track.count];
    if (!seg.visible) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip);
    ctx.clip();
    for (const sprite of seg.sprites) drawRoadSprite(ctx, seg, sprite, pal, track);
    if (seg.itemBoxes) {
      for (const box of seg.itemBoxes) {
        if (!box.active) continue;
        const scale = seg.p1.screen.scale;
        const size = 480 * scale * W / 2;
        if (size < 7) continue;
        const cx = seg.p1.screen.x + scale * box.offset * ROAD_WIDTH * W / 2;
        drawItemBox(ctx, cx, seg.p1.screen.y - size * 0.95, size, box.spin);
      }
    }
    const entries = buckets.get(seg.index) || [];
    for (const entry of entries) drawEntity(ctx, seg, entry, state.screen !== 'menu');
    ctx.restore();
    if (seg.fog > 0.03) {
      ctx.fillStyle = pal.fog;
      ctx.globalAlpha = seg.fog * 0.55;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
      ctx.globalAlpha = 1;
    }
  }
}

function drawSegment(ctx, seg, pal) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const band = seg.colourBand;
  ctx.fillStyle = band ? pal.groundA : pal.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);

  const r1 = p1.w / 7;
  const r2 = p2.w / 7;
  const rumble = band ? pal.rumbleA : pal.rumbleB;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    band ? pal.roadA : pal.roadB);

  // Shortcut chute: dirt strip on the right shoulder.
  if (seg.shortcut) {
    polygon(ctx,
      p1.x + p1.w * 1.04, p1.y, p1.x + p1.w * 1.80, p1.y,
      p2.x + p2.w * 1.80, p2.y, p2.x + p2.w * 1.04, p2.y,
      band ? pal.chute : shadeHex(pal.chute, 0.9));
    if (band) {
      polygon(ctx,
        p1.x + p1.w * 1.34, p1.y, p1.x + p1.w * 1.48, p1.y,
        p2.x + p2.w * 1.48, p2.y, p2.x + p2.w * 1.34, p2.y,
        'rgba(255,255,255,0.55)');
    }
  }

  // Lane dashes.
  if (band) {
    const l1 = p1.w * 0.018;
    const l2 = p2.w * 0.018;
    for (const laneX of [-0.36, 0.36]) {
      polygon(ctx,
        p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
        p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y,
        pal.lane);
    }
  }

  // Boost pad: glowing chevrons.
  if (seg.boostPad) {
    const off = seg.boostOffset || 0;
    const cx1 = p1.x + p1.w * off;
    const cx2 = p2.x + p2.w * off;
    polygon(ctx,
      cx1 - p1.w * 0.34, p1.y, cx1 + p1.w * 0.34, p1.y,
      cx2 + p2.w * 0.34, p2.y, cx2 - p2.w * 0.34, p2.y,
      'rgba(55,214,122,0.75)');
    polygon(ctx,
      cx1 - p1.w * 0.2, p1.y, cx1, (p1.y + p2.y) / 2,
      cx1 + p1.w * 0.2, p1.y, cx1, p1.y + (p2.y - p1.y) * 0.22,
      'rgba(255,255,255,0.9)');
  }

  // Chequered start line.
  if (seg.startLine) {
    const cols = 10;
    for (let i = 0; i < cols; i++) {
      const t0 = -1 + (2 * i) / cols;
      const t1 = -1 + (2 * (i + 1)) / cols;
      polygon(ctx,
        p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
        p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y,
        i % 2 ? '#15151d' : '#f5f5f5');
    }
  }
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r},${g},${b})`;
}

function drawRoadSprite(ctx, seg, sprite, pal, track) {
  const scale = seg.p1.screen.scale;
  if (sprite.type === 'gantry' || sprite.type === 'arch') {
    drawArch(ctx, seg, sprite.type === 'gantry'
      ? 'CINDER CIRCUIT' : track.definition.name.toUpperCase(), pal);
    return;
  }
  const destW = (SPRITE_WIDTH[sprite.type] || 800) * scale * W / 2 * sprite.scale;
  if (destW < 4) return;
  const cx = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * W / 2;
  if (cx < -destW * 2 || cx > W + destW * 2) return;
  drawScenery(ctx, sprite.type, cx, seg.p1.screen.y, destW, pal);
}

function drawArch(ctx, seg, label, pal) {
  const p = seg.p1.screen;
  const postW = Math.max(3, p.w * 0.07);
  const height = p.w * 1.12;
  if (height < 14) return;
  ctx.fillStyle = '#26262f';
  ctx.fillRect(p.x - p.w * 1.28 - postW / 2, p.y - height, postW, height);
  ctx.fillRect(p.x + p.w * 1.28 - postW / 2, p.y - height, postW, height);
  const beamH = height * 0.24;
  const beamY = p.y - height;
  const grad = ctx.createLinearGradient(p.x - p.w * 1.3, 0, p.x + p.w * 1.3, 0);
  grad.addColorStop(0, pal.rumbleB);
  grad.addColorStop(0.5, '#26262f');
  grad.addColorStop(1, pal.rumbleB);
  ctx.fillStyle = grad;
  roundRect(ctx, p.x - p.w * 1.36, beamY, p.w * 2.72, beamH, Math.min(10, beamH * 0.3));
  ctx.fill();
  // Chequer trim.
  const sq = beamH * 0.32;
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 ? '#15151d' : '#f5f5f5';
    ctx.fillRect(p.x - p.w * 1.36 + i * (p.w * 2.72 / 24), beamY + beamH - sq, p.w * 2.72 / 24, sq);
  }
  if (beamH > 20) {
    text(ctx, label, p.x, beamY + beamH * 0.34, Math.min(44, beamH * 0.52), '#ffffff', 'center', 900);
  }
}

function entityScreen(seg, progress, x) {
  const pct = (((progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
  return {
    scale,
    x: seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct
      + scale * x * ROAD_WIDTH * W / 2,
    y: seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct,
  };
}

function drawEntity(ctx, seg, entry, showNames = true) {
  if (entry.kind === 'kart') {
    const rival = entry.rival;
    const at = entityScreen(seg, rival.progress, rival.x);
    const kartW = 1080 * at.scale * W / 2;
    if (kartW < 6) return;
    drawKart(ctx, at.x, at.y, kartW, rival, {
      number: rival.place,
      boosting: rival.boostTimer > 0,
      shield: rival.shieldTimer > 0,
      spinAngle: rival.spinTimer > 0 ? rival.spinTimer * 9 : 0,
      tilt: rival.spinTimer > 0 ? Math.sin(rival.spinTimer * 9) * 0.3 : 0,
    });
    if (showNames && kartW > 52) {
      const label = `${rival.place} ${rival.name}`;
      ctx.font = '800 15px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(10,12,24,0.72)';
      roundRect(ctx, at.x - tw / 2, at.y - kartW * 0.98, tw, 22, 11);
      ctx.fill();
      ctx.fillStyle = rival.colour;
      ctx.beginPath();
      ctx.arc(at.x - tw / 2 + 12, at.y - kartW * 0.98 + 11, 5, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, label, at.x + 7, at.y - kartW * 0.98 + 11, 15, '#ffffff', 'center', 800);
    }
  } else if (entry.kind === 'orb') {
    const at = entityScreen(seg, entry.orb.progress, entry.orb.x);
    const r = Math.max(3, 300 * at.scale * W / 2);
    const glow = ctx.createRadialGradient(at.x, at.y - r, 1, at.x, at.y - r, r * 2.6);
    glow.addColorStop(0, 'rgba(255,220,140,0.95)');
    glow.addColorStop(0.4, 'rgba(255,140,50,0.75)');
    glow.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(at.x, at.y - r, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(at.x, at.y - r, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  } else if (entry.kind === 'slick') {
    const at = entityScreen(seg, entry.slick.progress, entry.slick.x);
    const w = 900 * at.scale * W / 2;
    if (w < 5) return;
    ctx.fillStyle = 'rgba(127,216,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, w * 0.5, w * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(at.x - w * 0.14, at.y - w * 0.03, w * 0.24, w * 0.06, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayerKart(ctx, state) {
  const race = state.race;
  const p = race.player;
  const bounce = p.offroad && p.speed > MAX_SPEED * 0.2
    ? Math.sin(state.time * 46) * 4 : Math.sin(state.time * 9) * 1.2;
  const kartW = 336;
  const cx = W / 2 + p.steerVisual * 26;
  const bottom = H - 26 + bounce;

  // Particles behind the kart (drift sparks, dust, flames).
  const colours = {
    sparkBlue: '#57c8ff', sparkOrange: '#ffb03a', smoke: 'rgba(220,220,228,0.7)',
    dust: 'rgba(196,154,108,0.8)', flame: '#ff7a3c',
  };
  for (const pt of race.particles) {
    ctx.globalAlpha = clamp(pt.life * 1.6, 0, 1);
    ctx.fillStyle = colours[pt.kind] || '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + pt.x * 190, bottom - 26 - pt.y * 130, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tilt = p.steerVisual * 0.04 + (p.drift.active ? p.drift.dir * 0.10 : 0);
  drawKart(ctx, cx, bottom, kartW, p, {
    number: p.place,
    tilt,
    boosting: p.boostTimer > 0 || p.cometTimer > 0,
    shield: p.shieldTimer > 0,
    comet: p.cometTimer > 0,
    spinAngle: p.spinTimer > 0 ? p.spinAngle : 0,
  });

  // Boost speed-lines at the frame edges.
  if (p.boostTimer > 0 || p.cometTimer > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const y = ((i * 97 + state.time * 900) % H);
      const len = 60 + (i % 4) * 34;
      const x0 = side > 0 ? W - 12 : 12;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - side * len, y + len * 0.16);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- HUD
function drawHud(ctx, state, actions) {
  const race = state.race;
  const p = race.player;
  const track = race.track;

  // Top-left: lap + clocks.
  panel(ctx, 18, 16, 252, 104);
  text(ctx, `LAP ${p.lap}/${LAPS}`, 36, 44, 34, '#ffffff', 'left', 900);
  text(ctx, `TIME ${formatTime(race.raceTime)}`, 36, 78, 19, '#cfe3ff');
  text(ctx, `BEST ${formatTime(p.bestLap)}`, 36, 102, 17, '#9fb4d8');

  // Top-centre banner + event feed.
  if (state.bannerTimer > 0 && state.banner) {
    // Shrink the banner type to fit between the two HUD towers.
    let size = 25;
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    while (ctx.measureText(state.banner).width > W - 620 && size > 15) {
      size -= 1;
      ctx.font = `900 ${size}px system-ui, sans-serif`;
    }
    const tw = Math.min(W - 560, ctx.measureText(state.banner).width + 44);
    panel(ctx, W / 2 - tw / 2, 16, tw, 52, 'rgba(20,16,40,0.82)', 'rgba(255,217,122,0.65)');
    text(ctx, state.banner, W / 2, 43, size, '#ffe9b0', 'center', 900);
  }
  race.events.forEach((event, i) => {
    ctx.globalAlpha = clamp(event.timer / 1.2, 0, 1);
    text(ctx, event.text, W / 2, 88 + i * 24, 18, '#ffffff', 'center', 700);
    ctx.globalAlpha = 1;
  });

  // Top-right: position + standings tower.
  panel(ctx, W - 252, 16, 234, 252);
  text(ctx, ordinal(p.place), W - 232, 52, 52, '#ffd97a', 'left', 900);
  text(ctx, 'of 8', W - 140, 62, 22, '#cfe3ff', 'left', 800);
  const sorted = standings(race);
  sorted.forEach((racer, i) => {
    const y = 100 + i * 21;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,122,0.22)';
      roundRect(ctx, W - 242, y - 10, 214, 20, 6);
      ctx.fill();
    }
    ctx.fillStyle = racer.colour;
    ctx.beginPath();
    ctx.arc(W - 226, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${i + 1}`, W - 210, y, 16, '#9fb4d8', 'left', 800);
    text(ctx, racer.name, W - 188, y, 17, racer.isPlayer ? '#ffe9b0' : '#ffffff', 'left', 800);
    const gap = racer.finished ? 'FIN'
      : racer.isPlayer ? ''
        : `${((racer.progress - p.progress) / MAX_SPEED).toFixed(1)}s`;
    text(ctx, gap, W - 36, y, 15, '#9fb4d8', 'right', 700);
  });

  drawMinimap(ctx, state);
  drawSpeedo(ctx, state);
  drawItemSlot(ctx, state, actions);

  // Pause / mute buttons.
  button(ctx, state, W - 118, H - 58, 46, 42, '❚❚', actions.pause);
  button(ctx, state, W - 62, H - 58, 46, 42, state.muted ? '✕' : '♪', actions.mute);
}

function drawMinimap(ctx, state) {
  const race = state.race;
  const x = 18; const y = H - 196; const w = 196; const h = 178;
  panel(ctx, x, y, w, h, 'rgba(10,14,28,0.66)');
  text(ctx, race.track.definition.name.toUpperCase(), x + w / 2, y + 20, 14, '#cfe3ff', 'center', 900);
  const plot = (pt) => ({ x: x + 16 + pt.x * (w - 32), y: y + 36 + pt.y * (h - 52) });
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.outline.forEach((pt, i) => {
    const s = plot(pt);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,80,110,0.95)';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Start tick.
  const start = plot(race.track.outline[0]);
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(start.x - 2, start.y - 8, 4, 16);
  for (const rival of race.rivals) {
    const s = plot(outlinePoint(race.track, rival.progress));
    ctx.fillStyle = rival.colour;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const me = plot(outlinePoint(race.track, race.player.progress));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e63b2e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(me.x, me.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSpeedo(ctx, state) {
  const p = state.race.player;
  const kmh = Math.round(p.speed / MAX_SPEED * 168);
  panel(ctx, W - 252, H - 196, 234, 122);
  text(ctx, String(kmh), W - 150, H - 152, 56, '#ffffff', 'right', 900);
  text(ctx, 'km/h', W - 138, H - 138, 20, '#9fb4d8', 'left', 800);
  // Speed bar.
  const frac = clamp(p.speed / (MAX_SPEED * 1.42), 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, W - 234, H - 112, 198, 12, 6);
  ctx.fill();
  ctx.fillStyle = p.boostTimer > 0 || p.cometTimer > 0 ? '#ffb03a' : '#37d67a';
  roundRect(ctx, W - 234, H - 112, 198 * frac, 12, 6);
  ctx.fill();
  // Drift charge.
  const charge = p.drift.active ? clamp(p.drift.charge / 1.55, 0, 1) : 0;
  text(ctx, p.drift.active
    ? (p.drift.charge >= 1.55 ? 'DRIFT ORANGE — RELEASE!' : p.drift.charge >= 0.65 ? 'DRIFT BLUE — RELEASE!' : 'DRIFTING…')
    : 'SHIFT + steer = drift', W - 135, H - 88, 16,
  p.drift.active ? (p.drift.charge >= 0.65 ? '#ffb03a' : '#57c8ff') : '#9fb4d8', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, W - 234, H - 74, 198, 9, 4);
  ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = p.drift.charge >= 1.55 ? '#ffb03a' : '#57c8ff';
    roundRect(ctx, W - 234, H - 74, 198 * charge, 9, 4);
    ctx.fill();
  }
}

function drawItemSlot(ctx, state, actions) {
  const p = state.race.player;
  const x = W / 2 - 118;
  const y = H - 148;
  const w = 236;
  const h = 132;
  const held = p.item ? ITEMS[p.item] : null;
  panel(ctx, x, y, w, h, 'rgba(12,14,28,0.78)',
    held && p.roulette <= 0 ? held.colour : 'rgba(255,255,255,0.25)');
  text(ctx, 'ITEM SLOT', x + w / 2, y + 20, 15, '#9fb4d8', 'center', 900);
  if (held) {
    const rolling = p.roulette > 0;
    const icon = rolling
      ? ['pepper', 'orb', 'slick', 'bubble', 'comet', 'bell'][Math.floor(state.time * 14) % 6]
      : held.icon;
    drawItemIcon(ctx, icon, x + 52, y + 72, 76);
    text(ctx, rolling ? 'ROLLING…' : held.name, x + 98, y + 56, 23, '#ffffff', 'left', 900);
    text(ctx, rolling ? 'position sets the odds' : held.blurb, x + 98, y + 84, 14.5, '#cfe3ff', 'left', 700);
    text(ctx, rolling ? '' : 'SPACE / click to use', x + w / 2, y + h - 16, 16, '#ffd97a', 'center', 900);
  } else {
    drawItemBox(ctx, x + 52, y + 72, 58, state.time * 2);
    text(ctx, 'Empty', x + 98, y + 56, 23, '#9fb4d8', 'left', 900);
    text(ctx, 'drive through a ? box', x + 98, y + 84, 14.5, '#cfe3ff', 'left', 700);
    text(ctx, `${state.race.track.boxesPerLap} boxes per lap`, x + w / 2, y + h - 16, 16, '#9fb4d8', 'center', 800);
  }
  // Status chips: shield / comet timers.
  const chips = [];
  if (p.shieldTimer > 0) chips.push(`AEGIS ${p.shieldTimer.toFixed(0)}s`);
  if (p.cometTimer > 0) chips.push(`COMET ${p.cometTimer.toFixed(0)}s`);
  if (p.onChute) chips.push('SHORTCUT CHUTE!');
  chips.forEach((chip, i) => {
    text(ctx, chip, W / 2, y - 18 - i * 24, 19, '#9be7c4', 'center', 900);
  });
  state.clickRegions.push({ x, y, w, h, onClick: actions.useItem });
}

function drawCountdown(ctx, state) {
  const race = state.race;
  const n = Math.ceil(race.countdown);
  panel(ctx, W / 2 - 320, 108, 640, 58, 'rgba(12,14,28,0.8)', 'rgba(255,217,122,0.7)');
  text(ctx, '8 KARTS ON THE GRID — 3 LAPS · ITEMS LIVE',
    W / 2, 138, 26, '#ffe9b0', 'center', 900);
  ctx.fillStyle = 'rgba(10,12,24,0.55)';
  ctx.beginPath();
  ctx.arc(W / 2, 292, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = 6;
  ctx.stroke();
  text(ctx, String(Math.max(1, n)), W / 2, 296, 108, '#ffffff', 'center', 900);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n <= 3 - i ? '#e63b2e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(W / 2 - 52 + i * 52, 424, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  panel(ctx, W / 2 - 360, 498, 720, 44, 'rgba(12,14,28,0.78)');
  text(ctx, 'W accelerate · SHIFT drift · SPACE item — hold nothing back at GO',
    W / 2, 521, 21, '#ffffff', 'center', 800);
}

function drawGo(ctx, race) {
  ctx.globalAlpha = clamp(race.goFlash, 0, 1);
  text(ctx, 'GO!', W / 2, 320, 150, '#37d67a', 'center', 900);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- menu
function drawMenu(ctx, state, actions) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(10,10,26,0.42)');
  shade.addColorStop(0.55, 'rgba(10,10,26,0.62)');
  shade.addColorStop(1, 'rgba(10,10,26,0.86)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  text(ctx, 'CINDER CIRCUIT', W / 2, 76, 84, '#ffffff', 'center', 900);
  text(ctx, 'Drift the hairpins. Hold the orb or fire it. Cross first.',
    W / 2, 132, 26, '#ffd97a', 'center', 800);
  text(ctx, '8 RACERS · 3 TRACKS · 3 LAPS · 6 ITEMS · 27 ITEM BOXES PER LAP · 1 SHORTCUT EACH',
    W / 2, 166, 19, '#cfe3ff', 'center', 900);

  // Track cards.
  state.tracks.forEach((track, i) => {
    const x = 90 + i * 382;
    const y = 196;
    const w = 356;
    const h = 238;
    const selected = i === state.trackIndex;
    panel(ctx, x, y, w, h, selected ? 'rgba(38,26,54,0.92)' : 'rgba(14,16,32,0.82)',
      selected ? '#ffd97a' : 'rgba(255,255,255,0.25)');
    text(ctx, `${i + 1} · ${track.definition.name}`, x + w / 2, y + 34, 27,
      selected ? '#ffe9b0' : '#ffffff', 'center', 900);
    text(ctx, track.definition.tag, x + w / 2, y + 64, 15.5, '#cfe3ff', 'center', 700);
    // Outline.
    ctx.strokeStyle = track.definition.palette.rumbleB;
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.outline.forEach((pt, j) => {
      const px = x + 58 + pt.x * (w - 116);
      const py = y + 84 + pt.y * 96;
      if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, `${track.kilometres} km · ${track.bends} bends · ${track.boxesPerLap} boxes · ${track.pads} pads · ${track.definition.difficulty}`,
      x + w / 2, y + h - 22, 16.5, '#9fb4d8', 'center', 800);
    state.clickRegions.push({
      x, y, w, h,
      onClick: () => { state.trackIndex = i; actions.preview(); },
    });
  });

  // Kart colour swatches with a mini kart.
  text(ctx, 'YOUR KART', 120, 478, 19, '#cfe3ff', 'left', 900);
  PLAYER_COLOURS.forEach((colour, i) => {
    const x = 236 + i * 62;
    ctx.fillStyle = colour.body;
    roundRect(ctx, x, 452, 50, 50, 12);
    ctx.fill();
    if (i === state.colourIndex) {
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 4;
      roundRect(ctx, x - 3, 449, 56, 56, 14);
      ctx.stroke();
    }
    state.clickRegions.push({
      x, y: 452, w: 50, h: 50,
      onClick: () => { state.colourIndex = i; actions.preview(); },
    });
  });
  const chosen = PLAYER_COLOURS[state.colourIndex];
  drawKart(ctx, 716, 540, 88, { colour: chosen.body, suit: chosen.suit }, { number: 8 });
  text(ctx, chosen.name, 716, 556, 16, '#ffffff', 'center', 800);

  button(ctx, state, 830, 448, 330, 76, 'START RACE →', actions.start, true);
  text(ctx, 'or press Enter · keys 1-3 pick a track', 995, 544, 16, '#9fb4d8', 'center', 700);

  // Controls strip.
  panel(ctx, 90, 566, W - 180, 118, 'rgba(10,12,24,0.78)');
  CONTROLS.forEach(([key, what], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 128 + col * 368;
    const y = 592 + row * 32;
    ctx.fillStyle = 'rgba(255,217,122,0.16)';
    roundRect(ctx, x, y - 13, 118, 26, 7);
    ctx.fill();
    text(ctx, key, x + 59, y, 15, '#ffd97a', 'center', 900);
    text(ctx, what, x + 130, y, 16, '#ffffff', 'left', 700);
  });
}

// ---------------------------------------------------------------- ends
function drawResults(ctx, state, actions) {
  const race = state.race;
  const p = race.player;
  ctx.fillStyle = 'rgba(8,10,22,0.62)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 360;
  const y = 64;
  const w = 720;
  const h = 520;
  panel(ctx, x, y, w, h, 'rgba(14,16,34,0.94)', p.place === 1 ? '#ffd97a' : 'rgba(255,255,255,0.3)');
  text(ctx, p.place === 1 ? '🏆 YOU CROSS FIRST!' : `FINISH — ${ordinal(p.place)} of 8`,
    W / 2, y + 52, 46, p.place === 1 ? '#ffd97a' : '#ffffff', 'center', 900);
  text(ctx, `${race.track.definition.name} · ${LAPS} laps · best lap ${formatTime(p.bestLap)} · `
    + `${p.itemsUsed} items used · ${p.driftsBoosted} drift boosts`,
  W / 2, y + 94, 19, '#cfe3ff', 'center', 700);

  (race.results || []).forEach((row, i) => {
    const ry = y + 142 + i * 40;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,122,0.20)';
      roundRect(ctx, x + 28, ry - 17, w - 56, 34, 9);
      ctx.fill();
    }
    text(ctx, ordinal(row.place), x + 76, ry, 24, i === 0 ? '#ffd97a' : '#9fb4d8', 'center', 900);
    ctx.fillStyle = row.colour;
    ctx.beginPath();
    ctx.arc(x + 132, ry, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, row.name, x + 156, ry, 24, row.isPlayer ? '#ffe9b0' : '#ffffff', 'left', 900);
    const timeText = row.time != null
      ? (i === 0 ? formatTime(row.time) : `+${row.gap.toFixed(1)}s`)
      : `+${row.gap.toFixed(1)}s (projected)`;
    text(ctx, timeText, x + w - 48, ry, 22, '#cfe3ff', 'right', 800);
  });

  button(ctx, state, W / 2 - 330, y + h - 66, 310, 52, 'RACE AGAIN (R)', actions.restart, true);
  button(ctx, state, W / 2 + 20, y + h - 66, 310, 52, 'TRACK MENU', actions.menu);
}

function drawPause(ctx, state, actions) {
  ctx.fillStyle = 'rgba(8,10,22,0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 240, 190, 480, 330, 'rgba(14,16,34,0.95)');
  text(ctx, 'PAUSED', W / 2, 248, 48, '#ffffff', 'center', 900);
  text(ctx, `${state.race.track.definition.name} · lap ${state.race.player.lap}/${LAPS} · ${ordinal(state.race.player.place)} of 8`,
    W / 2, 292, 20, '#cfe3ff', 'center', 700);
  button(ctx, state, W / 2 - 180, 322, 360, 54, 'RESUME (P)', actions.pause, true);
  button(ctx, state, W / 2 - 180, 390, 360, 54, 'RESTART (R)', actions.restart);
  button(ctx, state, W / 2 - 180, 458, 360, 54, 'TRACK MENU', actions.menu);
}
