/* رمضان كريم — أداة إمساكية المحلات
   كل حاجة بتترسم على جهاز الزائر: مفيش سيرفر، مفيش رفع، مفيش مكتبة خارجية.
   الأرقام بتيجي من shop/data/<slug>.json المولّد من نفس مصدر صفحات /imsakiyya/<slug>/. */
(function () {
  'use strict';

  /* ---------- ثوابت ---------- */
  var WA_NUMBER = '201068276382';      // واتساب رمضان كريم للنسخة المطبوعة
  var W = 2480, H = 3508;              // A4 عند 300 نقطة/بوصة
  var AR = '٠١٢٣٤٥٦٧٨٩';

  var LAY = {
    margin: 110,
    logoTop: 196, logoSize: 190,
    nameBase: 474, nameSize: 96,
    cityBase: 538, citySize: 42,
    titleBase: 646, titleSize: 100,
    phoneBase: 762, phoneSize: 36,
    tableTop: 828, headH: 92, rowH: 72,
    dayCol: 470
  };

  var THEMES = {
    khayamiya: { paper: '#FBF3DE', ink: '#123F32', soft: '#3D6A58', gold: '#A87C2C', goldSoft: '#C9A257',
      head: '#14503F', headInk: '#FBF3DE', zebra: '#F6ECD2', fri: '#EFE0B9', line: '#D8C6A0', frame: 'khayamiya' },
    mashrabiya: { paper: '#FFFDF5', ink: '#0E3A2E', soft: '#41695A', gold: '#9A7526', goldSoft: '#C2A059',
      head: '#0E3A2E', headInk: '#FFFDF5', zebra: '#F4F2E6', fri: '#E9E6CF', line: '#CFD3C1', frame: 'mashrabiya' },
    minimal: { paper: '#FFFFFF', ink: '#1A2B26', soft: '#4E625B', gold: '#8A6A22', goldSoft: '#B99A55',
      head: '#FFFFFF', headInk: '#1A2B26', zebra: '#FAFAF7', fri: '#F3F1E8', line: '#DCDCD4', frame: 'minimal' }
  };

  var TXT = {
    ar: {
      title: 'إمساكية رمضان ١٤٤٨ هـ',
      cols: ['اليوم', 'الإمساك', 'الفجر', 'الشروق', 'الظهر', 'العصر', 'الإفطار (المغرب)', 'العشاء', 'ساعات الصوم'],
      src: 'تقدير فلكي بطريقة الهيئة المصرية العامة للمساحة لحد ما دار الإفتاء تعلن',
      note: 'الإمساك = الفجر ناقص ٢٠ دقيقة · ساعات الصوم من الفجر للمغرب · المواقيت بتوقيت القاهرة',
      tel: 'للتواصل', gov: 'محافظة', ramadan: 'رمضان', site: 'ramadankarym.github.io'
    },
    en: {
      title: 'Ramadan 1448 Imsakiyya',
      cols: ['Day', 'Imsak', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Iftar (Maghrib)', 'Isha', 'Fasting hours'],
      src: 'Astronomical estimate by the Egyptian General Authority for Survey until Dar al-Ifta announces',
      note: 'Imsak = Fajr minus 20 minutes · Fasting hours from Fajr to Maghrib · Times are Cairo time',
      tel: 'Tel', gov: 'Governorate', ramadan: 'Ramadan', site: 'ramadankarym.github.io'
    }
  };

  /* ---------- حالة ---------- */
  var S = {
    lang: (document.documentElement.getAttribute('lang') || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar',
    index: null, cache: {}, slug: '', data: null,
    name: '', phone: '', logo: null, theme: 'khayamiya', busy: false
  };
  var T = function () { return TXT[S.lang]; };

  /* ---------- أدوات رسم ---------- */
  function font(weight, size, family) { return weight + ' ' + size + 'px ' + family; }
  var F_HEAD = 'Amiri, serif', F_UI = 'Tajawal, Cairo, sans-serif', F_NUM = 'Cairo, Tajawal, sans-serif';

  function text(ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = font(o.weight || 400, o.size || 40, o.family || F_UI);
    ctx.fillStyle = o.fill || '#000';
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'alphabetic';
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (o.max) { var s = o.size || 40; while (s > 12 && ctx.measureText(str).width > o.max) { s -= 2; ctx.font = font(o.weight || 400, s, o.family || F_UI); } }
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function eightStar(ctx, cx, cy, R, fill, stroke, lw) {
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
      var r = i % 2 ? R * 0.44 : R;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }

  /* ---------- الإطار: ٣ اتجاهات ---------- */
  function frameKhayamiya(ctx, T) {
    var m = LAY.margin, w = 46;
    ctx.save();
    // شريطين ذهبيين
    ctx.strokeStyle = T.gold; ctx.lineWidth = 6;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    ctx.strokeStyle = T.goldSoft; ctx.lineWidth = 2;
    ctx.strokeRect(m + 12, m + 12, W - 2 * m - 24, H - 2 * m - 24);
    // شريط الخيامية: مثلثات متبادلة فوق وتحت
    var bandY = m + 14, bandH = w;
    for (var pass = 0; pass < 2; pass++) {
      var y0 = pass ? H - m - 14 - bandH : bandY;
      var up = pass === 0;
      ctx.fillStyle = 'rgba(18,63,50,.055)';
      ctx.fillRect(m + 14, y0, W - 2 * m - 28, bandH);
      var unit = 92;
      for (var x = m + 14; x < W - m - 14; x += unit) {
        var x2 = Math.min(x + unit, W - m - 14);
        ctx.beginPath();
        if (up) { ctx.moveTo(x, y0 + bandH); ctx.lineTo((x + x2) / 2, y0); ctx.lineTo(x2, y0 + bandH); }
        else { ctx.moveTo(x, y0); ctx.lineTo((x + x2) / 2, y0 + bandH); ctx.lineTo(x2, y0); }
        ctx.closePath();
        ctx.fillStyle = 'rgba(168,124,44,.16)'; ctx.fill();
        ctx.strokeStyle = 'rgba(168,124,44,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
    // شريط رأسي على الجانبين
    for (var side = 0; side < 2; side++) {
      var x0 = side ? W - m - 14 - w : m + 14;
      ctx.fillStyle = 'rgba(18,63,50,.045)';
      ctx.fillRect(x0, m + 14 + bandH, w, H - 2 * m - 28 - 2 * bandH);
      ctx.strokeStyle = 'rgba(168,124,44,.45)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(x0, m + 14 + bandH, w, H - 2 * m - 28 - 2 * bandH);
      for (var y = m + 14 + bandH + 46; y < H - m - 14 - bandH - 20; y += 92) {
        eightStar(ctx, x0 + w / 2, y, 16, 'rgba(168,124,44,.14)', 'rgba(168,124,44,.45)', 1.4);
      }
    }
    // نجوم في الأركان
    [[m + 40, m + 40], [W - m - 40, m + 40], [m + 40, H - m - 40], [W - m - 40, H - m - 40]].forEach(function (p) {
      eightStar(ctx, p[0], p[1], 30, T.paper, T.gold, 2.4);
      eightStar(ctx, p[0], p[1], 14, T.gold, null);
    });
    ctx.restore();
  }

  function frameMashrabiya(ctx, T) {
    var m = LAY.margin, band = 96;
    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 5;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    ctx.strokeStyle = T.gold; ctx.lineWidth = 2;
    ctx.strokeRect(m + 16, m + 16, W - 2 * m - 32, H - 2 * m - 32);
    // شبكة مشربية داخل الهوامش بس، مش تحت الجدول
    var strips = [
      [m + 16, m + 16, W - 2 * m - 32, band],
      [m + 16, H - m - 16 - band, W - 2 * m - 32, band],
      [m + 16, m + 16 + band, band, H - 2 * m - 32 - 2 * band],
      [W - m - 16 - band, m + 16 + band, band, H - 2 * m - 32 - 2 * band]
    ];
    var cell = 48;
    strips.forEach(function (r) {
      ctx.save();
      ctx.beginPath(); ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip();
      ctx.strokeStyle = 'rgba(14,58,46,.18)'; ctx.lineWidth = 1.1;
      for (var y = r[1]; y < r[1] + r[3] + cell; y += cell) { ctx.beginPath(); ctx.moveTo(r[0], y); ctx.lineTo(r[0] + r[2], y); ctx.stroke(); }
      for (var x = r[0]; x < r[0] + r[2] + cell; x += cell) { ctx.beginPath(); ctx.moveTo(x, r[1]); ctx.lineTo(x, r[1] + r[3]); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(154,117,38,.22)';
      for (var yy = r[1]; yy < r[1] + r[3]; yy += cell) {
        for (var xx = r[0]; xx < r[0] + r[2]; xx += cell) {
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + cell, yy + cell);
          ctx.moveTo(xx + cell, yy); ctx.lineTo(xx, yy + cell); ctx.stroke();
        }
      }
      ctx.restore();
    });
    // نجوم في الأركان
    [[m + 60, m + 60], [W - m - 60, m + 60], [m + 60, H - m - 60], [W - m - 60, H - m - 60]].forEach(function (p) {
      eightStar(ctx, p[0], p[1], 26, T.paper, T.gold, 2);
    });
    ctx.restore();
  }

  function frameMinimal(ctx, T) {
    var m = LAY.margin;
    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 2.5;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    ctx.strokeStyle = T.gold; ctx.lineWidth = 6;
    // خط ذهبي سميك في الأعلى فقط، كلاسيكي
    ctx.beginPath(); ctx.moveTo(m, m + 26); ctx.lineTo(W - m, m + 26); ctx.stroke();
    ctx.restore();
  }

  /* ---------- الهيدر ---------- */
  function drawHeader(ctx, T, X, opt) {
    var cx = W / 2;
    var y = LAY.logoTop, size = LAY.logoSize;
    if (opt.logo) {
      var box = size + 40;
      roundRect(ctx, cx - box / 2, y - 20, box, box, 22);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = T.gold; ctx.lineWidth = 3; ctx.stroke();
      fitDraw(ctx, opt.logo, cx - size / 2, y, size, size);
    } else {
      // هلال ذهبي بدل اللوجو
      var ccx = cx, ccy = y + size / 2 - 10, R = size / 2 - 8;
      ctx.save();
      ctx.beginPath(); ctx.arc(ccx, ccy, R, 0, Math.PI * 2); ctx.clip();
      ctx.beginPath(); ctx.arc(ccx, ccy, R - 4, 0, Math.PI * 2);
      ctx.fillStyle = T.gold; ctx.fill();
      ctx.beginPath(); ctx.arc(ccx + 34, ccy - 22, R - 26, 0, Math.PI * 2);
      ctx.fillStyle = T.paper; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = T.goldSoft; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ccx, ccy, R + 6, 0, Math.PI * 2); ctx.stroke();
      eightStar(ctx, ccx - R - 34, ccy + R - 6, 16, T.goldSoft, null);
      eightStar(ctx, ccx + R + 34, ccy + R - 6, 16, T.goldSoft, null);
      ctx.restore();
    }

    text(ctx, opt.name || ' ', cx, LAY.nameBase, { size: LAY.nameSize, weight: 700, family: F_HEAD, fill: T.ink, max: W - 2 * LAY.margin - 220 });
    var cityLine = S.lang === 'en'
      ? (opt.cityEn || opt.city) + ' · ' + opt.govEn + ' Governorate'
      : (X.gov + ' ' + opt.gov) + ' · ' + opt.city;
    text(ctx, cityLine, cx, LAY.cityBase, { size: LAY.citySize, weight: 500, fill: T.soft, max: W - 2 * LAY.margin - 300 });

    text(ctx, X.title, cx, LAY.titleBase, { size: LAY.titleSize, weight: 700, family: F_HEAD, fill: T.ink, max: W - 2 * LAY.margin - 240 });
    // خط ذهبي تحت العنوان
    ctx.save();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 3;
    var tw = Math.min(W - 2 * LAY.margin - 420, 880);
    var ry = LAY.titleBase + 54;
    ctx.beginPath(); ctx.moveTo(cx - tw / 2, ry); ctx.lineTo(cx + tw / 2, ry); ctx.stroke();
    eightStar(ctx, cx, ry, 12, T.gold, null);
    ctx.restore();

    if (opt.phone) text(ctx, X.tel + ' ' + opt.phone, cx, LAY.phoneBase, { size: LAY.phoneSize, weight: 500, fill: T.soft });
  }

  function fitDraw(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var s = Math.min(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* ---------- الجدول ---------- */
  function drawTable(ctx, T, X, opt) {
    var m = LAY.margin, x0 = m + 84, x1 = W - m - 84;
    var total = x1 - x0;
    var dayW = LAY.dayCol;
    var colW = (total - dayW) / 8;
    var top = LAY.tableTop, hh = LAY.headH, rh = LAY.rowH;
    var days = opt.days;

    // رأس الجدول
    ctx.save();
    ctx.fillStyle = T.head; ctx.fillRect(x0, top, total, hh);
    ctx.fillStyle = T.headInk;
    ctx.textBaseline = 'middle';
    var cols = X.cols;
    var xs = [x0 + dayW / 2];
    for (var i = 0; i < 8; i++) xs.push(x0 + dayW + colW * (i + 0.5));
    ctx.font = font(700, 34, F_UI);
    ctx.textAlign = 'center';
    for (var c = 0; c < 9; c++) {
      var label = cols[c];
      var f = 34;
      while (f > 20 && ctx.measureText(label).width > colW - 18) { f -= 1; ctx.font = font(700, f, F_UI); }
      ctx.fillText(label, xs[c], top + hh / 2 + 2);
      ctx.font = font(700, 34, F_UI);
    }
    ctx.restore();

    // الصفوف
    for (var r = 0; r < days.length; r++) {
      var d = days[r];
      var y = top + hh + r * rh;
      ctx.save();
      ctx.fillStyle = d.friday ? T.fri : (r % 2 ? T.zebra : T.paper);
      ctx.fillRect(x0, y, total, rh);
      ctx.strokeStyle = T.line; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x0, y + rh); ctx.lineTo(x1, y + rh); ctx.stroke();
      ctx.restore();

      var cy = y + rh / 2;
      // اليوم + التاريخ
      var dayLabel = S.lang === 'en' ? (d.n + ' ' + X.ramadan) : (ar(d.n) + ' ' + X.ramadan);
      var dateLabel = S.lang === 'en' ? (d.wdEn + ' ' + d.dtEn) : (d.wd + ' ' + d.dt);
      text(ctx, dayLabel, x0 + dayW / 2, cy - 6, { size: 33, weight: 700, fill: T.ink, max: dayW - 44 });
      text(ctx, dateLabel, x0 + dayW / 2, cy + 25, { size: 22, weight: 400, fill: T.soft, max: dayW - 40 });

      var vals = [
        S.lang === 'en' ? d.imsakEn : d.imsak,
        S.lang === 'en' ? d.fajrEn : d.fajr,
        S.lang === 'en' ? d.sunriseEn : d.sunrise,
        S.lang === 'en' ? d.dhuhrEn : d.dhuhr,
        S.lang === 'en' ? d.asrEn : d.asr,
        S.lang === 'en' ? d.iftarEn : d.iftar,
        S.lang === 'en' ? d.ishaEn : d.isha,
        S.lang === 'en' ? d.fastEn : d.fast
      ];
      for (var k = 0; k < 8; k++) {
        var strong = (k === 0 || k === 5 || k === 7);
        text(ctx, vals[k], xs[k + 1], cy + 12, {
          size: strong ? 37 : 34, weight: strong ? 700 : 500, family: F_NUM,
          fill: strong ? T.ink : T.soft
        });
      }
    }

    // إطار الجدول وخطوط الأعمدة
    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 3;
    ctx.strokeRect(x0, top, total, hh + days.length * rh);
    ctx.strokeStyle = T.line; ctx.lineWidth = 1.2;
    for (var v = 0; v < 8; v++) {
      var gx = x0 + dayW + colW * v;
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, top + hh + days.length * rh); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x0, top + hh); ctx.lineTo(x1, top + hh); ctx.stroke();
    ctx.restore();
  }

  /* ---------- الفوتر ---------- */
  function drawFooter(ctx, T, X, opt) {
    var m = LAY.margin, cx = W / 2;
    var tableBottom = LAY.tableTop + LAY.headH + opt.days.length * LAY.rowH;
    var y = tableBottom + 52;
    ctx.save();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(m + 120, y); ctx.lineTo(W - m - 120, y); ctx.stroke();
    ctx.restore();
    text(ctx, X.src, cx, y + 54, { size: 34, weight: 700, fill: T.ink, max: W - 2 * m - 200 });
    text(ctx, X.note, cx, y + 98, { size: 26, weight: 400, fill: T.soft, max: W - 2 * m - 200 });
    // سطر الماركة: اللوجو + اللينك، في وسط واحد
    var by = y + 140, bw = 62;
    ctx.save();
    ctx.font = font(500, 26, F_UI);
    var tw2 = ctx.measureText(X.site).width;
    var totalW = bw + 14 + tw2;
    var startX = cx - totalW / 2;
    ctx.restore();
    if (opt.brand) fitDraw(ctx, opt.brand, startX, by - 4, bw, bw);
    text(ctx, X.site, startX + bw + 16, by + 40, { size: 26, weight: 500, fill: T.gold, align: 'left' });
  }

  /* ---------- الرسم الكامل ---------- */
  function drawSheet(ctx, scale, opt) {
    var T = THEMES[opt.theme] || THEMES.khayamiya;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.scale(scale, scale);
    ctx.direction = 'rtl';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
    if (T.frame === 'khayamiya') frameKhayamiya(ctx, T);
    else if (T.frame === 'mashrabiya') frameMashrabiya(ctx, T);
    else frameMinimal(ctx, T);
    var X = TXT[S.lang];
    drawHeader(ctx, T, X, opt);
    drawTable(ctx, T, X, opt);
    drawFooter(ctx, T, X, opt);
    ctx.restore();
  }

  function ar(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  /* ---------- الموارد ---------- */
  var assets = { brand: null };
  function loadImg(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }
  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var need = ['400 40px Amiri', '700 40px Amiri', '400 40px Tajawal', '500 40px Tajawal', '700 40px Tajawal'];
    return Promise.all(need.map(function (f) { return document.fonts.load(f, 'ابجدهوز ١٢٣٤').catch(function () {}); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  }

  /* ---------- واجهة الصفحة ---------- */
  var el = function (id) { return document.getElementById(id); };
  var preview, pctx, statusEl, dlPng, dlPdf, waBtn;

  function paintPreview() {
    if (!S.data) return;
    if (S.timer) clearTimeout(S.timer);
    S.timer = setTimeout(function () {
      drawSheet(pctx, preview.width / W, {
        days: S.data.days, gov: S.data.gov, city: S.data.city, cityEn: S.data.cityEn, govEn: S.data.en,
        name: S.name || (S.lang === 'en' ? 'Your shop name' : 'اسم المحل'), phone: S.phone,
        logo: S.logo, theme: S.theme, brand: assets.brand
      });
    }, 90);
  }

  function fullCanvas() {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.direction = 'rtl';
    drawSheet(ctx, 1, {
      days: S.data.days, gov: S.data.gov, city: S.data.city, cityEn: S.data.cityEn, govEn: S.data.en,
      name: S.name, phone: S.phone, logo: S.logo, theme: S.theme, brand: assets.brand
    });
    return cv;
  }

  function fileBase() {
    var slug = S.slug || 'egypt';
    var nm = (S.name || '').trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 40);
    return 'imsakiyya-' + (nm ? nm + '-' : '') + slug + '-1448';
  }

  function save(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 6000);
  }

  /* PDF بسيط: صفحة A4 واحدة فيها الصورة كـ JPEG — من غير أي مكتبة */
  function jpegToPdf(jpeg, wpx, hpx) {
    var enc = new TextEncoder();
    var chunks = [], len = 0, offsets = [];
    function put(u8) { chunks.push(u8); len += u8.length; }
    function str(s) { put(enc.encode(s)); }
    function obj(n, head, stream) {
      offsets[n] = len;
      str(n + ' 0 obj\n' + head + '\n');
      if (stream) { str('stream\n'); put(stream); str('\nendstream\n'); }
      str('endobj\n');
    }
    str('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
    var content = enc.encode('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
    obj(4, '<< /Length ' + content.length + ' >>', content);
    obj(5, '<< /Type /XObject /Subtype /Image /Width ' + wpx + ' /Height ' + hpx + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>', jpeg);
    var xref = len;
    var out = '%PDF-1.4\n';
    str('xref\n0 6\n0000000000 65535 f \n');
    for (var i = 1; i <= 5; i++) str(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    str('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var total = chunks.reduce(function (a, c) { return a + c.length; }, 0);
    var buf = new Uint8Array(total), at = 0;
    chunks.forEach(function (c) { buf.set(c, at); at += c.length; });
    return new Blob([buf], { type: 'application/pdf' });
  }

  function toBlob(cv, type, q) {
    return new Promise(function (res) { cv.toBlob(res, type, q); });
  }

  function needName() {
    if ((S.name || '').trim()) return false;
    setBusy(false, S.lang === 'en' ? 'Type the shop name first.' : 'اكتب اسم المحل الأول.');
    var n = el('shop-name');
    if (n) { n.focus(); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return true;
  }

  async function downloadPng() {
    if (!S.data) return;
    if (needName()) return;
    setBusy(true, S.lang === 'en' ? 'Preparing the PNG…' : 'بنجهّز الـPNG…');
    try {
      await ensureFonts();
      var cv = fullCanvas();
      var b = await toBlob(cv, 'image/png');
      if (!b) throw new Error('png');
      save(b, fileBase() + '.png');
      setBusy(false, S.lang === 'en' ? 'Downloaded. Check your downloads or Files app.' : 'اتنزّلت. لو مش لاقيها، دوّر عليها في التنزيلات أو تطبيق الملفات.');
    } catch (e) { setBusy(false, S.lang === 'en' ? 'The browser could not make the image. Try Chrome or Safari.' : 'المتصفح مش قادر يطلع الصورة. جرّب كروم أو سفاري.'); }
  }

  async function downloadPdf() {
    if (!S.data) return;
    if (needName()) return;
    setBusy(true, S.lang === 'en' ? 'Preparing the PDF…' : 'بنجهّز الـPDF…');
    try {
      await ensureFonts();
      var cv = fullCanvas();
      var jpg = await toBlob(cv, 'image/jpeg', 0.94);
      if (!jpg) throw new Error('jpg');
      var buf = await jpg.arrayBuffer();
      save(jpegToPdf(new Uint8Array(buf), W, H), fileBase() + '.pdf');
      setBusy(false, S.lang === 'en' ? 'Downloaded. If it opened in a new tab, tap Share then Save to Files.' : 'اتنزّل. لو فتح في تاب جديد، اضغط مشاركة ← حفظ في الملفات.');
    } catch (e) { setBusy(false, S.lang === 'en' ? 'The browser could not make the PDF. Try the PNG instead.' : 'المتصفح مش قادر يطلع الـPDF. جرّب الـPNG.'); }
  }

  function setBusy(on, msg) {
    S.busy = on;
    if (statusEl) statusEl.textContent = msg || '';
    if (dlPng) dlPng.disabled = on;
    if (dlPdf) dlPdf.disabled = on;
  }

  function waMessage() {
    var name = (S.name || '').trim();
    var gov = S.data ? S.data.gov : '';
    if (S.lang === 'en') {
      return 'Hello, I would like a printed copy of the Ramadan imsakiyya for my shop: ' +
        (name ? '"' + name + '"' : '(shop name)') + ' — ' + (gov || '(governorate)') + '. (Made with the shop imsakiyya tool on Ramadan Kareem)';
    }
    return 'السلام عليكم، عايز نسخة مطبوعة من إمساكية رمضان للمحل: ' +
      (name ? '«' + name + '»' : '(اسم المحل)') + ' — ' + (gov ? 'محافظة ' + gov : '(المحافظة)') + '. (اتعملت من أداة إمساكية المحلات على رمضان كريم)';
  }
  function updateWa() {
    if (!waBtn) return;
    waBtn.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(waMessage());
  }

  /* ---------- البيانات ---------- */
  async function loadIndex() {
    var base = document.body.getAttribute('data-data');
    if (base == null) base = '';
    var res = await fetch(base + 'data.json', { cache: 'force-cache' });
    if (!res.ok) throw new Error('data');
    var d = await res.json();
    S.all = d;
    S.index = { govs: d.govs.map(function (g) { return { slug: g.slug, gov: g.gov, city: g.city, cityEn: g.cityEn, en: g.en }; }) };
  }
  async function loadGov(slug) {
    if (S.cache[slug]) return S.cache[slug];
    var g = null;
    for (var i = 0; i < S.all.govs.length; i++) if (S.all.govs[i].slug === slug) g = S.all.govs[i];
    if (!g) throw new Error('gov');
    if (!g.days && g.rows) g.days = g.rows;
    S.cache[slug] = g;
    return g;
  }

  function fillSelect() {
    var sel = el('gov');
    if (!sel) return;
    var html = '';
    S.index.govs.forEach(function (g) {
      var label = S.lang === 'en' ? g.en : (g.gov + ' — ' + g.city);
      html += '<option value="' + g.slug + '">' + label + '</option>';
    });
    sel.innerHTML = html;
  }

  async function pick(slug) {
    S.slug = slug;
    try { S.data = await loadGov(slug); }
    catch (e) { setBusy(false, S.lang === 'en' ? 'Could not load the times. Check your connection.' : 'مش قادر أجيب المواقيت. اتأكد من النت.'); return; }
    paintPreview(); updateWa();
  }

  /* ---------- التشغيل ---------- */
  async function init() {
    preview = el('card');
    if (!preview) return;
    pctx = preview.getContext('2d');
    pctx.direction = 'rtl';
    statusEl = el('status'); dlPng = el('dl-png'); dlPdf = el('dl-pdf'); waBtn = el('wa');

    var q = new URLSearchParams(location.search);
    if (q.get('theme') && THEMES[q.get('theme')]) S.theme = q.get('theme');

    try { await loadIndex(); } catch (e) { setBusy(false, S.lang === 'en' ? 'Could not load the governorates.' : 'مش قادر أجيب المحافظات. اتأكد من النت.'); return; }
    fillSelect();
    await ensureFonts();
    assets.brand = await loadImg(document.body.getAttribute('data-logo') || '../logo-256.webp');

    var nameEl = el('shop-name'), phoneEl = el('shop-phone'), logoEl = el('shop-logo');
    nameEl.addEventListener('input', function () { S.name = nameEl.value.slice(0, 46); paintPreview(); updateWa(); });
    phoneEl.addEventListener('input', function () {
      S.phone = phoneEl.value.replace(/[^\d٠-٩+\s-]/g, '').slice(0, 20); paintPreview(); updateWa();
    });
    logoEl.addEventListener('change', function () {
      var f = logoEl.files && logoEl.files[0];
      var box = el('logo-preview');
      if (!f) { S.logo = null; box.innerHTML = ''; paintPreview(); return; }
      if (!/^image\//.test(f.type)) { setBusy(false, S.lang === 'en' ? 'Choose an image file.' : 'اختار ملف صورة.'); return; }
      var url = URL.createObjectURL(f);
      loadImg(url).then(function (im) {
        S.logo = im;
        box.innerHTML = '';
        if (im) { var t = im.cloneNode(); t.style.cssText = 'width:100%;height:100%;object-fit:contain'; box.appendChild(t); }
        paintPreview();
      });
    });
    el('logo-clear').addEventListener('click', function (e) {
      e.preventDefault(); logoEl.value = ''; S.logo = null; el('logo-preview').innerHTML = ''; paintPreview();
    });

    el('gov').addEventListener('change', function (e) { pick(e.target.value); });

    Array.prototype.forEach.call(document.querySelectorAll('[data-theme]'), function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-theme') === S.theme);
      b.addEventListener('click', function () {
        S.theme = b.getAttribute('data-theme');
        Array.prototype.forEach.call(document.querySelectorAll('[data-theme]'), function (x) {
          x.classList.toggle('is-on', x === b);
        });
        paintPreview();
      });
    });

    dlPng.addEventListener('click', downloadPng);
    dlPdf.addEventListener('click', downloadPdf);

    var start = q.get('gov') || (S.index.govs[0] && S.index.govs[0].slug) || 'cairo';
    if (q.get('name')) { nameEl.value = q.get('name').slice(0, 46); S.name = nameEl.value; }
    if (q.get('phone')) { phoneEl.value = q.get('phone').slice(0, 20); S.phone = phoneEl.value; }
    el('gov').value = start;
    await pick(start);
    updateWa();
    document.body.classList.add('is-ready');
  }

  /* للاختبار الآلي */
  window.RKShop = { S: S, drawSheet: drawSheet, fullCanvas: fullCanvas, jpegToPdf: jpegToPdf, W: W, H: H, pick: pick };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
