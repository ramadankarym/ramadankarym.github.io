/* رمضان كريم — أداة إمساكية المحلات
   كل حاجة بتترسم على جهاز الزائر: مفيش سيرفر، مفيش رفع، مفيش مكتبة خارجية.
   الأرقام بتيجي من shop/data/<slug>.json المولّد من نفس مصدر صفحات /imsakiyya/<slug>/. */
(function () {
  'use strict';

  /* ---------- ثوابت ---------- */
  var W = 2480, H = 3508;              // A4 عند 300 نقطة/بوصة
  var AR = '٠١٢٣٤٥٦٧٨٩';

  var EDGE = 56;                       // أمان الطبع: مفيش حبر قريب من حد الورقة
  var PAD = 92;                        // مسافة جوه الإطار

  var THEMES = {
    khayamiya: {
      paper: '#FBF3DE', ink: '#123F32', soft: '#2E5446', mute: '#5E7A6C',
      green: '#12463A', greenInk: '#FBF3DE',
      gold: '#A2762A', goldSoft: '#C6A059',
      line: '#D8C6A0', hair: '#E5D8B8',
      zebra: '#F7EDD4', fri: '#EEDCB2', col: '#F2E1B8', iftarHead: '#8C6522'
    },
    sahifa: {
      paper: '#FFFDF7', ink: '#14251F', soft: '#3A4F46', mute: '#6E7F76',
      green: '#14251F', greenInk: '#FFFDF7',
      gold: '#8E6A1E', goldSoft: '#C0A059',
      line: '#BDB6A2', hair: '#DFD9C7',
      zebra: '#FFFDF7', fri: '#F1ECDC', col: '#F7EFD9', iftarHead: '#8E6A1E'
    },
    asri: {
      paper: '#FFFFFF', ink: '#0E2A22', soft: '#2F4C42', mute: '#63766D',
      green: '#0F3B2E', greenInk: '#FFFFFF',
      gold: '#A87B24', goldSoft: '#D9B45E',
      line: '#D6D1C3', hair: '#E7E2D5',
      zebra: '#FAF7EF', fri: '#E7EFE9', col: '#F3E4BE', iftarHead: '#A87B24'
    }
  };

  var TXT = {
    ar: {
      title: 'إمساكية رمضان ١٤٤٨ هـ',
      cols: [['اليوم'], ['الإمساك'], ['الفجر'], ['الشروق'], ['الظهر'], ['العصر'], ['الإفطار', '(المغرب)'], ['العشاء'], ['ساعات', 'الصوم']],
      src: 'تقدير فلكي بطريقة الهيئة المصرية العامة للمساحة لحد ما دار الإفتاء تعلن',
      note: 'الإمساك = الفجر ناقص ٢٠ دقيقة · ساعات الصوم من الفجر للمغرب · المواقيت بتوقيت القاهرة',
      tel: 'للتواصل', gov: 'محافظة', ramadan: 'رمضان', site: 'ramadankarym.github.io'
    },
    en: {
      title: 'Ramadan 1448 Imsakiyya',
      cols: [['Day'], ['Imsak'], ['Fajr'], ['Sunrise'], ['Dhuhr'], ['Asr'], ['Iftar', '(Maghrib)'], ['Isha'], ['Fasting', 'hours']],
      src: 'Astronomical estimate by the Egyptian General Authority for Survey until Dar al-Ifta announces',
      note: 'Imsak = Fajr minus 20 minutes · Fasting hours from Fajr to Maghrib · Times are Cairo time',
      tel: 'Tel', gov: 'Governorate', ramadan: 'Ramadan', site: 'ramadankarym.github.io'
    }
  };

  /* ---------- حالة ---------- */
  var S = {
    lang: (document.documentElement.getAttribute('lang') || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar',
    index: null, cache: {}, slug: '', data: null,
    name: '', phone: '', logo: null, theme: 'asri', busy: false
  };
  var T = function () { return TXT[S.lang]; };
  function rtl() { return S.lang !== 'en'; }

  /* ---------- أدوات رسم ---------- */
  function font(weight, size, family) { return weight + ' ' + size + 'px ' + family; }
  var F_BRAND = 'Lalezar, Amiri, serif';
  var F_HEAD = 'Amiri, serif', F_UI = 'Tajawal, Cairo, sans-serif', F_NUM = 'Cairo, Tajawal, sans-serif';

  function text(ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = font(o.weight || 400, o.size || 40, o.family || F_UI);
    ctx.fillStyle = o.fill || '#000';
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'alphabetic';
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (o.max) {
      var s = o.size || 40;
      while (s > 12 && ctx.measureText(str).width > o.max) {
        s -= 2;
        ctx.font = font(o.weight || 400, s, o.family || F_UI);
      }
    }
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function widthOf(ctx, str, o) {
    ctx.save();
    ctx.font = font(o.weight || 400, o.size || 40, o.family || F_UI);
    var w = ctx.measureText(str).width;
    ctx.restore();
    return w;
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
  function fitDraw(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var s = Math.min(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* ---------- رقم التواصل: مفيش رقم وهمي على الورقة ---------- */
  function digitsOf(str) {
    return String(str || '')
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/\D/g, '');
  }
  function validPhone(str) {
    var d = digitsOf(str);
    if (d.length < 8 || d.length > 15) return '';
    if (/^(\d)\1+$/.test(d)) return '';                    // ٤٤٤٤٤٤٤ / 11111111
    if (/^0+$/.test(d)) return '';
    if (/^(0123456789|123456789|12345678|1234567890)/.test(d)) return '';
    return d;
  }

  /* ---------- سطر المحافظة (مرة واحدة لو المدينة = المحافظة) ---------- */
  function normAr(s) {
    return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A')
      .replace(/\s+/g, '').trim();
  }
  function placeLine(opt, X) {
    var gov = (opt.gov || '').trim(), city = (opt.city || '').trim();
    var govEn = (opt.govEn || '').trim(), cityEn = (opt.cityEn || '').trim();
    var line;
    if (S.lang === 'en') {
      var g = govEn || cityEn, c = cityEn || govEn;
      line = (!c || c === g) ? (g + ' Governorate') : (c + ' \u00b7 ' + g + ' Governorate');
    } else {
      line = (!city || normAr(city) === normAr(gov))
        ? (X.gov + ' ' + gov)
        : (X.gov + ' ' + gov + ' \u00b7 ' + city);
    }
    if (validPhone(opt.phone)) line += ' \u00b7 ' + X.tel + ' ' + opt.phone;
    return line;
  }

  /* ---------- اسم المحل: بخط البراند Lalezar ---------- */
  function brandFit(ctx, str, maxW, maxSize) {
    str = (str || '').trim();
    if (!str) return { size: 0, lines: [''] };
    var size = maxSize || 212;
    var w = function (t) { return widthOf(ctx, t, { weight: 400, size: size, family: F_BRAND }); };
    while (size > 120 && w(str) > maxW) size -= 4;
    if (w(str) <= maxW) return { size: size, lines: [str] };
    // اسم طويل: سطرين متوازنين
    var words = str.split(/\s+/), half = str.length / 2, acc = 0, cut = 1;
    for (var i = 0; i < words.length - 1; i++) { acc += words[i].length + 1; if (acc >= half) { cut = i + 1; break; } }
    var l1 = words.slice(0, cut).join(' '), l2 = words.slice(cut).join(' ');
    while (size > 96 && (w(l1) > maxW || w(l2) > maxW)) size -= 4;
    return { size: size, lines: [l1, l2] };
  }
  function brandWidth(ctx, fit) {
    var mx = 0;
    fit.lines.forEach(function (l) {
      mx = Math.max(mx, widthOf(ctx, l, { weight: 400, size: fit.size, family: F_BRAND }));
    });
    return mx;
  }
  function brandName(ctx, str, cx, cy, maxW, fill, maxSize) {
    var fit = brandFit(ctx, str, maxW, maxSize);
    if (!fit.size) return 0;
    if (fit.lines.length === 1) {
      text(ctx, fit.lines[0], cx, cy, { size: fit.size, weight: 400, family: F_BRAND, fill: fill, base: 'middle' });
    } else {
      text(ctx, fit.lines[0], cx, cy - fit.size * 0.42, { size: fit.size, weight: 400, family: F_BRAND, fill: fill, base: 'middle' });
      text(ctx, fit.lines[1], cx, cy + fit.size * 0.52, { size: fit.size, weight: 400, family: F_BRAND, fill: fill, base: 'middle' });
    }
    return brandWidth(ctx, fit);
  }

  /* ---------- اللوجو: قص دايري حقيقي على الصورة نفسها (cover)، من غير أي حدود ---------- */
  function logoCircle(ctx, T, cx, cy, D, img, cut, full) {
    if (!img) {
      var R = D * 0.3;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = T.gold; ctx.fill();
      ctx.beginPath(); ctx.arc(cx + R * 0.42, cy - R * 0.3, R * 0.92, 0, Math.PI * 2); ctx.fillStyle = cut; ctx.fill();
      ctx.restore();
      return;
    }
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    /* full = لوجو البراند: بيتـرسم كامل بنسبة أبعاده، مفيش قص دايرة ولا cover
       (الماسورة والعجل برة الدايرة). الأيقونات التانية بتفضل مقصوصة دايرة. */
    var k = full ? Math.min(D / iw, D / ih) : Math.max(D / iw, D / ih);
    var dw = iw * k, dh = ih * k;
    ctx.save();
    if (!full) { ctx.beginPath(); ctx.arc(cx, cy, D / 2, 0, Math.PI * 2); ctx.clip(); }
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  /* ---------- اللوجو ---------- */
  function logoBox(ctx, T, cx, cy, size, img, opts) {
    opts = opts || {};
    var r = size / 2;
    if (opts.disc) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = opts.disc; ctx.fill();
      ctx.strokeStyle = opts.ring || T.gold; ctx.lineWidth = opts.ringW || 5; ctx.stroke();
      ctx.restore();
    }
    if (img) {
      var inner = size * (opts.disc ? 0.8 : 1);
      fitDraw(ctx, img, cx - inner / 2, cy - inner / 2, inner, inner);
      return;
    }
    // مفيش لوجو مرفوع: هلال ذهبي مكانه
    var ccx = cx, ccy = cy + size * 0.02, R = size * 0.3;
    ctx.save();
    ctx.beginPath(); ctx.arc(ccx, ccy, R, 0, Math.PI * 2);
    ctx.fillStyle = opts.moon || T.gold; ctx.fill();
    ctx.beginPath(); ctx.arc(ccx + R * 0.42, ccy - R * 0.3, R * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = opts.moonCut || T.paper; ctx.fill();
    ctx.restore();
  }

  /* ---------- الجدول ---------- */
  function colBoxes(x0, x1, dayW) {
    var total = x1 - x0, colW = (total - dayW) / 8, boxes = [], r = rtl();
    for (var i = 0; i < 9; i++) {
      if (i === 0) boxes.push(r ? [x0 + total - dayW, dayW] : [x0, dayW]);
      else {
        var j = i - 1;
        boxes.push(r ? [x0 + total - dayW - (j + 1) * colW, colW] : [x0 + dayW + j * colW, colW]);
      }
    }
    return boxes;
  }

  function drawTable(ctx, T, X, opt, cfg) {
    var days = opt.days, n = days.length;
    var boxes = colBoxes(cfg.x0, cfg.x1, cfg.dayW);
    var total = cfg.x1 - cfg.x0;
    var top = cfg.top, hh = cfg.headH, rh = cfg.rowH;
    var bottom = top + hh + n * rh;
    var IF = 6;                                     // عمود الإفطار
    var r = rtl();

    // خلفية عمود الإفطار: العين تلاقيه الأول
    ctx.save();
    ctx.fillStyle = cfg.iftarFill;
    ctx.fillRect(boxes[IF][0], top, boxes[IF][1], bottom - top);
    if (cfg.dayFill) { ctx.fillStyle = cfg.dayFill; ctx.fillRect(boxes[0][0], top, boxes[0][1], bottom - top); }
    ctx.restore();

    // رأس الجدول
    ctx.fillStyle = cfg.headFill;
    ctx.fillRect(cfg.x0, top, total, hh);
    ctx.fillStyle = cfg.iftarHeadFill;
    ctx.fillRect(boxes[IF][0], top, boxes[IF][1], hh);

    for (var i = 0; i < 9; i++) {
      var b = boxes[i], lines = X.cols[i];
      var fill = (i === IF) ? cfg.iftarHeadInk : cfg.headInk;
      var lh = cfg.headSize * 1.06;
      var y0 = top + hh / 2 - ((lines.length - 1) * lh) / 2;
      for (var L = 0; L < lines.length; L++) {
        var ls = cfg.headSize;
        while (ls > 18 && widthOf(ctx, lines[L], { weight: 700, size: ls, family: F_UI }) > b[1] - 16) ls -= 1;
        text(ctx, lines[L], b[0] + b[1] / 2, y0 + L * lh, { size: ls, weight: 700, fill: fill, base: 'middle' });
      }
    }

    // الصفوف
    for (var row = 0; row < n; row++) {
      var d = days[row];
      var y = top + hh + row * rh, cy = y + rh / 2;
      ctx.save();
      ctx.fillStyle = d.friday ? T.fri : (cfg.zebra && row % 2 ? T.zebra : T.paper);
      ctx.fillRect(cfg.x0, y, total, rh);
      if (cfg.iftarFill) { ctx.fillStyle = cfg.iftarFill; ctx.fillRect(boxes[IF][0], y, boxes[IF][1], rh); }
      if (cfg.dayFill) { ctx.fillStyle = cfg.dayFill; ctx.fillRect(boxes[0][0], y, boxes[0][1], rh); }
      if (d.friday && cfg.fridayBar) {
        ctx.fillStyle = T.gold;
        var bx = r ? cfg.x1 - 10 : cfg.x0;
        ctx.fillRect(bx, y + 2, 10, rh - 4);
      }
      ctx.strokeStyle = cfg.rowLine;
      ctx.lineWidth = cfg.rowLineW;
      ctx.beginPath(); ctx.moveTo(cfg.x0, y + rh); ctx.lineTo(cfg.x1, y + rh); ctx.stroke();
      ctx.restore();

      // اليوم والتاريخ
      var dayLabel = S.lang === 'en' ? (d.n + ' ' + X.ramadan) : (ar(d.n) + ' ' + X.ramadan);
      var dateLabel = S.lang === 'en' ? (d.wdEn + ' ' + d.dtEn) : (d.wd + ' ' + d.dt);
      var dayInk = d.friday ? T.green : T.ink;
      text(ctx, dayLabel, boxes[0][0] + boxes[0][1] / 2, cy - rh * 0.15, { size: cfg.daySize, weight: 700, fill: dayInk, max: boxes[0][1] - 26, base: 'middle' });
      text(ctx, dateLabel, boxes[0][0] + boxes[0][1] / 2, cy + rh * 0.21, { size: cfg.dateSize, weight: 400, fill: d.friday ? T.soft : T.mute, max: boxes[0][1] - 20, base: 'middle' });

      // المواقيت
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
        var col = k + 1;
        var strong = (k === 5);
        text(ctx, vals[k], boxes[col][0] + boxes[col][1] / 2, cy, {
          size: strong ? cfg.iftarSize : cfg.cellSize,
          weight: 700,
          family: F_NUM,
          fill: T.ink,
          base: 'middle',
          max: boxes[col][1] - 12
        });
      }
    }

    // خطوط الأعمدة والإطار
    ctx.save();
    ctx.strokeStyle = cfg.vLine;
    ctx.lineWidth = cfg.vLineW;
    for (var v = 1; v < 9; v++) {
      var gx = boxes[v][0];
      ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke();
    }
    // حد تقيل بين عمود اليوم وباقي الجدول
    ctx.strokeStyle = cfg.edgeLine;
    ctx.lineWidth = cfg.edgeLineW;
    ctx.beginPath();
    var sepX = r ? boxes[0][0] : boxes[0][0] + boxes[0][1];
    ctx.moveTo(sepX, top); ctx.lineTo(sepX, bottom);
    ctx.stroke();
    // حد ذهبي على جنبي عمود الإفطار
    if (cfg.iftarRule) {
      ctx.strokeStyle = cfg.iftarRule;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(boxes[IF][0], top); ctx.lineTo(boxes[IF][0], bottom);
      ctx.moveTo(boxes[IF][0] + boxes[IF][1], top); ctx.lineTo(boxes[IF][0] + boxes[IF][1], bottom);
      ctx.stroke();
    }
    // إطار الجدول
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = cfg.borderW;
    ctx.strokeRect(cfg.x0, top, total, bottom - top);
    ctx.beginPath(); ctx.moveTo(cfg.x0, top + hh); ctx.lineTo(cfg.x1, top + hh); ctx.stroke();
    ctx.restore();
  }

  /* ---------- التذييل ---------- */
  function brandRow(ctx, T, opt, cx, cy, color, size) {
    var bw = size || 54, gap = 18, fs = Math.round(bw * 0.5);
    var tw = widthOf(ctx, T.site, { weight: 500, size: fs, family: F_UI });
    var startX = cx - (bw + gap + tw) / 2;
    if (opt.brand) fitDraw(ctx, opt.brand, startX, cy - bw / 2, bw, bw);
    text(ctx, T.site, startX + bw + gap, cy, { size: fs, weight: 500, fill: color, align: 'left', base: 'middle' });
  }

  /* ================= الاتجاه ١: خيامية ================= */
  function drawKhayamiya(ctx, T, X, opt) {
    var n = opt.days.length;
    var x0 = EDGE + PAD, x1 = W - EDGE - PAD, total = x1 - x0, cx = W / 2;
    ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);

    // إطار
    ctx.strokeStyle = T.gold; ctx.lineWidth = 6;
    ctx.strokeRect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE);
    ctx.strokeStyle = T.goldSoft; ctx.lineWidth = 2;
    ctx.strokeRect(EDGE + 14, EDGE + 14, W - 2 * EDGE - 28, H - 2 * EDGE - 28);

    // شريط خيامية فوق وتحت
    var bandW = W - 2 * EDGE - 28;
    khayamiyaBand(ctx, T, EDGE + 14, EDGE + 14, bandW, 60, 1);
    khayamiyaBand(ctx, T, EDGE + 14, H - EDGE - 14 - 74, bandW, 74, -1);

    // أركان
    [[EDGE + 52, EDGE + 52], [W - EDGE - 52, EDGE + 52], [EDGE + 52, H - EDGE - 52], [W - EDGE - 52, H - EDGE - 52]].forEach(function (p) {
      eightStar(ctx, p[0], p[1], 26, T.paper, T.gold, 2.4);
      eightStar(ctx, p[0], p[1], 11, T.gold, null);
    });

    // الهيدر: اللوجو، ثم لافتة المحل بمقاس الاسم نفسه، ثم المحافظة، ثم العنوان
    logoCircle(ctx, T, cx, 200, 142, opt.logo || opt.brand, T.paper, !opt.logo);

    // لافتة المحل: عرضها على مقاس الاسم عشان مفيش هواء حواليه
    var cityLine = placeLine(opt, X);
    var fit = brandFit(ctx, opt.name || '', total - 300, 210);
    var nameW = brandWidth(ctx, fit);
    var cityW = widthOf(ctx, cityLine, { size: 40, weight: 500, family: F_UI });
    var plateW = Math.min(total, Math.max(nameW + 260, cityW + 240, total * 0.6));
    var twoLines = fit.lines.length > 1;
    var plateH = twoLines ? 384 : 266;
    var pTop = 270, pBot = pTop + plateH, px0 = cx - plateW / 2;
    ctx.fillStyle = T.green;
    ctx.fillRect(px0, pTop, plateW, plateH);
    ctx.strokeStyle = T.goldSoft; ctx.lineWidth = 2;
    ctx.strokeRect(px0 + 12, pTop + 12, plateW - 24, plateH - 24);
    brandName(ctx, opt.name || '', cx, twoLines ? pTop + plateH * 0.40 : pTop + plateH * 0.42, plateW - 150, T.greenInk, 210);
    text(ctx, cityLine, cx, pBot - 44, { size: 40, weight: 700, fill: '#F3E7CB', max: plateW - 120, base: 'middle' });

    // العنوان مع خط ذهبي على جنبه
    var titleY = pBot + 64;
    var tSize = 64;
    var tW = widthOf(ctx, X.title, { weight: 700, size: tSize, family: F_HEAD });
    var gap = 56, seg = Math.min(300, (total - tW) / 2 - gap - 40);
    ctx.save();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - tW / 2 - gap, titleY); ctx.lineTo(cx - tW / 2 - gap - seg, titleY);
    ctx.moveTo(cx + tW / 2 + gap, titleY); ctx.lineTo(cx + tW / 2 + gap + seg, titleY);
    ctx.stroke();
    ctx.restore();
    eightStar(ctx, cx - tW / 2 - gap - seg - 14, titleY - 26, 10, T.gold, null);
    eightStar(ctx, cx + tW / 2 + gap + seg + 14, titleY - 26, 10, T.gold, null);
    text(ctx, X.title, cx, titleY, { size: tSize, weight: 700, family: F_HEAD, fill: T.green, base: 'middle' });

    // الجدول
    var top = titleY + 44, headH = 92;
    var rowH = Math.floor((3160 - top - headH) / n);
    drawTable(ctx, T, X, opt, {
      x0: x0, x1: x1, dayW: 404, top: top, headH: headH, rowH: rowH,
      headFill: T.green, headInk: T.greenInk, iftarHeadFill: T.iftarHead, iftarHeadInk: '#FBF3DE',
      iftarFill: T.col, dayFill: T.zebra,
      zebra: true, fridayBar: true, iftarRule: T.gold,
      rowLine: T.line, rowLineW: 1.8, vLine: T.line, vLineW: 1.8,
      edgeLine: T.green, edgeLineW: 4, border: T.green, borderW: 4,
      headSize: 31, cellSize: 52, iftarSize: 56, daySize: 36, dateSize: 25
    });

    // التذييل
    var ty = top + headH + n * rowH;
    ctx.save();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x0 + 90, ty + 34); ctx.lineTo(x1 - 90, ty + 34); ctx.stroke();
    ctx.restore();
    text(ctx, X.src, cx, ty + 80, { size: 33, weight: 700, fill: T.ink, max: total - 40 });
    text(ctx, X.note, cx, ty + 120, { size: 26, weight: 500, fill: T.soft, max: total - 40 });
    brandRow(ctx, X, opt, cx, ty + 168, T.ink, 50);
  }

  function khayamiyaBand(ctx, T, x, y, w, h, dir) {
    ctx.save();
    ctx.fillStyle = 'rgba(18,70,58,.06)';
    ctx.fillRect(x, y, w, h);
    var unit = 84;
    for (var px = x; px < x + w - 1; px += unit) {
      var x2 = Math.min(px + unit, x + w);
      ctx.beginPath();
      if (dir > 0) { ctx.moveTo(px, y + h); ctx.lineTo((px + x2) / 2, y + 4); ctx.lineTo(x2, y + h); }
      else { ctx.moveTo(px, y); ctx.lineTo((px + x2) / 2, y + h - 4); ctx.lineTo(x2, y); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(162,118,42,.18)'; ctx.fill();
      ctx.strokeStyle = 'rgba(162,118,42,.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();
  }

  /* ================= الاتجاه ٢: صحيفة ================= */
  function drawSahifa(ctx, T, X, opt) {
    var n = opt.days.length;
    var x0 = EDGE + PAD, x1 = W - EDGE - PAD, total = x1 - x0, cx = W / 2;
    ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);

    // الهيدر: مطبوعة صحفية
    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, 132); ctx.lineTo(x1, 132); ctx.stroke();
    ctx.strokeStyle = T.hair; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x0, 142); ctx.lineTo(x1, 142); ctx.stroke();
    ctx.restore();

    logoCircle(ctx, T, cx, 208, 150, opt.logo || opt.brand, T.paper, !opt.logo);

    brandName(ctx, opt.name || '', cx, 420, total - 30, T.ink, 208);

    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x0, 588); ctx.lineTo(x1, 588); ctx.stroke();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x0, 604); ctx.lineTo(x1, 604); ctx.stroke();
    ctx.restore();

    var cityLine = placeLine(opt, X) + ' · ' + X.title;
    eightStar(ctx, x0 + 16, 656, 11, T.gold, null);
    eightStar(ctx, x1 - 16, 656, 11, T.gold, null);
    text(ctx, cityLine, cx, 656, { size: 40, weight: 500, fill: T.soft, base: 'middle', max: total - 110 });

    var top = 708, headH = 88;
    var rowH = Math.floor((3160 - top - headH) / n);
    drawTable(ctx, T, X, opt, {
      x0: x0, x1: x1, dayW: 388, top: top, headH: headH, rowH: rowH,
      headFill: '#F5F0E1', headInk: T.ink, iftarHeadFill: T.col, iftarHeadInk: T.ink,
      iftarFill: T.col, dayFill: null,
      zebra: false, fridayBar: true, iftarRule: T.gold,
      rowLine: T.line, rowLineW: 1.8, vLine: T.line, vLineW: 1.8,
      edgeLine: T.ink, edgeLineW: 4, border: T.ink, borderW: 4,
      headSize: 30, cellSize: 50, iftarSize: 54, daySize: 35, dateSize: 25
    });

    var ty = top + headH + n * rowH;
    ctx.save();
    ctx.strokeStyle = T.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x0, ty + 36); ctx.lineTo(x1, ty + 36); ctx.stroke();
    ctx.restore();
    text(ctx, X.src, cx, ty + 84, { size: 30, weight: 700, fill: T.ink, max: total - 60 });
    text(ctx, X.note, cx, ty + 122, { size: 25, weight: 500, fill: T.soft, max: total - 60 });
    brandRow(ctx, X, opt, cx, ty + 178, T.ink, 48);
  }

  /* ================= الاتجاه ٣: عصري ================= */
  function drawAsri(ctx, T, X, opt) {
    var n = opt.days.length;
    var x0 = EDGE + PAD, x1 = W - EDGE - PAD, total = x1 - x0, cx = W / 2;
    ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);

    // بلوك علوي
    var blockTop = EDGE, blockH = 330;
    ctx.fillStyle = T.green;
    ctx.fillRect(EDGE, blockTop, W - 2 * EDGE, blockH);
    ctx.fillStyle = T.gold;
    ctx.fillRect(EDGE, blockTop, W - 2 * EDGE, 12);

    // لوجو يمين، الاسم على شماله
    var logoSize = 224;
    var logoCx = W - EDGE - 84 - logoSize / 2;
    logoCircle(ctx, T, logoCx, blockTop + blockH / 2, logoSize, opt.logo || opt.brand, T.green, !opt.logo);

    var nameRight = logoCx - logoSize / 2 - 64;
    var nameMax = nameRight - (EDGE + 470);
    var nm = (opt.name || '').trim() || ' ';
    var nSize = 196;
    while (nSize > 96 && widthOf(ctx, nm, { weight: 400, size: nSize, family: F_BRAND }) > nameMax) nSize -= 4;
    ctx.save();
    ctx.font = font(400, nSize, F_BRAND);
    ctx.fillStyle = T.greenInk;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.direction = rtl() ? 'rtl' : 'ltr';
    ctx.fillText(nm, nameRight, blockTop + 140);
    ctx.restore();

    var cityLine = placeLine(opt, X);
    text(ctx, cityLine, nameRight, blockTop + 262, { size: 44, weight: 500, fill: T.goldSoft, align: 'right', base: 'middle', max: nameMax });

    // سنة هجرية على شمال البلوك
    var yearX = EDGE + 240;
    ctx.save();
    ctx.strokeStyle = 'rgba(217,180,94,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(EDGE + 470, blockTop + 54); ctx.lineTo(EDGE + 470, blockTop + blockH - 54); ctx.stroke();
    ctx.restore();
    text(ctx, S.lang === 'en' ? '1448' : '١٤٤٨', yearX, blockTop + 165, { size: 132, weight: 400, family: F_BRAND, fill: '#F1E7CE', base: 'middle' });

    // سطر العنوان
    text(ctx, X.title, x1, 436, { size: 66, weight: 700, family: F_HEAD, fill: T.ink, align: 'right', base: 'middle' });
    ctx.save();
    ctx.strokeStyle = T.gold; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, 486); ctx.lineTo(x1, 486); ctx.stroke();
    ctx.restore();

    var top = 532, headH = 100;
    var rowH = Math.floor((3160 - top - headH) / n);
    drawTable(ctx, T, X, opt, {
      x0: x0, x1: x1, dayW: 408, top: top, headH: headH, rowH: rowH,
      headFill: T.green, headInk: T.greenInk, iftarHeadFill: T.iftarHead, iftarHeadInk: T.ink,
      iftarFill: T.col, dayFill: T.zebra,
      zebra: true, fridayBar: true, iftarRule: T.green,
      rowLine: T.line, rowLineW: 1.8, vLine: T.line, vLineW: 1.8,
      edgeLine: T.green, edgeLineW: 4, border: T.green, borderW: 4,
      headSize: 31, cellSize: 51, iftarSize: 55, daySize: 36, dateSize: 25
    });

    // تذييل: بلوك أخضر
    var ty = top + headH + n * rowH;
    var fTop = ty + 40, fBot = H - EDGE;
    ctx.fillStyle = T.green;
    ctx.fillRect(EDGE, fTop, W - 2 * EDGE, fBot - fTop);
    ctx.fillStyle = T.gold;
    ctx.fillRect(EDGE, fTop, W - 2 * EDGE, 10);
    text(ctx, X.src, cx, fTop + 72, { size: 31, weight: 700, fill: T.greenInk, max: W - 2 * EDGE - 160 });
    text(ctx, X.note, cx, fTop + 118, { size: 25, weight: 500, fill: '#E8DFC6', max: W - 2 * EDGE - 160 });
    brandRow(ctx, X, opt, cx, fTop + 186, '#F1E7CE', 50);
  }

  function ar(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  /* ---------- الرسم الكامل ---------- */
  function drawSheet(ctx, scale, opt) {
    var T = THEMES[opt.theme] || THEMES.asri;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.scale(scale, scale);
    ctx.direction = rtl() ? 'rtl' : 'ltr';
    ctx.textBaseline = 'alphabetic';
    var X = TXT[S.lang];
    if (opt.theme === 'khayamiya') drawKhayamiya(ctx, T, X, opt);
    else if (opt.theme === 'sahifa') drawSahifa(ctx, T, X, opt);
    else drawAsri(ctx, T, X, opt);
    ctx.restore();
  }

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
    var need = ['400 40px Amiri', '700 40px Amiri', '400 40px Tajawal', '500 40px Tajawal', '700 40px Tajawal',
      '400 40px Lalezar', '500 40px Cairo', '700 40px Cairo'];
    return Promise.all(need.map(function (f) { return document.fonts.load(f, 'ابجدهوز ١٢٣٤').catch(function () {}); }))
      .then(function () { return document.fonts.ready; }).catch(function () {});
  }

  /* ---------- واجهة الصفحة ---------- */
  var el = function (id) { return document.getElementById(id); };
  var WA_NUMBER = '201153241150';      // رقم المشروع (قرار حمادة ٢ يناير ٢٠٢٧) — مش رقم شخصي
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
