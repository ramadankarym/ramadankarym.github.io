// Ramadan greeting card: 1080x1920 story card drawn on a canvas, fully in the browser.
// Backgrounds, Arabic text layout, the logo stamp and the printed site link all live here so
// the page and any offline preview render the exact same card.

// Every background declares the vertical band its artwork leaves free for the names,
// as fractions of the card height: [top, bottom]. The name block is centred in that band,
// so a new template only needs its zone, never a hand-tuned offset.
export const BACKGROUNDS = [
  { id: 'fanous', label: 'فانوس', zone: [0.315, 0.735], theme: 'khayamiya' },
  { id: 'hilal', label: 'هلال', zone: [0.315, 0.735], theme: 'minimal' },
  { id: 'masjid', label: 'مسجد', zone: [0.315, 0.705], theme: 'arabesque', ownBase: true },
  { id: 'najma', label: 'نجمة', zone: [0.315, 0.735], theme: 'minimal' },
  { id: 'citadel', label: 'القلعة', zone: [0.315, 0.675], theme: 'minimal', ownBase: true },
  { id: 'minarets', label: 'مآذن القاهرة', zone: [0.315, 0.685], theme: 'minimal', ownBase: true },
  { id: 'khayamiya', label: 'خيامية', zone: [0.325, 0.725], theme: 'khayamiya' },
  { id: 'mashrabiya', label: 'مشربية', zone: [0.325, 0.725], theme: 'arabesque' },
  { id: 'gate', label: 'بوابة القاهرة', zone: [0.315, 0.655], theme: 'minimal', ownBase: true },
  { id: 'qandeel', label: 'قناديل', zone: [0.345, 0.735], theme: 'minimal', ownBase: true },
  { id: 'medallion', label: 'ميدالية', zone: [0.335, 0.725], theme: 'arabesque' },
  { id: 'nile', label: 'هلال النيل', zone: [0.315, 0.655], theme: 'minimal', ownBase: true },
];

const ZONE_BY_ID = Object.fromEntries(BACKGROUNDS.map((b) => [b.id, b.zone]));
const THEME_BY_ID = Object.fromEntries(BACKGROUNDS.map((b) => [b.id, b.theme || 'khayamiya']));
const OWN_BASE = new Set(BACKGROUNDS.filter((b) => b.ownBase).map((b) => b.id));
const DEFAULT_ZONE = [0.315, 0.725];
function zoneFor(id) { return ZONE_BY_ID[id] || DEFAULT_ZONE; }
function themeFor(id) { return THEME_BY_ID[id] || 'khayamiya'; }
function ownBase(id) { return OWN_BASE.has(id); }

export const GOLD = '#f6c860';
const GOLD_DEEP = '#d9a93f';
const GOLD_SOFT = '#f0d796';
const CREAM = '#fdf3d7';
const NIGHT = '#04120e';
const FONT_AR = 'Amiri, serif';
const FONT_BRAND = 'Lalezar, Amiri, serif';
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
    { x: W * 0.150, y: H * 0.060, s: 0.86, a: 1 },
    { x: W * 0.850, y: H * 0.098, s: 0.78, a: 1 },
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

// The selected hero artwork is the only source for the card's display crescent.
const CRESCENT_URL = new URL('../brand/assets/crescent/crescent.svg', import.meta.url).href;
let crescentImage = null, crescentReady = null;
function loadCrescent() {
  if (!crescentReady) crescentReady = new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => { crescentImage = image; resolve(); };
    image.onerror = resolve;
    image.src = CRESCENT_URL;
  });
  return crescentReady;
}
function paintCrescent(ctx, cx, cy, r) {
  if (!crescentImage) return;
  // The visible circle is centered on (94, 100), radius 62, in a 200-unit box.
  const k = r / 62;
  ctx.drawImage(crescentImage, cx - 94 * k, cy - 100 * k, 200 * k, 200 * k);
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
  paintCrescent(ctx, cx, cy, R);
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
  minaret(W * 0.10, 40 * k, 198 * k);
  dome(W * 0.26, 180 * k, 150 * k);
  dome(W * 0.46, 240 * k, 196 * k);
  minaret(W * 0.62, 44 * k, 232 * k);
  dome(W * 0.78, 175 * k, 142 * k);
  minaret(W * 0.92, 38 * k, 186 * k);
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


// ---------- parts shared by the card's own scene set ----------
function skyFill(ctx, W, H, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const st of stops) g.addColorStop(st[0], st[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function glowBall(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  g.addColorStop(0.5, 'rgba(' + rgb + ',' + (a * 0.32) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function moonDisc(ctx, x, y, r) {
  glowBall(ctx, x, y, r * 3.2, '255,226,160', 0.22);
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.36, r * 0.08, x, y, r);
  g.addColorStop(0, '#fffaea');
  g.addColorStop(0.55, '#ffe8b2');
  g.addColorStop(1, '#e6c078');
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Slim Mamluk minaret: square shaft, two balconies, a ribbed cap and a crescent finial.
function minaretSil(ctx, x, baseY, h, w, fill, rim) {
  const half = w / 2;
  const cap = baseY - h * 0.985;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - half, baseY);
  ctx.lineTo(x - half, baseY - h * 0.60);
  ctx.lineTo(x - half * 2.0, baseY - h * 0.60);
  ctx.lineTo(x - half * 2.0, baseY - h * 0.638);
  ctx.lineTo(x - half * 0.66, baseY - h * 0.648);
  ctx.lineTo(x - half * 0.66, baseY - h * 0.855);
  ctx.lineTo(x - half * 1.28, baseY - h * 0.858);
  ctx.lineTo(x - half * 1.28, baseY - h * 0.888);
  ctx.lineTo(x - half * 0.54, baseY - h * 0.893);
  ctx.lineTo(x, cap);
  ctx.lineTo(x + half * 0.54, baseY - h * 0.893);
  ctx.lineTo(x + half * 1.28, baseY - h * 0.888);
  ctx.lineTo(x + half * 1.28, baseY - h * 0.858);
  ctx.lineTo(x + half * 0.66, baseY - h * 0.855);
  ctx.lineTo(x + half * 0.66, baseY - h * 0.648);
  ctx.lineTo(x + half * 2.0, baseY - h * 0.638);
  ctx.lineTo(x + half * 2.0, baseY - h * 0.60);
  ctx.lineTo(x + half, baseY - h * 0.60);
  ctx.lineTo(x + half, baseY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1.4, w * 0.07);
    ctx.stroke();
  }
  ctx.restore();
  crescentMark(ctx, x, cap - h * 0.022, w * 0.46, 0.75);
}

// A dome on its drum, filled as a silhouette with an optional gold rim.
function domeSil(ctx, x, baseY, w, h, fill, rim) {
  const half = w / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - half, baseY);
  ctx.lineTo(x - half, baseY - h * 0.46);
  ctx.bezierCurveTo(x - half, baseY - h * 0.98, x + half, baseY - h * 0.98, x + half, baseY - h * 0.46);
  ctx.lineTo(x + half, baseY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1.4, w * 0.008);
    ctx.stroke();
  }
  ctx.restore();
}

// Turned-wood mashrabiya lattice: rows of small circles joined by diagonals.
function lattice(ctx, x, y, w, h, cell, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, cell * 0.055);
  const cols = Math.max(2, Math.round(w / cell));
  const rows = Math.max(2, Math.round(h / cell));
  const cw = w / cols, ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + cw * (c + 0.5), cy = y + ch * (r + 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cw, ch) * 0.17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + cw * c, y + ch * r);
      ctx.lineTo(x + cw * (c + 1), y + ch * (r + 1));
      ctx.moveTo(x + cw * (c + 1), y + ch * r);
      ctx.lineTo(x + cw * c, y + ch * (r + 1));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Eight-fold girih medallion: interlocking star rings.
function girih(ctx, cx, cy, R, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1.4, R * 0.008);
  for (const [rr, rot] of [[1, 0], [0.74, Math.PI / 8], [0.46, 0], [0.2, Math.PI / 8]]) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = rot + (i * Math.PI) / 8;
      const rad = i % 2 ? R * rr : R * rr * 0.78;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
    ctx.lineTo(cx + Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74);
    ctx.stroke();
  }
  ctx.restore();
}

function bgCitadel(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#03130f'], [0.40, '#0a2b22'], [0.76, '#0a231c'], [1, '#04140f']]);
  starField(ctx, W, H, 61, 90, H * 0.52);
  moonDisc(ctx, W * 0.755, H * 0.128, W * 0.058);
  glowBall(ctx, W * 0.5, H * 0.88, W * 0.95, '255,208,120', 0.26);
  const baseY = H * 0.985;
  const fill = 'rgba(3,12,9,0.97)', rim = 'rgba(246,200,96,0.58)';
  // the Muqattam hill the citadel stands on
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, baseY - 26 * k);
  ctx.quadraticCurveTo(W * 0.24, baseY - 58 * k, W * 0.44, baseY - 8 * k);
  ctx.lineTo(W * 0.58, baseY - 8 * k);
  ctx.quadraticCurveTo(W * 0.78, baseY - 58 * k, W, baseY - 26 * k);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2 * k;
  ctx.stroke();
  ctx.restore();
  // mosque of Muhammad Ali: two minarets, a wide dome and two half domes
  minaretSil(ctx, W * 0.185, baseY - 8 * k, H * 0.098, 20 * k, fill, rim);
  minaretSil(ctx, W * 0.815, baseY - 8 * k, H * 0.098, 20 * k, fill, rim);
  domeSil(ctx, W * 0.335, baseY - 6 * k, 116 * k, 66 * k, fill, rim);
  domeSil(ctx, W * 0.665, baseY - 6 * k, 116 * k, 66 * k, fill, rim);
  ctx.fillStyle = fill;
  ctx.fillRect(W * 0.28, baseY - 62 * k, W * 0.44, 62 * k);
  domeSil(ctx, W * 0.50, baseY - 58 * k, 214 * k, 104 * k, fill, rim);
  crescentMark(ctx, W * 0.50, baseY - 170 * k, 10 * k, 0.75);
}

function bgMinarets(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#02110d'], [0.45, '#0a2a21'], [0.8, '#08211a'], [1, '#04120e']]);
  starField(ctx, W, H, 83, 120, H * 0.6);
  glowBall(ctx, W * 0.30, H * 0.16, W * 0.55, '255,226,160', 0.10);
  glowBall(ctx, W * 0.5, H * 0.90, W * 0.85, '255,206,120', 0.26);
  const baseY = H - 6 * k;
  const fill = 'rgba(3,12,9,0.97)', rim = 'rgba(246,200,96,0.34)';
  // low rooftops
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, baseY - 40 * k);
  for (let i = 0; i < 9; i++) {
    const x = (W / 9) * i;
    const hh = (i % 3 === 0 ? 78 : i % 3 === 1 ? 54 : 66) * k;
    ctx.lineTo(x + 6 * k, baseY - hh);
    ctx.lineTo(x + W / 9 - 6 * k, baseY - hh);
    ctx.lineTo(x + W / 9 - 6 * k, baseY - 40 * k);
  }
  ctx.lineTo(W, baseY - 40 * k);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  minaretSil(ctx, W * 0.16, baseY, H * 0.112, 22 * k, fill, 'rgba(246,200,96,0.62)');
  minaretSil(ctx, W * 0.40, baseY - 22 * k, H * 0.130, 26 * k, fill, 'rgba(246,200,96,0.62)');
  minaretSil(ctx, W * 0.66, baseY, H * 0.104, 21 * k, fill, 'rgba(246,200,96,0.62)');
  minaretSil(ctx, W * 0.88, baseY - 14 * k, H * 0.094, 19 * k, fill, 'rgba(246,200,96,0.62)');
}

function bgKhayamiya(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#061c16'], [0.5, '#08251d'], [1, '#051a14']]);
  // appliqué field: a large eight-point star lattice, very low contrast
  const step = Math.round(W * 0.17);
  for (let y = -step; y < H + step; y += step) {
    for (let x = -step; x < W + step; x += step) {
      eightStar(ctx, x + (Math.round(y / step) % 2 ? step / 2 : 0), y, step * 0.30, GOLD, 0.10, 2);
    }
  }
  girih(ctx, W / 2, H * 0.52, W * 0.40, 0.07);
  // the tent panel the names sit on
  ctx.save();
  ctx.fillStyle = 'rgba(4,18,14,0.42)';
  ctx.beginPath();
  ctx.roundRect(96 * k, 372 * k, W - 192 * k, H - 712 * k, 22 * k);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.40)';
  ctx.lineWidth = 2.2 * k;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,200,96,0.20)';
  ctx.lineWidth = 1.2 * k;
  ctx.beginPath();
  ctx.roundRect(112 * k, 388 * k, W - 224 * k, H - 744 * k, 16 * k);
  ctx.stroke();
  ctx.restore();
  // stitched border bands, top and bottom, in the Khayamiya manner
  for (const [y0, dir] of [[300 * k, 1], [H - 150 * k, -1]]) {
    const bandH = 74 * k;
    ctx.save();
    ctx.fillStyle = 'rgba(246,200,96,0.10)';
    ctx.fillRect(0, dir > 0 ? y0 : y0 - bandH, W, bandH);
    ctx.strokeStyle = 'rgba(246,200,96,0.45)';
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(0, dir > 0 ? y0 : y0 - bandH);
    ctx.lineTo(W, dir > 0 ? y0 : y0 - bandH);
    ctx.moveTo(0, dir > 0 ? y0 + bandH : y0);
    ctx.lineTo(W, dir > 0 ? y0 + bandH : y0);
    ctx.stroke();
    const unit = 96 * k;
    for (let x = unit * 0.5; x < W; x += unit) {
      ctx.beginPath();
      ctx.moveTo(x - unit * 0.32, dir > 0 ? y0 + bandH : y0 - bandH);
      ctx.lineTo(x, dir > 0 ? y0 : y0);
      ctx.lineTo(x + unit * 0.32, dir > 0 ? y0 + bandH : y0 - bandH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(246,200,96,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(246,200,96,0.40)';
      ctx.lineWidth = 1.6 * k;
      ctx.stroke();
    }
    ctx.restore();
  }
  // vertical side bands
  for (const x0 of [0, W - 52 * k]) {
    ctx.save();
    ctx.fillStyle = 'rgba(246,200,96,0.08)';
    ctx.fillRect(x0, 0, 52 * k, H);
    ctx.strokeStyle = 'rgba(246,200,96,0.30)';
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    ctx.moveTo(x0 + 52 * k, 0);
    ctx.lineTo(x0 + 52 * k, H);
    ctx.stroke();
    ctx.restore();
  }
}


function bgMashrabiya(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#03110d'], [0.5, '#071e18'], [1, '#04130f']]);
  // the wall the window is set into
  ctx.save();
  ctx.fillStyle = 'rgba(9,36,29,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const ax = W / 2, top = H * 0.235, bot = H * 0.80, hw = W * 0.335;
  const arch = (pad) => {
    ctx.beginPath();
    ctx.moveTo(ax - hw + pad, bot - pad);
    ctx.lineTo(ax - hw + pad, top + 260 * k);
    ctx.bezierCurveTo(ax - hw + pad, top + 90 * k, ax - 150 * k, top + pad, ax, top - 40 * k + pad);
    ctx.bezierCurveTo(ax + 150 * k, top + pad, ax + hw - pad, top + 90 * k, ax + hw - pad, top + 260 * k);
    ctx.lineTo(ax + hw - pad, bot - pad);
    ctx.closePath();
  };
  // dark interior behind the lattice
  ctx.save();
  arch(0);
  ctx.fillStyle = 'rgba(3,14,10,0.90)';
  ctx.fill();
  ctx.clip();
  lattice(ctx, ax - hw, top - 40 * k, hw * 2, bot - top + 40 * k, 58 * k, GOLD, 0.20);
  // a soft dark pool in the middle so the names read cleanly over the woodwork
  const pool = ctx.createRadialGradient(ax, H * 0.52, 0, ax, H * 0.52, W * 0.66);
  pool.addColorStop(0, 'rgba(3,14,10,0.80)');
  pool.addColorStop(1, 'rgba(3,14,10,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // frame: two gold outlines, the outer one heavier
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.62)';
  ctx.lineWidth = 4 * k;
  arch(0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,200,96,0.26)';
  ctx.lineWidth = 1.6 * k;
  arch(18 * k);
  ctx.stroke();
  ctx.restore();
}

function bgGate(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#02110d'], [0.42, '#0a2a21'], [0.72, '#0a251d'], [1, '#04130f']]);
  starField(ctx, W, H, 97, 100, H * 0.5);
  moonDisc(ctx, W * 0.72, H * 0.105, W * 0.045);
  glowBall(ctx, W * 0.5, H * 0.82, W * 0.9, '246,200,96', 0.10);
  const baseY = H - 4 * k;
  const fill = 'rgba(3,12,9,0.97)', rim = 'rgba(246,200,96,0.40)';
  // the gate: two round towers flanking a tall pointed arch
  const tw = 112 * k, th = 208 * k, cx = W / 2;
  ctx.save();
  ctx.fillStyle = fill;
  for (const sgn of [-1, 1]) {
    const tx = cx + sgn * 250 * k;
    ctx.beginPath();
    ctx.moveTo(tx - tw / 2, baseY);
    ctx.lineTo(tx - tw / 2, baseY - th);
    ctx.quadraticCurveTo(tx, baseY - th - tw * 0.62, tx + tw / 2, baseY - th);
    ctx.lineTo(tx + tw / 2, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2 * k;
    ctx.stroke();
  }
  // curtain wall with crenellations
  ctx.beginPath();
  ctx.moveTo(cx - 250 * k, baseY);
  ctx.lineTo(cx - 250 * k, baseY - th * 0.72);
  for (let i = 0; i < 6; i++) {
    const x = cx - 250 * k + i * (500 * k / 6);
    ctx.lineTo(x + 12 * k, baseY - th * 0.72 - 26 * k);
    ctx.lineTo(x + 500 * k / 6 - 12 * k, baseY - th * 0.72 - 26 * k);
    ctx.lineTo(x + 500 * k / 6 - 12 * k, baseY - th * 0.72);
  }
  ctx.lineTo(cx + 250 * k, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2 * k;
  ctx.stroke();
  // the arch opening, cut back to the night
  ctx.beginPath();
  ctx.moveTo(cx - 84 * k, baseY);
  ctx.lineTo(cx - 84 * k, baseY - 146 * k);
  ctx.bezierCurveTo(cx - 84 * k, baseY - 208 * k, cx + 84 * k, baseY - 208 * k, cx + 84 * k, baseY - 146 * k);
  ctx.lineTo(cx + 84 * k, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(2,9,7,0.98)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.55)';
  ctx.lineWidth = 2.6 * k;
  ctx.stroke();
  ctx.restore();
  // ground
  ctx.fillStyle = fill;
  ctx.fillRect(0, baseY, W, H - baseY);
}


// A mosque lamp: flared neck, bellied glass, a chain up out of frame.
function qandeel(ctx, x, topY, w, alpha) {
  const h = w * 2.05;
  const cy = topY + h * 0.60;
  glowBall(ctx, x, cy, w * 1.9, '255,206,110', 0.20 * alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(228,199,131,0.7)';
  ctx.lineWidth = Math.max(1.6, w * 0.018);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, topY + w * 0.16);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.ellipse(x, topY + w * 0.22, w * 0.20, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.moveTo(x - w * 0.16, topY + w * 0.26);
  ctx.bezierCurveTo(x - w * 0.62, topY + h * 0.28, x - w * 0.56, topY + h * 0.70, x - w * 0.16, topY + h * 0.86);
  ctx.lineTo(x + w * 0.16, topY + h * 0.86);
  ctx.bezierCurveTo(x + w * 0.56, topY + h * 0.70, x + w * 0.62, topY + h * 0.28, x + w * 0.16, topY + w * 0.26);
  ctx.closePath();
  const glass = ctx.createLinearGradient(x, topY, x, topY + h);
  glass.addColorStop(0, 'rgba(255,236,178,0.85)');
  glass.addColorStop(0.55, 'rgba(246,200,96,0.55)');
  glass.addColorStop(1, 'rgba(255,226,150,0.35)');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.stroke();
  // foot
  ctx.beginPath();
  ctx.moveTo(x - w * 0.26, topY + h * 0.86);
  ctx.lineTo(x + w * 0.26, topY + h * 0.86);
  ctx.lineTo(x + w * 0.16, topY + h * 0.96);
  ctx.lineTo(x - w * 0.16, topY + h * 0.96);
  ctx.closePath();
  ctx.fillStyle = '#0d3a2c';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1.6, w * 0.022);
  ctx.stroke();
  ctx.restore();
}

function bgQandeel(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#02100c'], [0.40, '#082219'], [1, '#04140f']]);
  starField(ctx, W, H, 53, 70, H * 0.40);
  const row = [
    { x: 0.075, y: 0.010, s: 0.72 },
    { x: 0.215, y: 0.055, s: 0.56 },
    { x: 0.375, y: 0.022, s: 0.64 },
    { x: 0.625, y: 0.022, s: 0.64 },
    { x: 0.785, y: 0.055, s: 0.56 },
    { x: 0.925, y: 0.010, s: 0.72 },
  ];
  for (const L of row) fanous(ctx, W * L.x, H * L.y, 150 * L.s * k, 1, 0);
  ctx.save();
  ctx.fillStyle = 'rgba(4,18,14,0.88)';
  ctx.fillRect(0, H - 128 * k, W, 128 * k);
  ctx.strokeStyle = 'rgba(246,200,96,0.34)';
  ctx.lineWidth = 1.8 * k;
  ctx.beginPath();
  ctx.moveTo(0, H - 128 * k);
  ctx.lineTo(W, H - 128 * k);
  ctx.stroke();
  const unit = 84 * k;
  for (let x = unit * 0.5; x < W; x += unit) {
    star8(ctx, x, H - 86 * k, 15 * k, 0, GOLD, 0.5, 1.4 * k);
  }
  ctx.restore();
}

function bgMedallion(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  skyFill(ctx, W, H, [[0, '#04150f'], [0.5, '#0a2a21'], [1, '#04140f']]);
  glowBall(ctx, W / 2, H * 0.50, W * 0.72, '246,200,96', 0.13);
  // a big eight-fold medallion sitting behind the names
  girih(ctx, W / 2, H * 0.50, W * 0.40, 0.22);
  girih(ctx, W / 2, H * 0.50, W * 0.27, 0.14);
  star8(ctx, W / 2, H * 0.50, W * 0.105, 0, GOLD, 0.10, 2.2 * k, true);
  // radiating hairlines
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.10)';
  ctx.lineWidth = 1.4 * k;
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * W * 0.30, H * 0.50 + Math.sin(a) * W * 0.30);
    ctx.lineTo(W / 2 + Math.cos(a) * W * 0.52, H * 0.50 + Math.sin(a) * W * 0.52);
    ctx.stroke();
  }
  ctx.restore();
  starField(ctx, W, H, 71, 70, H * 0.30);
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    arabesqueCorner(ctx, x, y, x ? -1 : 1, y ? -1 : 1, 240 * k);
  }
}

function bgNile(ctx, W, H) {
  const k = Math.min(W / 1080, H / 1920);
  const waterTop = H * 0.875;
  skyFill(ctx, W, H, [[0, '#03120e'], [0.42, '#0b2c23'], [0.62, '#154335'], [0.685, '#2a5b45'], [1, '#03120e']]);
  starField(ctx, W, H, 37, 95, H * 0.52);
  // crescent moon over the river
  const cx = W * 0.30, cy = H * 0.135, R = W * 0.072;
  paintCrescent(ctx, cx, cy, R);
  // the water
  const water = ctx.createLinearGradient(0, waterTop, 0, H);
  water.addColorStop(0, 'rgba(18,58,45,0.98)');
  water.addColorStop(0.5, 'rgba(8,32,25,0.99)');
  water.addColorStop(1, 'rgba(3,14,10,1)');
  ctx.fillStyle = water;
  ctx.fillRect(0, waterTop, W, H - waterTop);
  ctx.strokeStyle = 'rgba(246,200,96,0.28)';
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(0, waterTop);
  ctx.lineTo(W, waterTop);
  ctx.stroke();
  // moon path on the water
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const y = waterTop + 16 * k + i * 26 * k;
    const w = (60 + i * 12) * k;
    ctx.globalAlpha = 0.16 - i * 0.005;
    ctx.fillStyle = '#ffe7ae';
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(i * 1.7) * 30 * k, y, w, 4.4 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // a felucca with its lateen sail, riding at the horizon
  ctx.save();
  const fx = W * 0.865, fy = waterTop + 20 * k;
  ctx.fillStyle = 'rgba(3,12,9,0.95)';
  ctx.beginPath();
  ctx.moveTo(fx - 86 * k, fy);
  ctx.quadraticCurveTo(fx, fy + 36 * k, fx + 92 * k, fy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.55)';
  ctx.lineWidth = 2 * k;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 6 * k, fy);
  ctx.lineTo(fx - 6 * k, fy - 176 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 4 * k, fy - 172 * k);
  ctx.quadraticCurveTo(fx + 92 * k, fy - 120 * k, fx + 68 * k, fy - 14 * k);
  ctx.lineTo(fx - 4 * k, fy - 14 * k);
  ctx.closePath();
  ctx.fillStyle = 'rgba(246,200,96,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.60)';
  ctx.stroke();
  ctx.restore();
  // reeds at the near bank
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.20)';
  ctx.lineWidth = 2 * k;
  for (let i = 0; i < 26; i++) {
    const x = (W / 26) * i + 8 * k;
    const hh = (70 + ((i * 37) % 90)) * k;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + 14 * k, H - hh * 0.6, x + 8 * k, H - hh);
    ctx.stroke();
  }
  ctx.restore();
}

const PAINTERS = { fanous: bgFanous, hilal: bgHilal, masjid: bgMasjid, najma: bgNajma,
  citadel: bgCitadel, minarets: bgMinarets, khayamiya: bgKhayamiya, mashrabiya: bgMashrabiya,
  gate: bgGate, qandeel: bgQandeel, medallion: bgMedallion, nile: bgNile };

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

// One uniform type size for the whole list, laid out in one or two centred columns and
// packed on its real ink rather than the font's line box, so the names read as one block.
// The size is the largest that fits every name at once: no per-name shrinking.
function layoutNames(ctx, names, o) {
  const padX = 108;
  const availW = o.W - padX * 2;
  const availH = Math.max(80, o.bottom - o.top);
  if (!names.length) return { lines: [], height: 0, size: 0 };

  const ink = (text, size) => {
    ctx.font = `${o.weight} ${size}px ${o.font}`;
    const m = ctx.measureText(text);
    const asc = m.actualBoundingBoxAscent || size * 0.72;
    const desc = m.actualBoundingBoxDescent || size * 0.22;
    return { w: m.width, asc, desc, h: asc + desc };
  };

  const measure = (size, cols) => {
    const colW = availW / cols;
    const rows = Math.ceil(names.length / cols);
    const gap = size * 0.30;
    let maxInk = 0, fits = true;
    for (const n of names) {
      const m = ink(n, size);
      if (m.w > colW - 26) fits = false;
      if (m.h > maxInk) maxInk = m.h;
    }
    const box = maxInk + gap;
    const height = rows * box - gap;
    return { fits: fits && height <= availH, rows, height, colW, box };
  };

  const maxSize = o.maxSize || (names.length === 1 ? 300 : names.length <= 4 ? 216 : 176);
  const minSize = 34;
  const colsList = names.length === 1 ? [1] : names.length >= 5 ? [2, 1] : [1];
  let best = null;
  for (const cols of colsList) {
    for (let size = Math.round(maxSize); size >= minSize; size -= 2) {
      const m = measure(size, cols);
      if (m.fits) {
        if (!best || size > best.size) best = { size, cols, rows: m.rows, height: m.height, colW: m.colW, box: m.box };
        break;
      }
    }
  }
  if (!best) {
    const cols = names.length >= 5 ? 2 : 1;
    const m = measure(minSize, cols);
    best = { size: minSize, cols, rows: m.rows, height: Math.min(m.height, availH), colW: m.colW, box: m.box };
  }

  const size = best.size, cols = best.cols, colW = best.colW, box = best.box;
  const top = o.top + (availH - best.height) / 2;
  const lines = names.map((n, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const m = ink(n, size);
    const rowCentre = top + row * box + box / 2;
    return {
      text: n, size, asc: m.asc, desc: m.desc,
      // columns fill from the right, the way the list is read
      x: o.W - padX - colW * (col + 0.5),
      // baseline placed so the letters themselves, not the font box, sit on the row centre
      y: rowCentre + (m.asc - m.desc) / 2,
    };
  });
  return { lines, size, cols, rows: best.rows, height: best.height };
}

// ---------- alternative name treatments (offered to the owner for the card) ----------
function nameInk(ctx, text, size, weight, font) {
  ctx.font = `${weight} ${size}px ${font}`;
  const m = ctx.measureText(text);
  const asc = m.actualBoundingBoxAscent || size * 0.72;
  const desc = m.actualBoundingBoxDescent || size * 0.22;
  return { w: m.width, asc, desc, h: asc + desc };
}

function fitBlock(ctx, names, o) {
  const cols = o.cols;
  const colW = o.availW / cols;
  for (let size = Math.round(o.maxSize); size >= o.minSize; size -= 2) {
    let maxInk = 0, fits = true;
    for (const n of names) {
      const k = nameInk(ctx, n, size, o.weight, o.font);
      if (k.w > colW - 24) fits = false;
      if (k.h > maxInk) maxInk = k.h;
    }
    const gap = size * o.gapRatio;
    const box = maxInk + gap;
    const rows = Math.ceil(names.length / cols);
    const height = rows * box - gap;
    if (fits && height <= o.availH) return { size, box, gap, height, colW, rows };
  }
  const size = o.minSize;
  let maxInk = 0;
  for (const n of names) maxInk = Math.max(maxInk, nameInk(ctx, n, size, o.weight, o.font).h);
  const gap = size * o.gapRatio;
  const box = maxInk + gap;
  const rows = Math.ceil(names.length / cols);
  return { size, box, gap, height: rows * box - gap, colW, rows };
}

// One flat gold tone, a light shadow, no foil: the quiet treatment.
function paintQuiet(ctx, text, x, y, size) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#e8cb90';
  ctx.font = ctx.font;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function paintFoilName(ctx, text, x, y, asc, desc) {
  const grad = foil(ctx, 0, y - asc, 0, y + desc);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(9,26,20,0.5)';
  ctx.fillText(text, x, y);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = grad;
  ctx.fillText(text, x, y);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = 'rgba(255,247,214,0.35)';
  ctx.lineWidth = Math.max(1, 1.6);
  ctx.strokeText(text, x, y);
  ctx.restore();
}

function sepDiamond(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.72, y);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.72, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A: elegant and quiet — Amiri regular, smaller, even rhythm, a diamond between names.
function namesQuiet(ctx, W, names, band, font) {
  const availW = W - 260, availH = (band.bottom - band.top) * 0.88;
  const m = fitBlock(ctx, names, { availW, availH, cols: 1, maxSize: 152, minSize: 34, gapRatio: 0.30, weight: 400, font });
  const top = band.top + (band.bottom - band.top - m.height) / 2;
  // a soft, edgeless veil so a thin regular face stays legible on a busy cloth
  const R = m.height / 2 + 110;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, 'rgba(3,16,12,0.46)');
  g.addColorStop(0.62, 'rgba(3,16,12,0.32)');
  g.addColorStop(1, 'rgba(3,16,12,0)');
  ctx.save();
  ctx.translate(W / 2, top + m.height / 2);
  ctx.scale(0.66, 1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  let y = top;
  names.forEach((n, i) => {
    const k = nameInk(ctx, n, m.size, 400, font);
    const cy = y + m.box / 2;
    ctx.font = `400 ${m.size}px ${font}`;
    paintQuiet(ctx, n, W / 2, cy + (k.asc - k.desc) / 2, m.size);
    if (i < names.length - 1) sepDiamond(ctx, W / 2, cy + m.box / 2, m.size * 0.075, 0.55);
    y += m.box;
  });
  ctx.textBaseline = 'middle';
}

// B: ornamental panel — the names sit inside a quiet inner panel with arabesque corners.
function namesPanel(ctx, W, names, band, font) {
  const padTop = 54, padBot = 54, padX = 78;
  const px = 128, pw = W - 256;
  const ph = band.bottom - band.top;
  const py = band.top - 14;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 26);
  ctx.fillStyle = 'rgba(4,18,14,0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,200,96,0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(px + 14, py + 14, pw - 28, ph - 28, 18);
  ctx.stroke();
  ctx.restore();
  for (const [cx, cy] of [[px + 30, py + 30], [px + pw - 30, py + 30], [px + 30, py + ph - 30], [px + pw - 30, py + ph - 30]]) {
    star8(ctx, cx, cy, 13, 0, GOLD, 0.6, 1.4);
  }
  const availW = pw - padX * 2;
  const availH = ph - padTop - padBot;
  const m = fitBlock(ctx, names, { availW, availH, cols: 1, maxSize: 146, minSize: 32, gapRatio: 0.32, weight: 700, font });
  const top = py + padTop + (availH - m.height) / 2;
  ctx.textBaseline = 'alphabetic';
  let y = top;
  names.forEach((n, i) => {
    const k = nameInk(ctx, n, m.size, 700, font);
    const cy = y + m.box / 2;
    ctx.font = `700 ${m.size}px ${font}`;
    paintFoilName(ctx, n, W / 2, cy + (k.asc - k.desc) / 2, k.asc, k.desc);
    if (i < names.length - 1) star8(ctx, W / 2, cy + m.box / 2, m.size * 0.085, 0, GOLD, 0.5, 1.3);
    y += m.box;
  });
  ctx.textBaseline = 'middle';
}

// C: family grid — two or three columns, even gutters, one size, and rows that
// share the names out evenly so no card ends with one lonely name under a full row.
function gridCounts(n, cols) {
  const rows = Math.ceil(n / cols);
  const counts = [];
  for (let r = 0, left = n; r < rows; r++) {
    const k = Math.ceil(left / (rows - r));
    counts.push(k);
    left -= k;
  }
  return counts;
}

function namesGrid(ctx, W, names, band, font) {
  const n = names.length;
  const availW = W - 220, availH = (band.bottom - band.top) * 0.94;
  let best = null;
  for (const cols of [2, 3]) {
    const m = fitBlock(ctx, names, { availW, availH, cols, maxSize: 142, minSize: 34, gapRatio: 0.40, weight: 700, font });
    const counts = gridCounts(n, cols);
    // a row of one is what makes a family card look unfinished; never choose it
    if (n > 1 && Math.min.apply(null, counts) < 2) continue;
    if (!best || m.size > best.m.size) best = { m: m, cols: cols, counts: counts };
  }
  if (!best) {
    const cols = 3;
    const m = fitBlock(ctx, names, { availW, availH, cols, maxSize: 142, minSize: 34, gapRatio: 0.40, weight: 700, font });
    best = { m: m, cols: cols, counts: gridCounts(n, cols) };
  }
  const m = best.m, counts = best.counts;
  const top = band.top + (band.bottom - band.top - m.height) / 2;
  ctx.textBaseline = 'alphabetic';
  let i = 0;
  for (let r = 0; r < counts.length; r++) {
    const k = counts[r];
    const cy = top + r * m.box + m.box / 2;
    for (let j = 0; j < k; j++) {
      const nm = names[i++];
      const ink = nameInk(ctx, nm, m.size, 700, font);
      const x = W / 2 + ((k - 1) / 2 - j) * m.colW;
      ctx.font = `700 ${m.size}px ${font}`;
      paintFoilName(ctx, nm, x, cy + (ink.asc - ink.desc) / 2, ink.asc, ink.desc);
      if (j < k - 1) sepDiamond(ctx, x - m.colW / 2, cy, m.size * 0.028, 0.3);
    }
  }
  ctx.textBaseline = 'middle';
}

const NAME_STYLES = { A: namesQuiet, B: namesPanel, C: namesGrid };

// The card chooses the treatment from how many names it is given: the quiet
// list for a small family, the panel for a medium one, the grid once the list
// gets long. Nobody has to pick.
function nameStyleFor(count) {
  if (count <= 4) return 'A';
  if (count <= 6) return 'B';
  return 'C';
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
// One colour for the whole greeting: white or gold. The light behind the words is
// measured first, and a colour that would disappear on that light is swapped for the readable
// shade of the same family, so a card is never left with unreadable type.
const INK_FAMILIES = {
    white: { hero: [255, 253, 247], body: [255, 250, 238], quiet: [255, 245, 220] },
    gold: { hero: [246, 200, 96], body: [255, 226, 160], quiet: [255, 212, 135] },
};
const INK_FOIL = {
    white: ['#ffffff', '#f4f0e6', '#d6d1c3', '#ffffff', '#e6e1d4', '#bdb7a8', '#f7f4ec'],
    gold: ['#fff8dc', '#f2cd7c', '#c0913a', '#ffe9ab', '#dcae56', '#a9762a', '#e8c47a'],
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
// The chosen colour is kept; on artwork too bright for it a thin dark veil sits behind the
// words, just strong enough to reach a 4.5:1 contrast.
function cardInk(choice, bg) {
    if (!choice) return null;
    const name = ['white', 'gold'].indexOf(choice) >= 0 ? choice : 'gold';
    const fam = INK_FAMILIES[name];
    const heroLum = relLum(fam.hero);
    let alpha = 0;
    if (contrastRatio(heroLum, bg) < 4.5) {
        const target = (heroLum + 0.05) / 4.5 - 0.05;
        alpha = Math.abs(0.02 - bg) < 0.02 ? 0.6 : (target - bg) / (0.02 - bg);
    }
    const rgb = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
    return {
        key: name,
        hero: rgb(fam.hero, 1),
        body: rgb(fam.body, 0.94),
        quiet: rgb(fam.quiet, 0.84),
        glow: 'rgba(0, 0, 0, 0.45)',
        glowStrong: 'rgba(0, 0, 0, 0.5)',
        under: 'rgba(9, 26, 20, 0.55)',
        rim: 'rgba(255, 247, 214, 0.38)',
        veil: Math.max(0, Math.min(0.6, alpha)),
        foil: INK_FOIL[name],
    };
}

// A free greeting line, shared by every surface that draws a card or a reel: the
// visitor's own words, one weight, wrapped to the safe width and shrunk until it
// fits the lines allowed, so it never spills out of the frame or leaves a gap.
export function fitGreeting(ctx, text, o) {
  const maxW = o.maxW, maxLines = o.maxLines || 2;
  const maxSize = o.maxSize || 52, minSize = o.minSize || 26;
  const font = o.font || FONT_AR;
  let size = maxSize, lines = [];
  for (; size >= minSize; size -= 2) {
    ctx.font = `600 ${size}px ${font}`;
    lines = wrapText(ctx, text, maxW);
    if (lines.length <= maxLines) break;
  }
  if (size < minSize) size = minSize;
  ctx.font = `600 ${size}px ${font}`;
  lines = wrapText(ctx, text, maxW);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    lines[maxLines - 1] = last.replace(/\s+\S*$/, '') + '…';
  }
  return { lines, size };
}

export function drawCard(ctx, W, H, opt) {
  const names = (opt.names || []).filter(Boolean);
  const bg = opt.bg || 'fanous';
  const theme = THEMES.indexOf(opt.theme) >= 0 ? opt.theme : themeFor(bg);
  const link = opt.link || 'ramadankarym.github.io';
  const family = names.length > 1;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, W, H, bg);
  surfaceDepth(ctx, W, H);
  themeFrame(ctx, W, H, theme, bg);
  stampLogo(ctx, W, H, opt.logo);

  // Top and bottom plates: a soft dark wash under the logo/title and under the closing
  // lines, so every scene keeps the printed lines readable without hiding its artwork.
  const topPlate = ctx.createLinearGradient(0, 0, 0, H * 0.34);
  topPlate.addColorStop(0, 'rgba(3,12,9,0.62)');
  topPlate.addColorStop(0.55, 'rgba(3,12,9,0.30)');
  topPlate.addColorStop(1, 'rgba(3,12,9,0)');
  ctx.fillStyle = topPlate;
  ctx.fillRect(0, 0, W, H * 0.34);
  const botFade = ctx.createLinearGradient(0, H * 0.70, 0, H);
  botFade.addColorStop(0, 'rgba(3,12,9,0)');
  botFade.addColorStop(0.42, 'rgba(3,12,9,0.42)');
  botFade.addColorStop(0.74, 'rgba(3,12,9,0.70)');
  botFade.addColorStop(1, 'rgba(3,12,9,0.80)');
  ctx.fillStyle = botFade;
  ctx.fillRect(0, H * 0.70, W, H * 0.30);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  const ink = cardInk(opt.ink, backdropLuma(ctx, W, 330, 1370));

  // a thin dark veil behind the words, only as strong as the chosen colour needs
  if (ink && ink.veil > 0.02) {
    const veil = ctx.createLinearGradient(0, 330, 0, 1700);
    veil.addColorStop(0, 'rgba(3, 10, 8, 0)');
    veil.addColorStop(0.14, `rgba(3, 10, 8, ${ink.veil})`);
    veil.addColorStop(0.86, `rgba(3, 10, 8, ${ink.veil})`);
    veil.addColorStop(1, 'rgba(3, 10, 8, 0)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 330, W, 1370);
  }


  // title first, then the small date line, then the name as the hero
  ctx.save();
  ctx.shadowColor = ink ? ink.glow : 'rgba(246,200,96,0.40)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = ink ? ink.hero : GOLD;
  // the brand name is the mark itself: «رمضان» over «كريم» at 80% of it, centred on each other
  const wmTop = family ? 78 : 96;
  const wmY = 378;
  ctx.font = `400 ${wmTop}px ${FONT_BRAND}`;
  ctx.fillText('رمضان', W / 2, wmY);
  ctx.font = `400 ${wmTop * 0.8}px ${FONT_BRAND}`;
  ctx.fillText('كريم', W / 2, wmY + wmTop * 0.78);
  ctx.restore();

  ctx.fillStyle = ink ? ink.body : 'rgba(253,243,215,0.90)';
  ctx.font = `500 34px ${FONT_UI}`;
  ctx.fillText(opt.subtitle || 'رمضان ١٤٤٨ هـ · فبراير ٢٠٢٧', W / 2, 506);

  dividerOrnament(ctx, W, 566);

  // The closing block stands on a fixed floor above the mosque ornament: the
  // same positions on every card, with or without a sender. The names list is
  // what adapts when it would reach into it.
  const yClosing = 1442, yDivider = 1502, ySenderLine = 1562, yCredit = 1606, yLinkLine = 1656;
  const namesBottom = yClosing - 59;

  // the visitor's own greeting sits under the names, in its own reserved band
  const message = String(opt.message || '').trim().replace(/\s+/g, ' ');
  const msgBand = message ? 190 : 0;
  const msgTop = namesBottom - msgBand;

  // ---- names: one size for the whole list, one rhythm, centred in the template's free band ----
  // The display face for the name: Amiri Bold, the site's own face, so the card sits in the
  // same visual family as the rest of the site and the reels.
  const nameFont = opt.fontFamily || FONT_AR;
  const nameWeight = opt.nameWeight || 700;
  ctx.letterSpacing = `${opt.tracking || 0}px`;
  ctx.wordSpacing = `${opt.wordSpacing || 0}px`;
  const zone = zoneFor(bg);
  const bandTop = Math.max(zone[0] * H, 604);
  const bandBottom = Math.min(zone[1] * H, message ? msgTop - 26 : namesBottom - 6);
  const lay = layoutNames(ctx, names, {
    W, top: bandTop, bottom: bandBottom, font: nameFont, weight: nameWeight,
    maxSize: opt.maxNameSize,
  });
  const cy = (bandTop + bandBottom) / 2;
  const totalH = lay.height;
  const styleFn = NAME_STYLES[opt.nameStyle || nameStyleFor(names.length)];
  if (styleFn && names.length) styleFn(ctx, W, names, { top: bandTop, bottom: bandBottom }, nameFont);

  if (theme === 'arabesque' && lay.lines.length) {
    const top = cy - Math.max(totalH / 2 + 175, 320);
    const bottom = Math.min(cy + totalH / 2 + 120, 1420);
    archPanel(ctx, W, top, bottom, W * 0.395);
  }

  if (styleFn) {
    // drawn by the chosen treatment above
  } else if (lay.lines.length) {
    ctx.textBaseline = 'alphabetic';
    for (const line of lay.lines) {
      ctx.font = `${nameWeight} ${line.size}px ${nameFont}`;
      // the foil runs over each name's own box, so no name is brighter or duller than its neighbour
      const grad = ink ? foilFrom(ctx, 0, line.y - line.asc, 0, line.y + line.desc, ink.foil) : foil(ctx, 0, line.y - line.asc, 0, line.y + line.desc);
      ctx.save();
      ctx.shadowColor = ink ? ink.glowStrong : 'rgba(0,0,0,0.60)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = ink ? ink.under : 'rgba(9,26,20,0.55)';
      ctx.fillText(line.text, line.x, line.y);
      ctx.restore();
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = grad;
      ctx.fillText(line.text, line.x, line.y);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = ink ? ink.rim : 'rgba(255,247,214,0.38)';
      ctx.lineWidth = Math.max(1, line.size * 0.008);
      ctx.strokeText(line.text, line.x, line.y);
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
  } else {
    ctx.fillStyle = 'rgba(253,243,215,0.55)';
    ctx.font = `500 40px ${FONT_UI}`;
    ctx.fillText('اكتب الاسم هنا', W / 2, cy);
  }
  ctx.letterSpacing = '0px';
  ctx.wordSpacing = '0px';

  if (message) {
    const fit = fitGreeting(ctx, message, { maxW: W * 0.80, maxSize: 52, minSize: 26, maxLines: 2 });
    const lineH = fit.size * 1.34;
    const blockH = fit.lines.length * lineH;
    const startY = msgTop + (msgBand - blockH) / 2 + lineH / 2 - 4;
    ctx.textBaseline = 'middle';
    for (let i = 0; i < fit.lines.length; i++) {
      ctx.save();
      ctx.shadowColor = ink ? ink.glow : 'rgba(246,200,96,0.35)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = ink ? ink.body : 'rgba(253,243,215,0.92)';
      ctx.font = `600 ${fit.size}px ${FONT_AR}`;
      ctx.fillText(fit.lines[i], W / 2, startY + i * lineH);
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
  }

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
    if (senderIsBrand) {
      const mark = 'رمضان كريم';
      const prefix = `من ${sender.slice(0, -mark.length)}`;
      const prefixW = ctx.measureText(prefix).width;
      const senderFont = ctx.font;
      ctx.font = `400 ${s}px ${FONT_BRAND}`;
      const markW = ctx.measureText(mark).width;
      ctx.fillText(mark, (W - prefixW) / 2, ySenderLine);
      ctx.font = senderFont;
      ctx.fillText(prefix, (W + markW) / 2, ySenderLine);
    } else ctx.fillText(line, W / 2, ySenderLine);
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
    const creditLead = 'من موقع ';
    const wordmark = 'رمضان كريم';
    const leadW = ctx.measureText(creditLead).width;
    const creditFont = ctx.font;
    ctx.font = `400 26px ${FONT_BRAND}`;
    const markW = ctx.measureText(wordmark).width;
    ctx.fillText(wordmark, (W - leadW) / 2, yCredit);
    ctx.font = creditFont;
    ctx.fillText(creditLead, (W + markW) / 2, yCredit);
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
      loadCrescent(),
      document.fonts.load('400 96px Lalezar', 'رمضان كريم'),
      document.fonts.load(`700 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`400 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`500 40px ${FONT_UI}`, 'رمضان كريم'),
      document.fonts.load(`700 40px ${FONT_NUM}`, '0123456789'),
    ]);
  } catch { /* system fonts are the fallback */ }
  try { await document.fonts.ready; } catch { /* ignore */ }
  return { logo };
}
