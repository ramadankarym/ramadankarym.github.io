/**
 * كارت الآية — صورة جاهزة للشير من آية واحدة.
 *
 * النص بييجي من نفس مصدر الصفحة (quran/XXX.json اللي بيتحمّل أصلًا لعرض السورة)،
 * فمفيش نص مكتوب بالإيد ولا نسخة تانية من المصحف.
 *
 * الرسم كله على canvas: مفيش مكتبة خارجية. الخط 'Amiri Quran' هو نفس خط الصفحة،
 * واللوجو هو ملف البراند زي ما هو (من غير قص ولا إعادة رسم).
 *
 * المقاس: 1080×1350 (4:5) — نفس مقاس بوست الفيد اللي في brand/tokens.json.
 */

const W = 1080;
const H = 1350;

const C = {
  night: '#071b17',
  nightSoft: '#0b241e',
  gold: '#e4c783',
  goldSoft: '#f5deb0',
  cream: '#fff9e9',
  muted: '#a9bdb0',
};

const FONT_QURAN = '"Amiri Quran", "Amiri", serif';
const FONT_UI = 'Tajawal, Tahoma, sans-serif';
const LOGO_URL = '/3-logo-full-640.webp';
const SITE = 'ramadankarym.github.io';

/* ---------- أشكال ---------- */

function star8(ctx, cx, cy, R, color, alpha, lw) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  for (const rot of [0, Math.PI / 4]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function diamond(ctx, cx, cy, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ---------- الخلفية والإطار ---------- */

function paintBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#081d18');
  g.addColorStop(0.55, C.nightSoft);
  g.addColorStop(1, '#06150f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // وهج ذهبي خفيف في النص
  const glow = ctx.createRadialGradient(W / 2, H * 0.46, 40, W / 2, H * 0.46, W * 0.72);
  glow.addColorStop(0, 'rgba(228,199,131,0.10)');
  glow.addColorStop(1, 'rgba(228,199,131,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // خيامية: شبكة نجوم خفيفة جدًا في الخلفية
  ctx.save();
  for (let y = 150; y < H - 140; y += 172) {
    for (let x = 120; x < W - 90; x += 172) {
      star8(ctx, x, y, 24, C.gold, 0.035, 1);
    }
  }
  ctx.restore();
}

function paintFrame(ctx) {
  const m = 44;
  ctx.save();
  ctx.strokeStyle = C.gold;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(m + 15, m + 15, W - (m + 15) * 2, H - (m + 15) * 2);
  ctx.restore();

  // نجوم الخيامية على الأركان ومنتصف الأضلاع
  const pts = [
    [m + 15, m + 15],
    [W - m - 15, m + 15],
    [m + 15, H - m - 15],
    [W - m - 15, H - m - 15],
    [W / 2, m + 15],
    [W / 2, H - m - 15],
    [m + 15, H / 2],
    [W - m - 15, H / 2],
  ];
  for (const [x, y] of pts) {
    star8(ctx, x, y, 17, C.gold, 0.55, 1.6);
    star8(ctx, x, y, 6, C.gold, 0.35, 1.2);
  }

  // معينات صغيرة على طول الإطار
  ctx.save();
  for (let x = m + 90; x < W - m - 60; x += 62) {
    diamond(ctx, x, m + 15, 3.4, C.gold, 0.3);
    diamond(ctx, x, H - m - 15, 3.4, C.gold, 0.3);
  }
  for (let y = m + 90; y < H - m - 60; y += 62) {
    diamond(ctx, m + 15, y, 3.4, C.gold, 0.3);
    diamond(ctx, W - m - 15, y, 3.4, C.gold, 0.3);
  }
  ctx.restore();
}

/* ---------- النص ---------- */

/** يلفّ الآية على سطور بحيث تفضل داخل المساحة، ويصغّر الخط لو احتاج. */
function layoutAyah(ctx, text, maxW, maxH) {
  const words = text.split(/\s+/).filter(Boolean);
  let size = 70;
  for (; size >= 32; size -= 2) {
    ctx.font = `400 ${size}px ${FONT_QURAN}`;
    const lineH = Math.round(size * 1.95);
    const lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? line + ' ' + w : w;
      if (ctx.measureText(next).width <= maxW || !line) line = next;
      else {
        lines.push(line);
        line = w;
      }
    }
    if (line) lines.push(line);
    if (lines.length * lineH <= maxH) return {size, lineH, lines};
  }
  ctx.font = `400 32px ${FONT_QURAN}`;
  const lineH = Math.round(32 * 1.95);
  return {size: 32, lineH, lines: [text]};
}

function paintAyah(ctx, text) {
  const maxW = W - 250;
  const maxH = 640;
  const {size, lineH, lines} = layoutAyah(ctx, text, maxW, maxH);

  const totalH = lines.length * lineH;
  const blockTop = Math.round(H * 0.5 - totalH / 2);
  const plateX = 92;
  const plateW = W - plateX * 2;
  const plateY = blockTop - 52;
  const plateH = totalH + 104;

  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(plateX, plateY, plateW, plateH, 34);
  else ctx.rect(plateX, plateY, plateW, plateH);
  ctx.fillStyle = 'rgba(4,14,10,0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(228,199,131,0.20)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  let y = blockTop + lineH * 0.36;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${size}px ${FONT_QURAN}`;
  ctx.fillStyle = '#eef4ec';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  for (const line of lines) {
    ctx.fillText(line, W / 2, y);
    y += lineH;
  }
  ctx.restore();

  return {size, lines: lines.length, top: blockTop};
}

/* ---------- رأس الكارت وذيله ---------- */

function paintHead(ctx, surahName, ayahNo) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `700 46px ${FONT_UI}`;
  const label = 'سورة ' + surahName + ' · الآية ' + ar(ayahNo);
  const tw = ctx.measureText(label).width;
  const pw = Math.max(300, tw + 88);
  const px = (W - pw) / 2;
  const py = 132;
  const ph = 84;

  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 42);
  else ctx.rect(px, py, pw, ph);
  ctx.fillStyle = 'rgba(228,199,131,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(228,199,131,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = C.goldSoft;
  ctx.fillText(label, W / 2, py + ph / 2 + 2);
  ctx.restore();
}

function paintFoot(ctx, logo) {
  if (logo && logo.complete && logo.naturalWidth) {
    const s = 196;
    ctx.drawImage(logo, (W - s) / 2, H - 356, s, s);
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 38px ${FONT_UI}`;
  ctx.fillStyle = C.cream;
  ctx.fillText(SITE, W / 2, H - 132);

  ctx.font = `500 22px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(169,189,176,0.78)';
  ctx.direction = 'ltr';
  ctx.fillText('النص العثماني: مشروع تنزيل — tanzil.net', W / 2, H - 84);
  ctx.restore();
}

/* ---------- الرسم الكامل ---------- */

export async function renderCard({surahName, ayahNo, text}) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  let logo = null;
  try {
    const mod = await import('../card/card-scene.js');
    const assets = await mod.loadCardAssets(LOGO_URL);
    logo = assets.logo;
  } catch {
    logo = await new Promise((res) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = LOGO_URL;
    });
  }
  try {
    await document.fonts.load(`400 82px ${FONT_QURAN}`, text);
    await document.fonts.load(`700 46px ${FONT_UI}`, 'رمضان كريم');
    await document.fonts.ready;
  } catch {
    /* الخطوط البديلة مقبولة */
  }

  paintBackground(ctx);
  paintFrame(ctx);
  paintHead(ctx, surahName, ayahNo);
  paintAyah(ctx, text);
  paintFoot(ctx, logo);
  return cv;
}

function ar(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

/* ---------- الواجهة ---------- */


const MODAL_CSS = `
.rk-ac{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(3,12,9,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.rk-ac.on{display:flex}
.rk-ac-panel{width:min(560px,100%);max-height:92vh;overflow:auto;border:1px solid rgba(228,199,131,.34);border-radius:20px;background:linear-gradient(160deg,#0a211b,#071814);padding:14px}
.rk-ac-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 4px 10px;color:#f5deb0;font-family:Tajawal,Tahoma,sans-serif;font-size:16px}
.rk-ac-x{appearance:none;border:0;background:transparent;color:#f5deb0;font-size:26px;line-height:1;padding:0 6px;cursor:pointer}
.rk-ac-canvas{display:grid;place-items:center;min-height:200px;color:#a9bdb0;font-family:Tajawal,Tahoma,sans-serif;font-size:14px}
.rk-ac-img{display:block;width:100%;height:auto;border-radius:12px}
.rk-ac-actions{display:flex;gap:8px;margin-top:12px}
.rk-ac-btn{flex:1;appearance:none;border:1px solid rgba(228,199,131,.5);border-radius:12px;background:rgba(228,199,131,.10);color:#f5deb0;font:inherit;font-family:Tajawal,Tahoma,sans-serif;font-size:15px;font-weight:700;padding:12px 10px;cursor:pointer}
.rk-ac-btn:first-child{background:linear-gradient(135deg,#f0d796,#d9b45f);color:#241a05;border-color:transparent}
.rk-ac-note{margin:10px 4px 2px;color:#93a89b;font-family:Tajawal,Tahoma,sans-serif;font-size:12.5px;line-height:1.7;text-align:center}
html.rk-ac-open{overflow:hidden}
`;
let cssInjected = false;
function injectCss() {
  if (cssInjected) return;
  const st = document.createElement('style');
  st.textContent = MODAL_CSS;
  document.head.appendChild(st);
  cssInjected = true;
}

let modal = null;
let lastBlob = null;

function buildModal() {
  injectCss();
  const el = document.createElement('div');
  el.className = 'rk-ac';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'كارت الآية');
  el.innerHTML =
    '<div class="rk-ac-panel">' +
    '<div class="rk-ac-head"><b>كارت الآية</b><button type="button" class="rk-ac-x" aria-label="إغلاق">×</button></div>' +
    '<div class="rk-ac-canvas"></div>' +
    '<div class="rk-ac-actions">' +
    '<button type="button" class="rk-ac-btn rk-ac-share">مشاركة</button>' +
    '<button type="button" class="rk-ac-btn rk-ac-dl">تحميل الصورة</button>' +
    '</div>' +
    '<p class="rk-ac-note">الكارت فيه نص الآية بالرسم العثماني زي ما هو في الصفحة.</p>' +
    '</div>';
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
  el.querySelector('.rk-ac-x').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.classList.contains('on')) close();
  });
  return el;
}

function close() {
  if (modal) modal.classList.remove('on');
  document.documentElement.classList.remove('rk-ac-open');
}

function toBlob(cv) {
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}

function fileName(surahName, ayahNo) {
  return 'ramadan-kareem-ayah-' + ayahNo + '.png';
}

export async function openCard(data) {
  if (!modal) modal = buildModal();
  const holder = modal.querySelector('.rk-ac-canvas');
  holder.textContent = 'بيتجهّز…';
  document.documentElement.classList.add('rk-ac-open');
  modal.classList.add('on');

  const cv = await renderCard(data);
  cv.className = 'rk-ac-img';
  holder.textContent = '';
  holder.appendChild(cv);

  lastBlob = await toBlob(cv);
  const name = fileName(data.surahName, data.ayahNo);

  modal.querySelector('.rk-ac-dl').onclick = () => {
    const url = URL.createObjectURL(lastBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  modal.querySelector('.rk-ac-share').onclick = async () => {
    const file = new File([lastBlob], name, {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try {
        await navigator.share({files: [file], title: 'آية من المصحف', text: 'من ' + SITE});
        return;
      } catch {
        /* المستخدم قفل المشاركة — بنكمّل على التحميل */
      }
    }
    modal.querySelector('.rk-ac-dl').click();
  };
}
