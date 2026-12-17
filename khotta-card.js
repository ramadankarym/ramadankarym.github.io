/* khotta-card.js — كارت «خطتي في رمضان» ١٠٨٠×١٩٢٠، بيترسم على جهاز الزائر.
   نفس لغة الموقع: ليل أخضر، إطار ذهبي، خط عربي كبير. مفيش أي بيانات بتطلع من المتصفح. */
(function (global) {
  'use strict';

  var GOLD = '#e4c783';
  var GOLD_SOFT = '#f5deb0';
  var CREAM = '#fff9e9';
  var NIGHT = '#071b17';
  var MUTED = 'rgba(228,199,131,.62)';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrap(ctx, text, maxWidth, maxLines) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth || !line) {
        line = test;
      } else {
        lines.push(line);
        line = words[i];
        if (lines.length === maxLines) break;
      }
    }
    if (lines.length < maxLines && line) lines.push(line);
    if (lines.length === maxLines) {
      // لو لسه فيه كلام، نقصّ آخر سطر ونحط …
      var joined = lines.join(' ');
      if (joined.replace(/\s+/g, ' ').length < String(text).replace(/\s+/g, ' ').length) {
        var last = lines[maxLines - 1];
        while (last.length > 4 && ctx.measureText(last + ' …').width > maxWidth) last = last.slice(0, -1);
        lines[maxLines - 1] = last.replace(/[\s،,.-]+$/, '') + ' …';
      }
    }
    return lines;
  }

  /* opts = { goal, themeLabels: [], lang: 'ar'|'en', logo: Image|null, dateLine, url } */
  function draw(ctx, opts) {
    var W = 1080, H = 1920;
    var ar = opts.lang !== 'en';
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';

    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#081f1a');
    g.addColorStop(0.55, '#0a211b');
    g.addColorStop(1, '#05140f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(W / 2, 260, 40, W / 2, 260, 700);
    glow.addColorStop(0, 'rgba(52,120,92,.5)');
    glow.addColorStop(1, 'rgba(7,27,23,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 900);

    // نجوم خفيفة
    var seed = 7;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var i = 0; i < 90; i++) {
      var x = rnd() * W, y = rnd() * H * 0.8, r = 1 + rnd() * 2.6;
      ctx.globalAlpha = 0.10 + rnd() * 0.35;
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // إطار ذهبي
    ctx.strokeStyle = 'rgba(228,199,131,.85)';
    ctx.lineWidth = 3;
    roundRect(ctx, 46, 46, W - 92, H - 92, 34);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(228,199,131,.32)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 66, 66, W - 132, H - 132, 26);
    ctx.stroke();

    ctx.direction = ar ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';

    // الشعار
    var logoY = 232, logoR = 82;
    if (opts.logo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, logoY, logoR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(opts.logo, W / 2 - logoR, logoY - logoR, logoR * 2, logoR * 2);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(W / 2, logoY, logoR + 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(228,199,131,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // كيكر
    ctx.fillStyle = MUTED;
    ctx.font = '700 30px Tajawal, Cairo, sans-serif';
    ctx.fillText(ar ? 'خطة رمضان ١٤٤٨' : 'RAMADAN 1448 PLAN', W / 2, 386);

    // العنوان
    ctx.fillStyle = GOLD_SOFT;
    ctx.font = '700 84px Amiri, serif';
    ctx.fillText(ar ? 'خطتي في رمضان' : 'My Ramadan plan', W / 2, 486);

    // خط فاصل صغير
    ctx.strokeStyle = 'rgba(228,199,131,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, 522);
    ctx.lineTo(W / 2 + 90, 522);
    ctx.stroke();

    // نية صاحب الخطة
    ctx.fillStyle = 'rgba(228,199,131,.75)';
    ctx.font = '700 26px Tajawal, sans-serif';
    ctx.fillText(ar ? 'نيتي' : 'MY INTENTION', W / 2, 596);

    var goal = String(opts.goal || '').trim();
    var bodyFont = ar ? '400 44px Amiri, serif' : '400 38px Tajawal, sans-serif';
    ctx.font = bodyFont;
    var lines = goal ? wrap(ctx, goal, 820, 5) : [ar ? 'أصلح حاجة في نفسي قبل رمضان' : 'One thing to change before Ramadan'];
    ctx.fillStyle = CREAM;
    var y = 676;
    for (var l = 0; l < lines.length; l++) {
      ctx.fillText(lines[l], W / 2, y);
      y += ar ? 66 : 54;
    }

    // المحاور
    var labels = (opts.themeLabels || []).slice(0, 3);
    if (labels.length) {
      var cy = Math.max(y + 60, 1112);
      var padX = 30, gap = 16, fs = 30;
      ctx.font = '700 ' + fs + 'px Tajawal, sans-serif';
      var widths = labels.map(function (t) { return ctx.measureText(t).width + padX * 2; });
      var total = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (labels.length - 1);
      var cx = W / 2 - total / 2;
      for (var k = 0; k < labels.length; k++) {
        roundRect(ctx, cx, cy, widths[k], 64, 32);
        ctx.fillStyle = 'rgba(228,199,131,.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(228,199,131,.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = GOLD_SOFT;
        ctx.fillText(labels[k], cx + widths[k] / 2, cy + 44);
        cx += widths[k] + gap;
      }
      y = cy + 64;
    }

    // سطر الخطة
    ctx.fillStyle = GOLD;
    ctx.font = '700 58px Amiri, serif';
    ctx.fillText(ar ? '٣٠ يوم · خطوة كل يوم' : '30 days · one step a day', W / 2, y + 140);

    ctx.fillStyle = 'rgba(255,249,233,.82)';
    ctx.font = '400 30px Tajawal, sans-serif';
    ctx.fillText(opts.dateLine || '', W / 2, y + 196);

    // الفوتر
    ctx.strokeStyle = 'rgba(228,199,131,.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(150, H - 250);
    ctx.lineTo(W - 150, H - 250);
    ctx.stroke();

    ctx.fillStyle = GOLD;
    ctx.font = '700 38px Tajawal, sans-serif';
    ctx.fillText(opts.url || 'ramadankarym.github.io', W / 2, H - 178);

    ctx.fillStyle = MUTED;
    ctx.font = '400 28px Tajawal, sans-serif';
    const creditLead = ar ? 'من ' : 'From ';
    const wordmark = ar ? 'رمضان كريم' : 'Ramadan Kareem';
    const leadW = ctx.measureText(creditLead).width;
    const creditFont = ctx.font;
    const dir = ar ? 1 : -1;
    ctx.font = '400 28px Lalezar, Tajawal, sans-serif';
    const markW = ctx.measureText(wordmark).width;
    ctx.fillText(wordmark, W / 2 - dir * leadW / 2, H - 122);
    ctx.font = creditFont;
    ctx.fillText(creditLead, W / 2 + dir * markW / 2, H - 122);
  }

  global.KhottaCard = { draw: draw };
})(window);
