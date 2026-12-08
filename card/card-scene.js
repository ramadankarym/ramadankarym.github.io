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
    { x: W * 0.118, y: H * 0.026, s: 1.05, a: 1 },
    { x: W * 0.882, y: H * 0.068, s: 0.94, a: 1 },
  ];
  const k = Math.min(W / 1080, H / 1920);
  for (const L of lanterns) fanous(ctx, L.x, L.y, 158 * L.s * k, L.a);
}

// One hanging fanous: chain, dome cap, glass body with three lit panes, foot.
function fanous(ctx, x, topY, w, alpha) {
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
  ctx.moveTo(x, 0);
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

  const cx = W * 0.205, cy = H * 0.108, R = W * 0.125;
  const halo = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 2.6);
  halo.addColorStop(0, 'rgba(255,222,150,0.26)');
  halo.addColorStop(1, 'rgba(255,222,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  const gold = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  gold.addColorStop(0, '#ffe9b0');
  gold.addColorStop(1, GOLD_DEEP);
  ctx.save();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.arc(cx + R * 0.44, cy - R * 0.16, R * 0.86, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 1.02, W * 0.92, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();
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
  let last = null;
  for (let size = opt.maxSize; size >= opt.minSize; size -= 2) {
    ctx.font = `700 ${size}px ${FONT_AR}`;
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
  const d = 148;
  const x = Math.round(W / 2 - d / 2), y = 168;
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

export function drawCard(ctx, W, H, opt) {
  const names = (opt.names || []).filter(Boolean);
  const bg = opt.bg || 'fanous';
  const link = opt.link || 'ramadankarym.github.io';

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, W, H, bg);
  drawFrame(ctx, W, H);
  stampLogo(ctx, W, H, opt.logo);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  // title
  ctx.save();
  ctx.shadowColor = 'rgba(246,200,96,0.45)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = GOLD;
  ctx.font = `700 104px ${FONT_AR}`;
  ctx.fillText('رمضان كريم', W / 2, 410);
  ctx.restore();

  // year line, Arabic-Indic numerals
  ctx.fillStyle = 'rgba(253,243,215,0.9)';
  ctx.font = `500 36px ${FONT_UI}`;
  ctx.fillText(opt.subtitle || 'رمضان ١٤٤٨ هـ · فبراير ٢٠٢٧', W / 2, 486);

  // ornament divider
  ctx.save();
  ctx.strokeStyle = 'rgba(246,200,96,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.30, 546); ctx.lineTo(W * 0.44, 546);
  ctx.moveTo(W * 0.56, 546); ctx.lineTo(W * 0.70, 546);
  ctx.stroke();
  ctx.restore();
  sparkle(ctx, W / 2, 546, 17, GOLD, 1);

  // greeting line above the names
  ctx.fillStyle = CREAM;
  ctx.font = `500 44px ${FONT_UI}`;
  ctx.fillText(opt.lead || 'كل عام وأنتم بخير', W / 2, 640);

  // names panel: sized to the names, and the panel plus the closing wish centred in the middle band
  const px = 92, pw = W - 184;
  const text = names.length ? names.join(' و ') : '';
  const fitted = text ? fitNames(ctx, text, {
    maxW: pw - 130,
    maxH: 520,
    maxLines: names.length > 1 ? 6 : 3,
    maxSize: names.length > 1 ? 120 : 205,
    minSize: 38,
  }) : null;
  const blockH = fitted ? fitted.lines.length * fitted.lh : 120;
  const ph = Math.max(names.length > 1 ? 460 : 560, Math.min(690, Math.round(blockH + 170)));
  const py = 706;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 44);
  ctx.fillStyle = 'rgba(4,18,14,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,200,96,0.34)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  if (fitted) {
    const totalH = fitted.lines.length * fitted.lh;
    let y = py + ph / 2 - totalH / 2 + fitted.lh / 2;
    const grad = ctx.createLinearGradient(0, py, 0, py + ph);
    grad.addColorStop(0, '#ffeeb8');
    grad.addColorStop(0.55, GOLD);
    grad.addColorStop(1, '#e2b45c');
    ctx.font = `700 ${fitted.size}px ${FONT_AR}`;
    for (const line of fitted.lines) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = grad;
      ctx.fillText(line, W / 2, y);
      ctx.restore();
      y += fitted.lh;
    }
  } else {
    ctx.fillStyle = 'rgba(253,243,215,0.55)';
    ctx.font = `500 40px ${FONT_UI}`;
    ctx.fillText('اكتب الاسم هنا', W / 2, py + ph / 2);
  }

  // closing wish, then the brand block follows it so the card never leaves a hole in the middle
  const closingY = py + ph + 92;
  ctx.fillStyle = 'rgba(253,243,215,0.92)';
  ctx.font = `500 40px ${FONT_UI}`;
  ctx.fillText(opt.closing || 'تقبّل الله منا ومنكم صالح الأعمال', W / 2, closingY);

  const brandY = Math.min(closingY + 132, 1610);
  sparkle(ctx, W / 2, brandY, 15, GOLD, 0.85);
  ctx.fillStyle = 'rgba(253,243,215,0.75)';
  ctx.font = `500 30px ${FONT_UI}`;
  ctx.fillText('من موقع رمضان كريم', W / 2, brandY + 82);

  ctx.save();
  ctx.direction = 'ltr';
  ctx.fillStyle = GOLD;
  ctx.font = `700 40px ${FONT_NUM}`;
  ctx.fillText(link, W / 2, brandY + 142);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(246,200,96,0.55)';
  ctx.font = `400 26px ${FONT_NUM}`;
  ctx.fillText('✦ ✦ ✦', W / 2, Math.min(brandY + 212, 1832));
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
      document.fonts.load(`700 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`400 100px ${FONT_AR}`, 'رمضان كريم'),
      document.fonts.load(`500 40px ${FONT_UI}`, 'رمضان كريم'),
      document.fonts.load(`700 40px ${FONT_NUM}`, '0123456789'),
    ]);
  } catch { /* system fonts are the fallback */ }
  try { await document.fonts.ready; } catch { /* ignore */ }
  return { logo };
}
