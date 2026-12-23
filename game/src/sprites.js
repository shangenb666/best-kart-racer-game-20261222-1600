// Vector sprites, drawn fresh each frame: roadside scenery, the karts
// themselves (rear view, distinct by colour), item icons and item boxes.
// No image files anywhere in the game.

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// A kart from behind: wide rear tyres, body shell, spoiler, exhausts,
// seat and a helmeted driver. `w` is the full width; height ~0.72w.
export function drawKart(ctx, cx, bottom, w, racer, opts = {}) {
  const h = w * 0.72;
  const top = bottom - h;
  const tilt = opts.tilt || 0;
  const spin = opts.spinAngle || 0;
  ctx.save();
  ctx.translate(cx, bottom - h * 0.42);
  ctx.rotate(tilt + (spin ? Math.sin(spin) * 0.5 : 0));
  ctx.translate(-cx, -(bottom - h * 0.42));

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, bottom - h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear tyres.
  ctx.fillStyle = '#1c1c22';
  for (const side of [-1, 1]) {
    roundRect(ctx, cx + side * w * 0.40 - w * 0.11, bottom - h * 0.42, w * 0.22, h * 0.42, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#3a3a44';
    roundRect(ctx, cx + side * w * 0.40 - w * 0.055, bottom - h * 0.34, w * 0.11, h * 0.26, w * 0.04);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
  }

  // Body shell.
  const bodyGrad = ctx.createLinearGradient(cx, top, cx, bottom);
  bodyGrad.addColorStop(0, shade(racer.colour, 1.18));
  bodyGrad.addColorStop(0.55, racer.colour);
  bodyGrad.addColorStop(1, shade(racer.colour, 0.62));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.44, bottom - h * 0.10);
  ctx.quadraticCurveTo(cx - w * 0.46, bottom - h * 0.52, cx - w * 0.30, bottom - h * 0.58);
  ctx.lineTo(cx + w * 0.30, bottom - h * 0.58);
  ctx.quadraticCurveTo(cx + w * 0.46, bottom - h * 0.52, cx + w * 0.44, bottom - h * 0.10);
  ctx.quadraticCurveTo(cx, bottom + h * 0.03, cx - w * 0.44, bottom - h * 0.10);
  ctx.fill();

  // Racing stripe + number roundel.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(cx - w * 0.055, bottom - h * 0.58, w * 0.11, h * 0.46);
  ctx.beginPath();
  ctx.arc(cx, bottom - h * 0.33, w * 0.105, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(racer.colour, 0.55);
  ctx.font = `900 ${Math.max(9, w * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number || ''), cx, bottom - h * 0.325);

  // Exhausts, with flame when boosting.
  for (const side of [-1, 1]) {
    const ex = cx + side * w * 0.27;
    const ey = bottom - h * 0.13;
    if (opts.boosting) {
      const flame = h * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(ex, ey, ex, ey + flame);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.4, '#ffb03a');
      grad.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.055, ey);
      ctx.lineTo(ex + w * 0.055, ey);
      ctx.lineTo(ex, ey + flame);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#565664';
    ctx.beginPath();
    ctx.ellipse(ex, ey, w * 0.055, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14141a';
    ctx.beginPath();
    ctx.ellipse(ex, ey, w * 0.033, h * 0.027, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seat back and driver torso.
  ctx.fillStyle = shade(racer.suit, 0.8);
  roundRect(ctx, cx - w * 0.21, bottom - h * 0.86, w * 0.42, h * 0.34, w * 0.09);
  ctx.fill();
  ctx.fillStyle = racer.suit;
  roundRect(ctx, cx - w * 0.16, bottom - h * 0.90, w * 0.32, h * 0.30, w * 0.10);
  ctx.fill();
  // Arms to the wheel.
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = Math.max(2, w * 0.075);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.14, bottom - h * 0.80);
    ctx.quadraticCurveTo(cx + side * w * 0.30, bottom - h * 0.72,
      cx + side * w * 0.24, bottom - h * 0.60);
    ctx.stroke();
  }

  // Helmet with stripe and visor shadow.
  const helmetR = w * 0.175;
  const helmetY = bottom - h * 0.97;
  const helmetGrad = ctx.createRadialGradient(
    cx - helmetR * 0.35, helmetY - helmetR * 0.4, helmetR * 0.2,
    cx, helmetY, helmetR * 1.25);
  helmetGrad.addColorStop(0, shade(racer.colour, 1.35));
  helmetGrad.addColorStop(1, shade(racer.colour, 0.7));
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(cx, helmetY, helmetR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(cx - w * 0.035, helmetY - helmetR, w * 0.07, helmetR * 1.55);
  ctx.fillStyle = 'rgba(20,20,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, helmetY + helmetR * 0.62, helmetR * 0.72, helmetR * 0.3, 0, 0, Math.PI);
  ctx.fill();

  // Spoiler on struts, above everything.
  ctx.fillStyle = shade(racer.colour, 0.55);
  ctx.fillRect(cx - w * 0.30, bottom - h * 0.70, w * 0.05, h * 0.16);
  ctx.fillRect(cx + w * 0.25, bottom - h * 0.70, w * 0.05, h * 0.16);
  const spoilerGrad = ctx.createLinearGradient(cx - w * 0.48, 0, cx + w * 0.48, 0);
  spoilerGrad.addColorStop(0, shade(racer.colour, 0.6));
  spoilerGrad.addColorStop(0.5, shade(racer.colour, 1.1));
  spoilerGrad.addColorStop(1, shade(racer.colour, 0.6));
  ctx.fillStyle = spoilerGrad;
  roundRect(ctx, cx - w * 0.42, bottom - h * 0.78, w * 0.84, h * 0.10, w * 0.04);
  ctx.fill();

  // Aegis bubble / comet aura.
  if (opts.shield || opts.comet) {
    ctx.strokeStyle = opts.comet ? 'rgba(255,228,94,0.95)' : 'rgba(155,231,196,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.022);
    ctx.fillStyle = opts.comet ? 'rgba(255,228,94,0.13)' : 'rgba(155,231,196,0.12)';
    ctx.beginPath();
    ctx.ellipse(cx, bottom - h * 0.52, w * 0.54, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Item icons, drawn in a box of size s centred at (cx, cy).
export function drawItemIcon(ctx, icon, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  const u = s / 2;
  if (icon === 'pepper') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#ff5340';
    ctx.beginPath();
    ctx.moveTo(-u * 0.15, -u * 0.75);
    ctx.quadraticCurveTo(u * 0.85, -u * 0.3, u * 0.25, u * 0.85);
    ctx.quadraticCurveTo(u * 0.05, u * 0.35, -u * 0.35, u * 0.1);
    ctx.quadraticCurveTo(-u * 0.75, -u * 0.35, -u * 0.15, -u * 0.75);
    ctx.fill();
    ctx.fillStyle = '#37d67a';
    ctx.beginPath();
    ctx.ellipse(-u * 0.18, -u * 0.8, u * 0.34, u * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a9d5c';
    ctx.lineWidth = s * 0.07;
    ctx.beginPath();
    ctx.moveTo(-u * 0.25, -u * 0.85);
    ctx.quadraticCurveTo(-u * 0.55, -u * 1.15, -u * 0.3, -u * 1.25);
    ctx.stroke();
  } else if (icon === 'orb') {
    const grad = ctx.createRadialGradient(-u * 0.3, -u * 0.35, u * 0.1, 0, 0, u * 0.95);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.45, '#ffb03a');
    grad.addColorStop(1, '#e63b2e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-u * 0.3, -u * 0.38, u * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'slick') {
    ctx.fillStyle = '#bfeaff';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.25, u * 0.95, u * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fd8ff';
    ctx.beginPath();
    ctx.ellipse(-u * 0.2, u * 0.12, u * 0.6, u * 0.3, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = s * 0.06;
    for (const [x, y] of [[-0.45, -0.35], [0.1, -0.55], [0.55, -0.3]]) {
      ctx.beginPath();
      ctx.moveTo(u * x, u * y - u * 0.22);
      ctx.lineTo(u * x, u * y + u * 0.22);
      ctx.moveTo(u * x - u * 0.16, u * y);
      ctx.lineTo(u * x + u * 0.16, u * y);
      ctx.stroke();
    }
  } else if (icon === 'bubble') {
    ctx.fillStyle = 'rgba(155,231,196,0.35)';
    ctx.strokeStyle = '#9be7c4';
    ctx.lineWidth = s * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.62, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
    ctx.fillStyle = '#eafff3';
    ctx.beginPath();
    ctx.arc(-u * 0.34, -u * 0.4, u * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'comet') {
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? u * 0.92 : u * 0.42;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'bell') {
    ctx.fillStyle = '#c9a7ff';
    ctx.beginPath();
    ctx.moveTo(-u * 0.62, u * 0.55);
    ctx.quadraticCurveTo(-u * 0.55, -u * 0.55, 0, -u * 0.62);
    ctx.quadraticCurveTo(u * 0.55, -u * 0.55, u * 0.62, u * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b5cf6';
    ctx.fillRect(-u * 0.72, u * 0.5, u * 1.44, u * 0.2);
    ctx.beginPath();
    ctx.arc(0, u * 0.88, u * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e9ddff';
    ctx.lineWidth = s * 0.06;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * u * 0.55, -u * 0.1, u * 0.42, side > 0 ? -0.9 : Math.PI - 0.9, side > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A floating item box: translucent crate, glowing core, rotating frame.
export function drawItemBox(ctx, cx, cy, s, spin) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(spin * 1.7) * s * 0.08);
  ctx.rotate(Math.sin(spin) * 0.16);
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(127,216,255,0.85)');
  grad.addColorStop(0.5, 'rgba(90,160,255,0.55)');
  grad.addColorStop(1, 'rgba(201,167,255,0.85)');
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(1.5, s * 0.055);
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${s * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.03);
  ctx.restore();
}

// Roadside scenery. (cx, bottom) is the ground point, w the width;
// height follows each type's proportions. Palette tints a few of them.
export function drawScenery(ctx, type, cx, bottom, w, palette) {
  ctx.save();
  if (type === 'cactus') {
    const h = w * 1.9;
    ctx.fillStyle = '#2e8b57';
    roundRect(ctx, cx - w * 0.14, bottom - h, w * 0.28, h, w * 0.14); ctx.fill();
    roundRect(ctx, cx - w * 0.52, bottom - h * 0.72, w * 0.2, h * 0.42, w * 0.1); ctx.fill();
    roundRect(ctx, cx + w * 0.32, bottom - h * 0.86, w * 0.2, h * 0.5, w * 0.1); ctx.fill();
    ctx.fillRect(cx - w * 0.52, bottom - h * 0.42, w * 0.42, w * 0.18);
    ctx.fillRect(cx + w * 0.1, bottom - h * 0.48, w * 0.42, w * 0.18);
    ctx.fillStyle = '#ff7ab0';
    ctx.beginPath(); ctx.arc(cx, bottom - h - w * 0.05, w * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'pine') {
    const h = w * 2.3;
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(cx - w * 0.07, bottom - h * 0.22, w * 0.14, h * 0.22);
    for (let i = 0; i < 3; i++) {
      const tierW = w * (1.05 - i * 0.26);
      const tierY = bottom - h * (0.18 + i * 0.27);
      ctx.fillStyle = ['#1e5e46', '#256e52', '#2e8262'][i];
      ctx.beginPath();
      ctx.moveTo(cx - tierW / 2, tierY);
      ctx.lineTo(cx + tierW / 2, tierY);
      ctx.lineTo(cx, tierY - h * 0.36);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(cx - tierW * 0.18, tierY - h * 0.245);
      ctx.lineTo(cx + tierW * 0.18, tierY - h * 0.245);
      ctx.lineTo(cx, tierY - h * 0.36);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'palm') {
    const h = w * 2.0;
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = w * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, bottom);
    ctx.quadraticCurveTo(cx + w * 0.12, bottom - h * 0.6, cx + w * 0.42, bottom - h);
    ctx.stroke();
    ctx.strokeStyle = '#2e9e5b';
    ctx.lineWidth = w * 0.09;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.05 + i * 0.18);
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.42, bottom - h);
      ctx.quadraticCurveTo(
        cx + w * 0.42 + Math.cos(a) * w * 0.62, bottom - h - Math.sin(a) * w * 0.5,
        cx + w * 0.42 + Math.cos(a) * w * 0.95, bottom - h - Math.sin(a) * w * 0.28 + w * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath(); ctx.arc(cx + w * 0.36, bottom - h + w * 0.08, w * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + w * 0.52, bottom - h + w * 0.1, w * 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'rock') {
    const h = w * 0.72;
    ctx.fillStyle = '#7a756e';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.55, bottom);
    ctx.lineTo(cx - w * 0.34, bottom - h * 0.75);
    ctx.lineTo(cx + w * 0.05, bottom - h);
    ctx.lineTo(cx + w * 0.48, bottom - h * 0.55);
    ctx.lineTo(cx + w * 0.58, bottom);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, bottom - h * 0.75);
    ctx.lineTo(cx + w * 0.05, bottom - h);
    ctx.lineTo(cx + w * 0.12, bottom - h * 0.4);
    ctx.lineTo(cx - w * 0.18, bottom - h * 0.3);
    ctx.closePath(); ctx.fill();
  } else if (type === 'crystal') {
    const h = w * 1.5;
    for (const [dx, hh, col] of [[-0.3, 0.62, '#7fd8ff'], [0, 1, '#bfeaff'], [0.32, 0.75, '#9be7ff']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx + w * dx - w * 0.16, bottom);
      ctx.lineTo(cx + w * dx, bottom - h * hh);
      ctx.lineTo(cx + w * dx + w * 0.16, bottom);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'snowman') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, bottom - w * 0.34, w * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, bottom - w * 0.88, w * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63b2e';
    ctx.fillRect(cx - w * 0.28, bottom - w * 0.72, w * 0.56, w * 0.13);
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.moveTo(cx, bottom - w * 0.88);
    ctx.lineTo(cx + w * 0.34, bottom - w * 0.82);
    ctx.lineTo(cx, bottom - w * 0.78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#22222c';
    ctx.beginPath(); ctx.arc(cx - w * 0.09, bottom - w * 0.96, w * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + w * 0.09, bottom - w * 0.96, w * 0.035, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'umbrella') {
    const h = w * 1.15;
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = w * 0.06;
    ctx.beginPath(); ctx.moveTo(cx, bottom); ctx.lineTo(cx + w * 0.1, bottom - h); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5340';
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.1, bottom - h);
      ctx.arc(cx + w * 0.1, bottom - h, w * 0.72, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (type === 'lantern') {
    const h = w * 1.7;
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(cx - w * 0.045, bottom - h, w * 0.09, h);
    const glow = ctx.createRadialGradient(cx, bottom - h, 2, cx, bottom - h, w * 0.85);
    glow.addColorStop(0, 'rgba(255,217,122,0.85)');
    glow.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, bottom - h, w * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    roundRect(ctx, cx - w * 0.17, bottom - h - w * 0.2, w * 0.34, w * 0.4, w * 0.08); ctx.fill();
    ctx.fillStyle = '#3a3a44';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.26, bottom - h - w * 0.18);
    ctx.lineTo(cx + w * 0.26, bottom - h - w * 0.18);
    ctx.lineTo(cx, bottom - h - w * 0.42);
    ctx.closePath(); ctx.fill();
  } else if (type === 'banner') {
    const h = w * 1.9;
    ctx.fillStyle = '#4a3a2e';
    ctx.fillRect(cx - w * 0.05, bottom - h, w * 0.1, h);
    ctx.fillStyle = palette ? palette.rumbleB : '#c23b2e';
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.05, bottom - h);
    ctx.lineTo(cx + w * 0.95, bottom - h * 0.88);
    ctx.lineTo(cx + w * 0.05, bottom - h * 0.74);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(cx + w * 0.3, bottom - h * 0.875, w * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'chevron') {
    const h = w * 0.95;
    ctx.fillStyle = '#33333f';
    ctx.fillRect(cx - w * 0.05, bottom - h * 0.55, w * 0.1, h * 0.55);
    ctx.fillStyle = '#ffb400';
    roundRect(ctx, cx - w * 0.55, bottom - h, w * 1.1, h * 0.52, w * 0.07); ctx.fill();
    ctx.strokeStyle = '#22222c';
    ctx.lineWidth = w * 0.11;
    ctx.lineCap = 'round';
    for (const dx of [-0.22, 0.14]) {
      ctx.beginPath();
      ctx.moveTo(cx + w * dx, bottom - h * 0.92);
      ctx.lineTo(cx + w * (dx + 0.24), bottom - h * 0.74);
      ctx.lineTo(cx + w * dx, bottom - h * 0.56);
      ctx.stroke();
    }
  } else if (type === 'shortcutSign') {
    const h = w * 1.35;
    ctx.fillStyle = '#4a3a2e';
    ctx.fillRect(cx - w * 0.05, bottom - h * 0.7, w * 0.1, h * 0.7);
    ctx.fillStyle = '#37d67a';
    roundRect(ctx, cx - w * 0.95, bottom - h, w * 1.9, h * 0.42, w * 0.09); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, w * 0.045);
    roundRect(ctx, cx - w * 0.95, bottom - h, w * 1.9, h * 0.42, w * 0.09); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(8, w * 0.30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHORTCUT →', cx, bottom - h * 0.79);
  }
  ctx.restore();
}

export { roundRect, shade };
