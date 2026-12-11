// Daily shareable countdown card: renders a fresh design per day, download/share ready.
import { drawScene } from './scenes.js?v=19';

const canvas = document.getElementById('daily-card-canvas');
if (canvas) {
  const TEMPLATES = ['night', 'crescent', 'fanous', 'minaret', 'geo', 'mosque', 'lanterns', 'dawn', 'calligraphy', 'iftar', 'quran', 'suhoor', 'clock', 'taraweeh', 'misbaha'];
  const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const arDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const EN = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const digits = EN ? (n) => String(n) : arDigits;

  // same number as the main countdown (shared source: countdown-core.js)
  const daysLeft = () => window.RK.daysLeft();

  // page logo, loaded once and stamped on the card
  const LOGO = new Image();
  LOGO.decoding = 'async';
  const logoReady = new Promise((res) => { LOGO.onload = res; LOGO.onerror = res; });
  LOGO.src = new URL('./logo-256.webp', import.meta.url).href;

  function stampLogo(ctx, W, H) {
    if (!LOGO.complete || !LOGO.naturalWidth) return;
    const d = Math.round(W * 0.072);
    const x = Math.round(W / 2 - d / 2), y = Math.round(H * 0.153);
    ctx.save();
    ctx.shadowColor = 'rgba(246, 200, 96, 0.35)';
    ctx.shadowBlur = d * 0.35;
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
    ctx.drawImage(LOGO, x, y, d, d);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#e4c783';
    ctx.lineWidth = Math.max(2, d * 0.03);
    ctx.beginPath();
    ctx.arc(x + d / 2, y + d / 2, d / 2 - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  async function ensureFont() {
    try {
      await Promise.all([
        logoReady,
        document.fonts.load('800 60px Cairo'),
        document.fonts.load('700 40px Cairo'),
        document.fonts.load('400 30px Cairo'),
      ]);
    } catch { /* fall back to system fonts */ }
  }

  function templateOfTheDay() {
    // keyed to the same "days left" number the countdown shows, so the design changes exactly when the number does
    return TEMPLATES[daysLeft() % TEMPLATES.length];
  }

  function arToday() {
    const c = window.RK.cairoToday();
    if (EN) return new Date(Date.UTC(c.year, c.month, c.day, 12)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    return AR_DAYS[c.dow] + '، ' + arDigits(c.day) + ' ' + AR_MONTHS[c.month] + ' ' + arDigits(c.year);
  }

  // إفطار اليوم وإمساكه: من نفس اللوحة (نفس المكان ونفس الطريقة)، والإمساك من imsak.js المشترك
  function cardTimes() {
    const P = window.PrayerTimes;
    const cur = P && P.current ? P.current() : null;
    if (!cur || !cur.times || !cur.place) return null;
    return {
      tz: cur.place.tz,
      iftar: cur.times.maghrib,
      imsak: window.RK_IMSAK ? window.RK_IMSAK.at(cur.times.fajr) : null,
    };
  }
  function clockText(d, tz) {
    if (!d) return '';
    const s = new Intl.DateTimeFormat(EN ? 'en-GB' : 'ar-EG', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
    return EN ? s.toUpperCase() : s;
  }

  function renderCard() {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    // scene backdrop: a frozen, lively frame of today's template
    drawScene(ctx, templateOfTheDay(), W, H, 6.5, {
      line1: '', line2: '', name: '', namePrefix: '', font: 'Cairo, Tajawal, sans-serif', dir: 'rtl', photo: null,
    });
    // calm the scene into an ambient backdrop: even dim + stronger top/bottom
    ctx.fillStyle = 'rgba(4, 18, 14, 0.45)';
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(4, 18, 14, 0.66)');
    grad.addColorStop(0.18, 'rgba(4, 18, 14, 0.34)');
    grad.addColorStop(0.28, 'rgba(4, 18, 14, 0.10)');
    grad.addColorStop(0.75, 'rgba(4, 18, 14, 0.15)');
    grad.addColorStop(1, 'rgba(4, 18, 14, 0.62)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const gold = '#f6c860';
    const cream = '#fdf3d7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = EN ? 'ltr' : 'rtl';

    // header
    ctx.fillStyle = cream;
    ctx.globalAlpha = 0.92;
    ctx.font = `600 ${W * 0.036}px Tajawal, Cairo, sans-serif`;
    ctx.fillText(arToday(), W / 2, H * 0.085);
    ctx.globalAlpha = 1;

    // ornament divider
    ctx.strokeStyle = 'rgba(246, 200, 96, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.30, H * 0.13); ctx.lineTo(W * 0.44, H * 0.13);
    ctx.moveTo(W * 0.56, H * 0.13); ctx.lineTo(W * 0.70, H * 0.13);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.font = `${W * 0.035}px Cairo, sans-serif`;
    ctx.fillText('✦', W / 2, H * 0.13);
    stampLogo(ctx, W, H);

    // glass panel holding the number: calm and consistent over any scene
    const px = W * 0.10, pw = W * 0.80, py = H * 0.24, ph = H * 0.44, pr = W * 0.045;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, pr);
    ctx.fillStyle = 'rgba(6, 26, 20, 0.80)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 200, 96, 0.40)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.clip();
    const sheen = ctx.createLinearGradient(0, py, 0, py + ph);
    sheen.addColorStop(0, 'rgba(255, 226, 150, 0.08)');
    sheen.addColorStop(0.25, 'rgba(255, 226, 150, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(px, py, pw, ph);
    ctx.restore();

    // the number: balanced, clearly readable on the panel
    const n = daysLeft();
    ctx.save();
    ctx.shadowColor = 'rgba(246, 200, 96, 0.5)';
    ctx.shadowBlur = W * 0.032;
    ctx.fillStyle = gold;
    ctx.font = `800 ${W * 0.24}px Cairo, sans-serif`;
    ctx.fillText(digits(n), W / 2, H * 0.415);
    ctx.restore();

    // label
    ctx.fillStyle = cream;
    ctx.font = `700 ${W * 0.064}px Cairo, sans-serif`;
    ctx.fillText(EN ? (n === 1 ? 'day until Ramadan' : 'days until Ramadan') : (n === 1 ? 'يوم واحد على رمضان' : 'يوم على رمضان'), W / 2, H * 0.565);

    // إفطار اليوم وإمساكه، بين العدّاد والفوتر
    const tm = cardTimes();
    if (tm && tm.iftar) {
      // الإمساك ما يظهرش على البطاقة غير لما القيمة المشتركة تتحدد
      const withImsak = Boolean(tm.imsak);
      ctx.fillStyle = gold;
      ctx.font = `700 ${W * 0.042}px Cairo, sans-serif`;
      ctx.fillText((EN ? 'Iftar ' : 'الإفطار ') + clockText(tm.iftar, tm.tz), W / 2, H * (withImsak ? 0.735 : 0.757));
      if (withImsak) {
        ctx.fillStyle = cream;
        ctx.font = `500 ${W * 0.034}px Tajawal, Cairo, sans-serif`;
        ctx.globalAlpha = 0.92;
        ctx.fillText((EN ? 'Imsak ' : 'الإمساك ') + clockText(tm.imsak, tm.tz), W / 2, H * 0.792);
        ctx.globalAlpha = 1;
      }
    }

    // footer: branding + url
    ctx.fillStyle = 'rgba(253, 243, 215, 0.85)';
    ctx.font = `500 ${W * 0.030}px Tajawal, Cairo, sans-serif`;
    ctx.fillText(EN ? 'Ramadan 1448 AH' : 'رمضان ١٤٤٨ هـ', W / 2, H * 0.885);
    ctx.fillStyle = gold;
    ctx.font = `700 ${W * 0.032}px Cairo, sans-serif`;
    ctx.direction = 'ltr';
    ctx.fillText('ramadankarym.github.io', W / 2, H * 0.935);
    ctx.direction = EN ? 'ltr' : 'rtl';
  }

  function download() {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ramadan-card-${daysLeft()}-days.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  async function share() {
    canvas.toBlob(async (blob) => {
      if (!blob) { download(); return; }
      const file = new File([blob], 'ramadan-card.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: EN ? 'Ramadan daily card' : 'بطاقة رمضان اليوم', text: (EN ? daysLeft() + ' days until Ramadan 🌙 ' : 'باقي ' + daysLeft() + ' يوم على رمضان 🌙 ') + 'https://ramadankarym.github.io/' });
          return;
        }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      download();
    }, 'image/png');
  }

  // Redraw when the number or the date changes while the page stays open (the count flips at the sunset target, the date at Cairo midnight).
  let shown = '';
  const stamp = () => daysLeft() + '|' + arToday();
  const refresh = () => { const k = stamp(); if (k !== shown) { shown = k; renderCard(); } };
  ensureFont().then(() => { refresh(); setInterval(refresh, 20000); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  const dl = document.getElementById('daily-download');
  if (dl) dl.addEventListener('click', download);
  const sh = document.getElementById('daily-share');
  if (sh) sh.addEventListener('click', share);
}
