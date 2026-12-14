// Ramadan greeting card: 1080x1920 story card drawn on a canvas, fully in the browser.
// Backgrounds, Arabic text layout, the logo stamp and the printed site link all live here so
// the page and any offline preview render the exact same card.

export const BACKGROUNDS = [
  { id: 'fanous', label: 'فانوس' },
  { id: 'hilal', label: 'هلال' },
  { id: 'masjid', label: 'مسجد' },
  { id: 'najma', label: 'نجمة' },
];

export const GOLD = '#f6c860';
const GOLD_DEEP = '#d9a93f';
const GOLD_SOFT = '#f0d796';
const CREAM = '#fdf3d7';
const NIGHT = '#04120e';
const FONT_AR = 'Amiri, serif';
const FONT_UI = 'Tajawal, Cairo, sans-serif';
const FONT_NUM = 'Cairo, Tajawal, sans-serif';

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function sparkle(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  ctx.fill();
  ctx.restore();
}

function starField(ctx, W, H, seed, count, maxY) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * W;
    const y = rnd() * (maxY || H * 0.62);
    const r = 2 + rnd() * 5;
    sparkle(ctx, x, y, r, '#ffe9b8', 0.18 + rnd() * 0.5);
  }
}

function eightStar(ctx, cx, cy, R, color, alpha, lw) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  for (const rot of [0, Math.PI / 4]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- backgrounds ----------
function bgFanous(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#02100c');
  g.addColorStop(0.35, '#0a2a21');
  g.addColorStop(0.72, '#07201a');
  g.addColorStop(1, '#02100c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  starField(ctx, W, H, 7, 70, H * 0.5);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.12, 0, W * 0.5, H * 0.12, W * 0.9);
  glow.addColorStop(0, 'rgba(246,200,96,0.16)');
  glow.addColorStop(1, 'rgba(246,200,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const lanterns = [
    { x: W * 0.172, y: H * 0.052, s: 1.02, a: 1 },
    { x: W * 0.828, y: H * 0.088, s: 0.92, a: 1 },
  ];
  const k = Math.min(W / 1080, H / 1920);
  for (const L of lanterns) fanous(ctx, L.x, L.y, 150 * L.s * k, L.a, H * 0.028);
}

// One hanging fanous: chain, dome cap, glass body with three lit panes, foot.
function fanous(ctx, x, topY, w, alpha, chainFrom) {
  const h = w * 1.95;
  ctx.save();
  ctx.globalAlpha = alpha;
  const cy = topY + h * 0.58;
  const glow = ctx.createRadialGradient(x, cy, 0, x, cy, w * 2.1);
  glow.addColorStop(0, 'rgba(255,206,110,0.26)');
  glow.addColorStop(0.55, 'rgba(255,206,110,0.06)');
  glow.addColorStop(1, 'rgba(255,206,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, cy, w * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(228,199,131,0.75)';
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(x, chainFrom || 0);
  ctx.lineTo(x, topY);
  ctx.stroke();

  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(x, topY + w * 0.03, w * 0.065, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x - w * 0.30, topY + w * 0.30);
  ctx.quadraticCurveTo(x, topY - w * 0.07, x + w * 0.30, topY + w * 0.30);
  ctx.closePath();
  ctx.fillStyle = '#0d3a2c';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, w * 0.024);
  ctx.stroke();

  const bodyTop = topY + w * 0.30, bodyH = h * 0.66, hw = w * 0.42;
  ctx.beginPath();
  ctx.moveTo(x - hw, bodyTop);
  ctx.lineTo(x + hw, bodyTop);
  ctx.lineTo(x + hw * 0.72, bodyTop + bodyH);
  ctx.lineTo(x - hw * 0.72, bodyTop + bodyH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(9,38,30,0.96)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, w * 0.028);
  ctx.stroke();

  const glass = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
  glass.addColorStop(0, 'rgba(255,233,168,0.78)');
  glass.addColorStop(0.62, 'rgba(246,200,96,0.40)');
  glass.addColorStop(1, 'rgba(255,233,168,0.62)');
  ctx.fillStyle = glass;
  for (let i = -1; i <= 1; i++) {
    const cx = x + i * hw * 0.58;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.19, bodyTop + bodyH * 0.07);
    ctx.lineTo(cx + hw * 0.19, bodyTop + bodyH * 0.07);
    ctx.lineTo(cx + hw * 0.15, bodyTop + bodyH * 0.91);
    ctx.lineTo(cx - hw * 0.15, bodyTop + bodyH * 0.91);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(246,200,96,0.85)';
  ctx.lineWidth = Math.max(1.5, w * 0.013);
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.66, bodyTop + bodyH * 0.5);
  ctx.lineTo(x + hw * 0.66, bodyTop + bodyH * 0.5);
  ctx.stroke();

  ctx.fillStyle = '#0d3a2c';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, w * 0.022);
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.80, bodyTop + bodyH);
  ctx.lineTo(x + hw * 0.80, bodyTop + bodyH);
  ctx.lineTo(x + hw * 0.52, bodyTop + bodyH + w * 0.13);
  ctx.lineTo(x - hw * 0.52, bodyTop + bodyH + w * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function bgHilal(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03130f');
  g.addColorStop(0.45, '#0b2d24');
  g.addColorStop(1, '#051813');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  starField(ctx, W, H, 21, 110, H * 0.55);

  const cx = W * 0.22, cy = H * 0.128, R = W * 0.088;
  const halo = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 2.05);
  halo.addColorStop(0, 'rgba(255,222,150,0.20)');
  halo.addColorStop(1, 'rgba(255,222,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  const crescent = () => {
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.arc(cx + R * 0.44, cy - R * 0.16, R * 0.86, 0, Math.PI * 2, true);
  };
  const gold = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.5, cy + R);
  gold.addColorStop(0, '#fff6d6');
  gold.addColorStop(0.42, '#f0c877');
  gold.addColorStop(1, '#a9762a');
  ctx.save();
  ctx.fillStyle = gold;
  crescent();
  ctx.fill();
  // rim light and inner shading so it reads as a crescent, not a flat disc
  ctx.save();
  crescent();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx + R * 0.44, cy - R * 0.16, R * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(86,56,12,0.20)';
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(86,56,12,0.34)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,248,220,0.55)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  sparkle(ctx, cx + R * 1.62, cy - R * 1.1, 10, GOLD, 0.85);
  sparkle(ctx, cx + R * 0.95, cy + R * 1.45, 6, GOLD, 0.55);

}

function bgMasjid(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#02100d');
  g.addColorStop(0.4, '#0a2b22');
  g.addColorStop(1, '#04130f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  starField(ctx, W, H, 41, 90, H * 0.42);

  const mx = W * 0.24, my = H * 0.10, mr = W * 0.10;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 3.2);
  halo.addColorStop(0, 'rgba(255,226,160,0.28)');
  halo.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.fillStyle = '#ffe7ae';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // skyline: domes + minarets silhouette along the bottom edge, with a thin gold rim light
  const k = Math.min(W / 1080, H / 1920);
  const base = H;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, base - 10 * k);
  const minaret = (x, w, h) => {
    ctx.lineTo(x - w / 2, base - 10 * k);
    ctx.lineTo(x - w / 2, base - 10 * k - h);
    ctx.lineTo(x - w * 0.85, base - 10 * k - h * 0.66);
    ctx.lineTo(x - w * 0.40, base - 10 * k - h * 0.74);
    ctx.lineTo(x, base - 10 * k - h - w * 0.9);
    ctx.lineTo(x + w * 0.40, base - 10 * k - h * 0.74);
    ctx.lineTo(x + w * 0.85, base - 10 * k - h * 0.66);
    ctx.lineTo(x + w / 2, base - 10 * k - h);
    ctx.lineTo(x + w / 2, base - 10 * k);
  };
  const dome = (x, w, h) => {
    ctx.lineTo(x - w / 2, base - 10 * k);
    ctx.lineTo(x - w / 2, base - 10 * k - h * 0.42);
    ctx.bezierCurveTo(x - w / 2, base - 10 * k - h, x + w / 2, base - 10 * k - h, x + w / 2, base - 10 * k - h * 0.42);
    ctx.lineTo(x + w / 2, base - 10 * k);
  };
  minaret(W * 0.10, 40 * k, 215 * k);
  dome(W * 0.26, 180 * k, 168 * k);
  dome(W * 0.46, 240 * k, 220 * k);
  minaret(W * 0.62, 44 * k, 255 * k);
  dome(W * 0.78, 175 * k, 158 * k);
  minaret(W * 0.92, 38 * k, 205 * k);
  ctx.lineTo(W, base - 10 * k);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = 'rgba(3,14,11,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.42)';
  ctx.lineWidth = Math.max(1, 3 * k);
  ctx.stroke();
  ctx.restore();
}

function bgNajma(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#04150f');
  g.addColorStop(0.5, '#0a2b22');
  g.addColorStop(1, '#04150f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const step = Math.round(W * 0.122);
  for (let y = -step; y < H + step; y += step) {
    for (let x = -step; x < W + step; x += step) {
      eightStar(ctx, x, y, step * 0.42, GOLD, 0.13, 2);
    }
  }
  const halo = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.85);
  halo.addColorStop(0, 'rgba(246,200,96,0.14)');
  halo.addColorStop(1, 'rgba(246,200,96,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  eightStar(ctx, W / 2, H * 0.135, W * 0.19, GOLD, 0.5, 4);
  eightStar(ctx, W / 2, H * 0.135, W * 0.12, GOLD_SOFT, 0.7, 3);
}

const PAINTERS = { fanous: bgFanous, hilal: bgHilal, masjid: bgMasjid, najma: bgNajma };

export function drawBackground(ctx, W, H, id) {
  (PAINTERS[id] || bgFanous)(ctx, W, H);
}

// ---------- text ----------
function wrapText(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width <= maxW || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

function fitNames(ctx, text, opt) {
  const fam = opt.font || FONT_AR;
  const wt = opt.weight || 700;
  if (opt.preferSingle) {
    for (let size = opt.maxSize; size >= opt.minSize + 40; size -= 2) {
      ctx.font = `${wt} ${size}px ${fam}`;
      if (ctx.measureText(text).width <= opt.maxW) return { size, lines: [text], lh: size * 1.26 };
    }
  }
  let last = null;
  for (let size = opt.maxSize; size >= opt.minSize; size -= 2) {
    ctx.font = `${wt} ${size}px ${fam}`;
    const lines = wrapText(ctx, text, opt.maxW);
    const lh = size * 1.26;
    last = { size, lines, lh };
    if (lines.length <= opt.maxLines && lines.length * lh <= opt.maxH &&
        lines.every((l) => ctx.measureText(l).width <= opt.maxW)) {
      return last;
    }
  }
  return last;
}

function drawFrame(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.55)';
  ctx.lineWidth = 3 * k;
  ctx.beginPath();
  ctx.roundRect(34, 34, W - 68, H - 68, 46);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,200,96,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(52, 52, W - 104, H - 104, 36);
  ctx.stroke();
  for (const [x, y] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) {
    sparkle(ctx, x, y, 16 * k, GOLD, 0.9);
  }
  ctx.restore();
}

function stampLogo(ctx, W, H, logo) {
  if (!logo || !logo.naturalWidth) return;
  const d = 132;
  const x = Math.round(W / 2 - d / 2), y = 124;
  ctx.save();
  ctx.shadowColor = 'rgba(246,200,96,0.40)';
  ctx.shadowBlur = d * 0.4;
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#071b17';
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(logo, x, y, d, d);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2 - 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---------- ornament primitives ----------
function star8Path(ctx, cx, cy, R, rot) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (rot || 0) + (i * Math.PI) / 8;
    const rr = i % 2 === 0 ? R : R * 0.52;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function star8(ctx, cx, cy, R, rot, color, alpha, lw, fill) {
  ctx.save();
  ctx.globalAlpha = alpha;
  star8Path(ctx, cx, cy, R, rot);
  if (fill) { ctx.fillStyle = color; ctx.fill(); }
  if (lw) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke(); }
  ctx.restore();
}

// Khayamiya-style band: a row of eight-point stars with small diamonds between them.
function ornamentBand(ctx, W, H, inset) {
  const bandH = 54;
  const mid = inset + bandH / 2;
  const unit = 96;
  const R = 24;
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.55)';
  ctx.lineWidth = 1.6;
  for (const y of [inset, inset + bandH]) {
    ctx.beginPath();
    ctx.moveTo(inset + 34, y); ctx.lineTo(W - inset - 34, y);
    ctx.moveTo(inset + 34, H - y); ctx.lineTo(W - inset - 34, H - y);
    ctx.moveTo(y, inset + 34); ctx.lineTo(y, H - inset - 34);
    ctx.moveTo(W - y, inset + 34); ctx.lineTo(W - y, H - inset - 34);
    ctx.stroke();
  }
  for (let x = inset + 60; x <= W - inset - 60; x += unit) {
    star8(ctx, x, mid, R, 0, GOLD, 0.85, 1.6);
    star8(ctx, x, H - mid, R, 0, GOLD, 0.85, 1.6);
    const d = 8;
    for (const yy of [mid, H - mid]) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = GOLD;
      for (const dx of [-unit / 2, unit / 2]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, yy - d); ctx.lineTo(x + dx + d, yy);
        ctx.lineTo(x + dx, yy + d); ctx.lineTo(x + dx - d, yy);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  for (let y = inset + 60; y <= H - inset - 60; y += unit) {
    star8(ctx, mid, y, R, 0, GOLD, 0.85, 1.6);
    star8(ctx, W - mid, y, R, 0, GOLD, 0.85, 1.6);
  }
  ctx.restore();
}

// Corner rosette: eight-point star over a ring, with eight petals.
function rosette(ctx, cx, cy, R) {
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2;
  star8Path(ctx, cx, cy, R, 0); ctx.stroke();
  star8Path(ctx, cx, cy, R * 0.92, Math.PI / 8); ctx.stroke();
  ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * R * 0.24, cy + Math.sin(a) * R * 0.24, R * 0.2, R * 0.08, a, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Arabesque corner: a quarter arc with small leaves and a corner medallion.
function arabesqueCorner(ctx, x, y, sx, sy, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = GOLD;
  const r = size * 0.62;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI / 2);
  ctx.stroke();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.16, 0, Math.PI / 2);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.3;
  for (let i = 0; i <= 4; i++) {
    const a = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.quadraticCurveTo(Math.cos(a - 0.10) * r * 1.22, Math.sin(a - 0.10) * r * 1.22, Math.cos(a + 0.10) * r * 1.38, Math.sin(a + 0.10) * r * 1.38);
    ctx.stroke();
  }
  ctx.restore();
  rosette(ctx, x + sx * 36, y + sy * 36, size * 0.30);
}

// Pointed arch behind the name, drawn as a closed double outline with a star at the apex.
function archPanel(ctx, W, top, bottom, halfW) {
  const cx = W / 2;
  const shape = (k) => {
    ctx.beginPath();
    ctx.moveTo(cx - halfW + k, bottom - k);
    ctx.lineTo(cx - halfW + k, top + 200);
    ctx.bezierCurveTo(cx - halfW + k, top + 70, cx - 130, top + 6 + k, cx, top - 26 + k);
    ctx.bezierCurveTo(cx + 130, top + 6 + k, cx + halfW - k, top + 70, cx + halfW - k, top + 200);
    ctx.lineTo(cx + halfW - k, bottom - k);
    ctx.closePath();
  };
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2.4;
  shape(0);
  ctx.stroke();
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.2;
  shape(15);
  ctx.stroke();
  ctx.restore();
  if (top - 46 > 640) star8(ctx, cx, top - 46, 20, 0, GOLD, 0.85, 1.6);
}

// Small filled crescent, used as a finial on the mosque.
function crescentMark(ctx, cx, cy, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.52, cy - r * 0.16, r * 0.84, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();
}

// Thin-line mosque with two minarets and a crescent, closing the card at the base.
function mosqueBase(ctx, W, H) {
  const cx = W / 2, gy = H - 108;
  const hw = 56, hallTop = gy - 46, domeH = 40;
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.50;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 138, gy); ctx.lineTo(cx + 138, gy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - hw, gy); ctx.lineTo(cx - hw, hallTop);
  ctx.moveTo(cx + hw, gy); ctx.lineTo(cx + hw, hallTop);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - hw, hallTop);
  ctx.quadraticCurveTo(cx - hw + 5, hallTop - domeH * 0.74, cx, hallTop - domeH);
  ctx.quadraticCurveTo(cx + hw - 5, hallTop - domeH * 0.74, cx + hw, hallTop);
  ctx.stroke();
  crescentMark(ctx, cx, hallTop - domeH - 10, 6.5, 0.52);
  for (const sgn of [-1, 1]) {
    const mx = cx + sgn * 92, mw = 9, mTop = gy - 72;
    ctx.globalAlpha = 0.50;
    ctx.beginPath();
    ctx.moveTo(mx - mw, gy); ctx.lineTo(mx - mw, mTop);
    ctx.moveTo(mx + mw, gy); ctx.lineTo(mx + mw, mTop);
    ctx.stroke();
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.moveTo(mx - mw - 5, mTop + 4); ctx.lineTo(mx + mw + 5, mTop + 4);
    ctx.stroke();
    ctx.globalAlpha = 0.50;
    ctx.beginPath();
    ctx.moveTo(mx - mw, mTop);
    ctx.quadraticCurveTo(mx - mw + 3, mTop - 10, mx, mTop - 16);
    ctx.quadraticCurveTo(mx + mw - 3, mTop - 10, mx + mw, mTop);
    ctx.stroke();
    crescentMark(ctx, mx, mTop - 23, 4, 0.52);
  }
  ctx.globalAlpha = 0.32;
  for (const sgn of [-1, 1]) {
    const ax = cx + sgn * 29, aw = 12, ah = 23;
    ctx.beginPath();
    ctx.moveTo(ax - aw, gy); ctx.lineTo(ax - aw, gy - ah + 9);
    ctx.quadraticCurveTo(ax - aw, gy - ah, ax, gy - ah - 4);
    ctx.quadraticCurveTo(ax + aw, gy - ah, ax + aw, gy - ah + 9);
    ctx.lineTo(ax + aw, gy);
    ctx.stroke();
  }
  ctx.restore();
}

// Divider: a centre star with hairlines and two small stars at the ends.
function dividerOrnament(ctx, W, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.285, y); ctx.lineTo(W * 0.425, y);
  ctx.moveTo(W * 0.575, y); ctx.lineTo(W * 0.715, y);
  ctx.stroke();
  ctx.restore();
  star8(ctx, W / 2, y, 17, 0, GOLD, 0.95, 1.8);
  star8(ctx, W * 0.262, y, 8, 0, GOLD, 0.7, 1.3);
  star8(ctx, W * 0.738, y, 8, 0, GOLD, 0.7, 1.3);
}

// ---------- surface: depth, grain, vignette ----------
let GRAIN = null;
function grainPattern(ctx) {
  if (!GRAIN) {
    const size = 160;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const rnd = seeded(17);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 180 + Math.floor(rnd() * 75);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 11;
    }
    g.putImageData(img, 0, 0);
    GRAIN = c;
  }
  return ctx.createPattern(GRAIN, 'repeat');
}

function surfaceDepth(ctx, W, H) {
  // soft top light and a warm glow behind the name
  const top = ctx.createRadialGradient(W / 2, -H * 0.05, 0, W / 2, -H * 0.05, W * 1.05);
  top.addColorStop(0, 'rgba(255,226,160,0.14)');
  top.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, H);
  const warm = ctx.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, W * 0.72);
  warm.addColorStop(0, 'rgba(246,200,96,0.10)');
  warm.addColorStop(1, 'rgba(246,200,96,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  // vignette
  const v = ctx.createRadialGradient(W / 2, H * 0.46, W * 0.30, W / 2, H * 0.52, W * 1.08);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  // film grain
  const pat = grainPattern(ctx);
  if (pat) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

// Gold foil: light and shadow bands across the letters, like stamped metal.
function foil(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.00, '#fff8dc');
  g.addColorStop(0.18, '#f2cd7c');
  g.addColorStop(0.38, '#c0913a');
  g.addColorStop(0.52, '#ffe9ab');
  g.addColorStop(0.70, '#dcae56');
  g.addColorStop(0.86, '#a9762a');
  g.addColorStop(1.00, '#e8c47a');
  return g;
}

function foilFrom(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  const at = [0, 0.18, 0.38, 0.52, 0.7, 0.86, 1];
  for (let i = 0; i < stops.length; i++) g.addColorStop(at[i], stops[i]);
  return g;
}

function themeFrame(ctx, W, H, theme, bg) {
  if (theme === 'khayamiya') {
    ornamentBand(ctx, W, H, 40);
    rosette(ctx, 40 + 27, 40 + 27, 52);
    rosette(ctx, W - 40 - 27, 40 + 27, 52);
    rosette(ctx, 40 + 27, H - 40 - 27, 52);
    rosette(ctx, W - 40 - 27, H - 40 - 27, 52);
  } else if (theme === 'arabesque') {
    ctx.save();
    ctx.strokeStyle = 'rgba(246,200,96,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(44, 44, W - 88, H - 88, 8);
    ctx.stroke();
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(56, 56, W - 112, H - 112, 6);
    ctx.stroke();
    ctx.restore();
    // the crescent background owns the top-left corner; a medallion there collides with it
    if (bg !== 'hilal') arabesqueCorner(ctx, 60, 60, 1, 1, 210);
    else star8(ctx, 62, 62, 13, 0, GOLD, 0.8, 1.6);
    arabesqueCorner(ctx, W - 60, 60, -1, 1, 210);
    arabesqueCorner(ctx, 60, H - 60, 1, -1, 210);
    arabesqueCorner(ctx, W - 60, H - 60, -1, -1, 210);
  } else {
    ctx.save();
    ctx.strokeStyle = 'rgba(246,200,96,0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(48, 48, W - 96, H - 96, 4);
    ctx.stroke();
    ctx.restore();
    for (const [x, y] of [[48, 48], [W - 48, 48], [48, H - 48], [W - 48, H - 48]]) {
      star8(ctx, x, y, 14, 0, GOLD, 0.9, 1.6);
    }
  }
}

export const THEMES = ['khayamiya', 'arabesque', 'minimal'];

// ---------- text ink ----------
// One colour for the whole greeting: white, gold or black. The light behind the words is
// measured first, and a colour that would disappear on that light is swapped for the readable
// shade of the same family, so a card is never left with unreadable type.
const INK_FAMILIES = {
    white: { hero: [255, 253, 247], body: [255, 250, 238], quiet: [255, 245, 220] },
    gold: { hero: [246, 200, 96], body: [255, 226, 160], quiet: [255, 212, 135] },
    deep: { hero: [138, 90, 16], body: [122, 79, 12], quiet: [104, 66, 10] },
    black: { hero: [26, 21, 15], body: [38, 31, 22], quiet: [52, 42, 30] },
};
const INK_FOIL = {
    white: ['#ffffff', '#f4f0e6', '#d6d1c3', '#ffffff', '#e6e1d4', '#bdb7a8', '#f7f4ec'],
    gold: ['#fff8dc', '#f2cd7c', '#c0913a', '#ffe9ab', '#dcae56', '#a9762a', '#e8c47a'],
    deep: ['#8a5a14', '#6f460c', '#5a3806', '#7d4f10', '#4d2f05', '#3d2504', '#6a4209'],
    black: ['#2a2318', '#1c1710', '#100c07', '#241d13', '#171208', '#0b0906', '#201a11'],
};

function relLum(rgb) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

function contrastRatio(a, b) {
    const hi = Math.max(a, b) + 0.05, lo = Math.min(a, b) + 0.05;
    return hi / lo;
}

// Average lightness of the artwork behind the words (0 = black, 1 = white).
function backdropLuma(ctx, W, top, height) {
    try {
        const c = document.createElement('canvas');
        c.width = 24; c.height = 12;
        const g = c.getContext('2d');
        g.drawImage(ctx.canvas, 0, Math.max(0, Math.round(top)), W, Math.max(1, Math.round(height)), 0, 0, 24, 12);
        const d = g.getImageData(0, 0, 24, 12).data;
        let sum = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
        return n ? sum / n : 0.18;
    } catch (e) { return 0.18; }
}

// null when no ink was asked for, so the card keeps its own gold-and-cream palette.
// The chosen colour is kept; a soft veil behind the words thickens just enough to reach a
// 4.5:1 contrast, so a colour never disappears into the artwork.
function cardInk(choice, bg) {
    if (!choice) return null;
    const want = ['white', 'gold', 'black'].indexOf(choice) >= 0 ? choice : 'gold';
    const score = (name) => contrastRatio(relLum(INK_FAMILIES[name].hero), bg);
    const name = want;
    const fam = INK_FAMILIES[name];
    // the card's artwork is full-bleed, so a veil behind the words would wash it out: a colour
    // that cannot read on this background is swapped for the one that can instead
    let name2 = name;
    if (name2 === 'black' && bg < 0.55) name2 = 'white';
    if (name2 === 'white' && bg > 0.55) name2 = 'black';
    const adjusted = name2 !== want ? name2 : null;
    const fam2 = INK_FAMILIES[name2];
    const heroLum = relLum(fam2.hero);
    const dark = heroLum < 0.35;
    const rgb = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
    return {
        key: name2,
        adjusted,
        dark,
        hero: rgb(fam2.hero, 1),
        body: rgb(fam2.body, 0.94),
        quiet: rgb(fam2.quiet, 0.84),
        glow: dark ? 'rgba(255, 250, 236, 0.5)' : 'rgba(0, 0, 0, 0.45)',
        glowStrong: dark ? 'rgba(255, 250, 236, 0.45)' : 'rgba(0, 0, 0, 0.5)',
        under: dark ? 'rgba(255, 250, 236, 0.30)' : 'rgba(9, 26, 20, 0.55)',
        rim: dark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 247, 214, 0.38)',
        foil: INK_FOIL[name2],
    };
}

export function drawCard(ctx, W, H, opt) {
  const names = (opt.names || []).filter(Boolean);
  const bg = opt.bg || 'fanous';
  const theme = THEMES.indexOf(opt.theme) >= 0 ? opt.theme : 'khayamiya';
  const link = opt.link || 'ramadankarym.github.io';
  const family = names.length > 1;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, W, H, bg);
  surfaceDepth(ctx, W, H);
  themeFrame(ctx, W, H, theme, bg);
  stampLogo(ctx, W, H, opt.logo);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  const ink = cardInk(opt.ink, backdropLuma(ctx, W, 330, 1370));


  // title first, then the small date line, then the name as the hero
  ctx.save();
  ctx.shadowColor = ink ? ink.glow : 'rgba(246,200,96,0.40)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = ink ? ink.hero : GOLD;
  ctx.font = `700 ${family ? 78 : 96}px ${FONT_AR}`;
  ctx.fillText('رمضان كريم', W / 2, 402);
  ctx.restore();

  ctx.fillStyle = ink ? ink.body : 'rgba(253,243,215,0.90)';
  ctx.font = `500 34px ${FONT_UI}`;
  ctx.fillText(opt.subtitle || 'رمضان ١٤٤٨ هـ · فبراير ٢٠٢٧', W / 2, 492);

  dividerOrnament(ctx, W, 556);

  // The closing block stands on a fixed floor above the mosque ornament: the
  // same positions on every card, with or without a sender. The names list is
  // what adapts when it would reach into it.
  const yClosing = 1442, yDivider = 1502, ySenderLine = 1562, yCredit = 1606, yLinkLine = 1656;
  const namesBottom = yClosing - 59;

  const cy = 1040;
  const LH = 1.26;
  // the display face for the name: Amiri Bold, the site's own face, so the card
  // sits in the same visual family as the rest of the site and the reels
  const nameFont = opt.fontFamily || FONT_AR;
  const nameWeight = opt.nameWeight || 700;
  // letter and word spacing are tuned per font so every face reads at the same weight
  ctx.letterSpacing = `${opt.tracking || 0}px`;
  ctx.wordSpacing = `${opt.wordSpacing || 0}px`;
  const maxW = names.length > 1 ? W - 320 : W - 250;
  const lines = [];
  if (names.length === 1) {
    const one = fitNames(ctx, names[0], {
      maxW, maxH: 640, maxLines: 1, maxSize: opt.maxNameSize || 268, minSize: 56, preferSingle: true, font: nameFont, weight: nameWeight,
    });
    lines.push({ text: names[0], size: one.size, lh: one.size * LH });
  } else if (names.length > 1) {
    // One name per line, and never split inside a name. A name that is much longer
    // than the rest shrinks on its own instead of dragging the whole block down.
    const maxSize = opt.maxNameSize || (names.length <= 4 ? 190 : 150), minSize = 40;
    const fits = names.map((n) => {
      let s = maxSize;
      while (s > minSize) {
        ctx.font = `${nameWeight} ${s}px ${nameFont}`;
        if (ctx.measureText(n).width <= maxW) break;
        s -= 2;
      }
      return s;
    });
    // one size for every name, set by the longest name in the list
    let base = Math.min(...fits);
    let sizes = fits.map(() => base);
    const blockH = () => sizes.reduce((a, s) => a + s * LH, 0);
    const capH = Math.min(700, (namesBottom - cy) * 2);
    if (blockH() > capH) {
      const k = capH / blockH();
      sizes = sizes.map((s) => Math.max(minSize, s * k));
    }
    names.forEach((n, i) => lines.push({ text: n, size: sizes[i], lh: sizes[i] * LH }));
  }
  const totalH = lines.length ? lines.reduce((a, l) => a + l.lh, 0) : 110;

  if (theme === 'arabesque') {
    const top = cy - Math.max(totalH / 2 + 175, 320);
    const bottom = Math.min(cy + totalH / 2 + 120, 1420);
    archPanel(ctx, W, top, bottom, W * 0.395);
  }

  if (lines.length) {
    let y = cy - totalH / 2;
    const grad = ink ? foilFrom(ctx, 0, cy - totalH / 2, 0, cy + totalH / 2, ink.foil) : foil(ctx, 0, cy - totalH / 2, 0, cy + totalH / 2);
    for (const line of lines) {
      const ly = y + line.lh / 2;
      ctx.font = `${nameWeight} ${line.size}px ${nameFont}`;
      // deep shadow for lift
      ctx.save();
      ctx.shadowColor = ink ? ink.glowStrong : 'rgba(0,0,0,0.60)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = ink ? ink.under : 'rgba(9,26,20,0.55)';
      ctx.fillText(line.text, W / 2, ly);
      ctx.restore();
      // foil face
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = grad;
      ctx.fillText(line.text, W / 2, ly);
      ctx.restore();
      // crisp rim so the letters read as metal
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = ink ? ink.rim : 'rgba(255,247,214,0.38)';
      ctx.lineWidth = Math.max(1, line.size * 0.008);
      ctx.strokeText(line.text, W / 2, ly);
      ctx.restore();
      y += line.lh;
    }
  } else {
    ctx.fillStyle = 'rgba(253,243,215,0.55)';
    ctx.font = `500 40px ${FONT_UI}`;
    ctx.fillText('اكتب الاسم هنا', W / 2, cy);
  }
  ctx.letterSpacing = '0px';
  ctx.wordSpacing = '0px';

  // closing wish, then the sender slot, then the site credit and the link
  ctx.fillStyle = ink ? ink.body : 'rgba(253,243,215,0.88)';
  ctx.font = `500 38px ${FONT_UI}`;
  ctx.fillText(opt.closing || 'تقبّل الله منا ومنكم صالح الأعمال', W / 2, yClosing);

  // who the card is from: a personal signature above the site credit. A sender
  // that is the brand itself replaces the site credit instead of printing twice.
  const sender = String(opt.from || '').trim().replace(/\s+/g, ' ').replace(/^من\s+/, '');
  const senderIsBrand = /^(موقع\s+)?رمضان\s+كريم$/.test(sender);
  if (sender) {
    const line = 'من ' + sender;
    let s = 30;
    ctx.font = `700 ${s}px ${FONT_AR}`;
    while (s > 20 && ctx.measureText(line).width > W - 240) {
      s -= 1;
      ctx.font = `700 ${s}px ${FONT_AR}`;
    }
    ctx.save();
    ctx.shadowColor = ink ? ink.glow : 'rgba(246,200,96,0.35)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = ink ? ink.body : 'rgba(240,215,150,0.96)';
    ctx.fillText(line, W / 2, ySenderLine);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(W * 0.30, yDivider); ctx.lineTo(W * 0.44, yDivider);
  ctx.moveTo(W * 0.56, yDivider); ctx.lineTo(W * 0.70, yDivider);
  ctx.stroke();
  ctx.restore();
  for (const sgn of [-1, 1]) star8(ctx, W / 2 + sgn * W * 0.13, yDivider, 11, 0, GOLD, 0.7, 1.3);
  // eight-point seal, stamped in the middle of the divider under the name
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(W / 2, yDivider, 27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  star8(ctx, W / 2, yDivider, 16, 0, GOLD, 0.9, 1.6);

  if (!senderIsBrand) {
    ctx.fillStyle = ink ? ink.quiet : 'rgba(253,243,215,0.72)';
    ctx.font = `500 26px ${FONT_UI}`;
    ctx.fillText('من موقع رمضان كريم', W / 2, yCredit);
  }

  ctx.save();
  ctx.direction = 'ltr';
  ctx.fillStyle = ink ? ink.hero : GOLD;
  ctx.font = `700 36px ${FONT_NUM}`;
  // when the sender is the brand the credit slot is free, so the link takes it
  // instead of leaving a hole under the divider. Ten pixels lower than the exact
  // slot keeps a clear gap under the sender line.
  ctx.fillText(link, W / 2, senderIsBrand ? yCredit + 10 : yLinkLine);
  ctx.restore();

  if (bg !== 'masjid') mosqueBase(ctx, W, H);

  ctx.restore();
}

// Fonts + logo must be ready before the first draw or the card falls back to a system font.
export async function loadCardAssets(logoUrl) {
  const logo = new Image();
  logo.decoding = 'async';
  logo.src = logoUrl;
  const logoReady = new Promise((res) => { logo.onload = res; logo.onerror = res; });
  try {
    await Promise.all([
      logoReady,
      document.fonts.load(`700 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`400 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`500 40px ${FONT_UI}`, 'رمضان كريم'),
      document.fonts.load(`700 40px ${FONT_NUM}`, '0123456789'),
    ]);
  } catch { /* system fonts are the fallback */ }
  try { await document.fonts.ready; } catch { /* ignore */ }
  return { logo };
}
