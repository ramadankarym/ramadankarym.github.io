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

/* الخط: Noto Naskh Arabic للكارت.
   خط الصفحة 'Amiri Quran' بيرسم الآية صح عند مقاس المصحف (~٢٢px)، لكن في Chromium
   علامات التشكيل العثمانية بتفك عن حروفها فوق ~٣٦px (اتأكدنا من ده بنفس النص:
   ٢٤px سليم، ٧٠px مكسور — في الـDOM وعلى الكانفس، ومع Amiri العادي كمان).
   الكارت محتاج خط كبير، فبنستخدم Noto Naskh Arabic: نفس النص العثماني، رسم صح
   على أي مقاس، والملف موجود في الريبو أصلًا (fonts/NotoNaskhArabic، رخصة OFL). */
const FONT_QURAN = '"Noto Naskh Arabic", "Amiri Quran", "Amiri", serif';
const FONT_FACE =
  "@font-face{font-family:'Noto Naskh Arabic';font-style:normal;font-weight:200 900;" +
  "font-display:block;src:url(../fonts/NotoNaskhArabic/NotoNaskhArabic-Variable.ttf) format('truetype')}";
const FONT_UI = 'Tajawal, Tahoma, sans-serif';
const LOGO_URL = '../3-logo-full-640.webp';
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

/**
 * يلفّ الآية على سطور ويختار أكبر مقاس يدخل في المساحة.
 * المقاس بيبدأ كبير (١٥٠) وينزل، فالآية القصيرة تاخد خط كبير والبلوك يتوسّط رأسيًا
 * بدل ما تسيب نص الكارت فاضي.
 */
function layoutAyah(ctx, text, maxW, maxH) {
  const words = text.split(/\s+/).filter(Boolean);
  let best = null;
  for (let size = 150; size >= 24; size -= 2) {
    ctx.font = `400 ${size}px ${FONT_QURAN}`;
    const lineH = Math.round(size * 1.85);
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
    best = {size, lineH, lines};
    if (lines.length * lineH <= maxH) return best;
  }
  return best;
}

function ornament(ctx, cy, w) {
  ctx.save();
  ctx.strokeStyle = C.gold;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(W / 2 - w / 2, cy);
  ctx.lineTo(W / 2 - 26, cy);
  ctx.moveTo(W / 2 + 26, cy);
  ctx.lineTo(W / 2 + w / 2, cy);
  ctx.stroke();
  diamond(ctx, W / 2, cy, 5.5, C.gold, 0.5);
  diamond(ctx, W / 2 - 18, cy, 2.6, C.gold, 0.35);
  diamond(ctx, W / 2 + 18, cy, 2.6, C.gold, 0.35);
  ctx.restore();
}

function paintAyah(ctx, text) {
  const maxW = W - 320;
  const areaTop = 280;
  // شريط مكان النزول محجوز دايمًا تحت اللوحة، فالمساحة المتاحة للآية أقل بـ٧٠px.
  // الشريط في نفس المكان على كل كارت — مفيش حالة يختفي أو يتراكب.
  const areaBottom = H - 510;
  const maxH = areaBottom - areaTop;

  const {size, lineH, lines} = layoutAyah(ctx, text, maxW, maxH);
  ctx.font = `400 ${size}px ${FONT_QURAN}`;

  // بنقيس علبة الحبر الحقيقية لكل سطر (مش علبة السطر) عشان اللوحة والتوسيط
  // يتبعوا النص نفسه — الآية القصيرة ما تسيبش صندوق فاضي حواليها.
  let widest = 0;
  const metrics = lines.map((line) => {
    const m = ctx.measureText(line);
    widest = Math.max(widest, m.width);
    return {
      line,
      asc: m.actualBoundingBoxAscent || size * 0.9,
      desc: m.actualBoundingBoxDescent || size * 0.35,
    };
  });

  const firstY = 0;
  const inkTop = firstY - metrics[0].asc;
  const inkBottom = firstY + (metrics.length - 1) * lineH + metrics[metrics.length - 1].desc;
  const inkH = inkBottom - inkTop;

  // توسيط رأسي على الحبر داخل المساحة بين العنوان والفوتر
  const shift = Math.round(areaTop + (maxH - inkH) / 2 - inkTop);
  const top = inkTop + shift;
  const bottom = inkBottom + shift;

  const padX = Math.round(Math.max(44, size * 0.6));
  const padY = 46;
  const plateW = Math.min(W - 168, Math.round(widest + padX * 2));
  const plateX = Math.round((W - plateW) / 2);
  const plateY = Math.round(top - padY);
  const plateH = Math.round(bottom - top + padY * 2);

  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(plateX, plateY, plateW, plateH, 30);
  else ctx.rect(plateX, plateY, plateW, plateH);
  ctx.fillStyle = 'rgba(4,14,10,0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(228,199,131,0.22)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // فاصلين خفيفين فوق اللوحة وتحتها، بيملوا الفراغ في الآيات القصيرة
  const ornW = Math.min(plateW - 120, 420);
  if (plateY - 40 > areaTop - 10) ornament(ctx, plateY - 36, ornW);
  if (plateY + plateH + 40 < areaBottom + 10) ornament(ctx, plateY + plateH + 36, ornW);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${size}px ${FONT_QURAN}`;
  ctx.fillStyle = C.goldSoft;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  metrics.forEach((m, i) => {
    ctx.fillText(m.line, W / 2, shift + i * lineH);
  });
  ctx.restore();

  return {size, lines: lines.length, top: Math.round(top), bottom: Math.round(plateY + plateH)};
}

/* ---------- رأس الكارت وذيله ---------- */

function paintHead(ctx, surahName, ayahNo, place) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `700 46px ${FONT_UI}`;
  const extra = (place === 'مكية' || place === 'مدنية') ? ' · ' + place : '';
  const label = 'سورة ' + surahName + ' · الآية ' + ar(ayahNo) + extra;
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
  ctx.fillText('النص العثماني: مشروع تنزيل — tanzil.net', W / 2, H - 84);
  ctx.restore();
}

/* سطر مكان النزول: مكية/مدنية، بخط صغير تحت الآية وفوق سطر مصدر النص.
   المصدر في ayah-place.json، والكارت ما بيرسمش السطر لو المكان مش معروف —
   مفيش تخمين على كارت بيتشير. */
function paintMeta(ctx, y, place) {
  if (place !== 'مكية' && place !== 'مدنية') return false;
  if (y > H - 380) return false;
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 30px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(169,189,176,0.92)';
  ctx.fillText('سورة ' + place, W / 2, y);
  ctx.restore();
  return true;
}

/* مكان سطر مكان النزول: شريط ثابت تحت اللوحة، محجوز في التخطيط.
   الدالة دي صافية (أرقام بس) عشان تتختبر من غير كانفس: أي لوحة خلصت تحت
   970 معناها إن السطر تحت مش هيلاقي مكان، ووقتها بيتحول للعنوان — عمره ما يختفي.
   (٤٢٧٨ آية من ٦٢٣٦ كانت بتخفي السطر قبل التعديل ده.) */
export const META_LIMIT = H - 380;
export function placeSlot(plateBottom) {
  return plateBottom + 58 <= META_LIMIT ? 'below' : 'head';
}

/* ---------- الرسم الكامل ---------- */

let faceInjected = false;
function ensureFontFace() {
  if (faceInjected) return;
  const st = document.createElement('style');
  st.textContent = FONT_FACE;
  document.head.appendChild(st);
  faceInjected = true;
}

export async function renderCard({surahName, ayahNo, text, place}) {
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
  // الخط بيتحمّل قبل أي رسم، وإلا الكانفس بيرسم بحرف بديل وعلامات التشكيل تفك
  ensureFontFace();
  try {
    await document.fonts.load(`400 150px ${FONT_QURAN}`, text);
    await document.fonts.load(`700 46px ${FONT_UI}`, 'رمضان كريم');
    await document.fonts.ready;
  } catch {
    /* لو التحميل فشل بنكمل بالخط البديل */
  }

  paintBackground(ctx);
  paintFrame(ctx);
  // ترتيب الرسم: الآية الأول عشان نعرف اللوحة خلصت فين، وبعدها العنوان.
  // سطر مكان النزول بيتحط تحت اللوحة لو فيه مكان، ولو مفيش (آية طويلة) بيتحول
  // جوه عنوان الكارت بدل ما يختفي. السطر عمره ما بيتشال.
  const ay = paintAyah(ctx, text);
  paintHead(ctx, surahName, ayahNo);
  paintMeta(ctx, ay.bottom + 58, place);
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
