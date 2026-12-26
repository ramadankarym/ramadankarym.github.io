// هلال الهيرو بيتغيّر مع طور القمر الحقيقي.
// الطور بيتحسب من يوم الشهر الهجري اللي جاي من hijri.js بتاعنا (نفس الملف اللي
// بيغذّي التقويم والعداد) — مفيش صورة ثابتة ومفيش API خارجي.
// k = نسبة الجزء المنوّر = (1 - cos(2π(d-1)/N)) / 2، وN طول الشهر (٢٩ أو ٣٠).
// يوم ١ = هلال رفيع (بنحطّ حد أدنى ٥٪ عشان ما يختفيش)، ونص الشهر = بدر، وآخر
// الشهر = هلال تاني من الناحية التانية.
// لو اليوم الهجري مش معروف (hijri.js مالوش شهر مطابق، أو اليوم خارج ١..N)
// سايبين الهلال الثابت اللي في الصفحة زي ما هو — مش بنرسم طور غلط.
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  function forcedDay() {
    try {
      var v = new URLSearchParams(location.search).get('moon');
      if (v && /^\d{1,2}$/.test(v)) return Math.min(30, Math.max(1, parseInt(v, 10)));
    } catch (e) { /* بيئة قديمة من غير URLSearchParams */ }
    return 0;
  }

  function phase() {
    var forced = forcedDay();
    if (!window.RKHijri) return forced ? { d: forced, n: 30 } : null;
    var h = window.RKHijri.fromMs(Date.now());
    var d = forced;
    var n = 30;
    if (h && h.d) {
      n = window.RKHijri.monthLength(h.y, h.m) || 30;
      if (!d) d = h.d;
    } else if (!d) {
      return null;
    }
    if (!(d >= 1 && d <= n)) return null;
    return { d: d, n: n };
  }

  function litFraction(d, n) {
    var k = (1 - Math.cos((2 * Math.PI * (d - 1)) / n)) / 2;
    return Math.min(1, Math.max(0.05, k));
  }

  function build(k, waxing) {
    var R = 52;
    var C = 60;
    var shift = 2 * R * k * (waxing ? -1 : 1); // متزايد: النور على اليمين
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hero-moon');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('width', '120');
    svg.setAttribute('height', '120');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML =
      '<defs>' +
        '<radialGradient id="rkMoonLit" cx="38%" cy="34%" r="72%">' +
          '<stop offset="0%" stop-color="#fff4d2"/>' +
          '<stop offset="55%" stop-color="#f2cb6d"/>' +
          '<stop offset="100%" stop-color="#c79a3e"/>' +
        '</radialGradient>' +
        '<mask id="rkMoonMask">' +
          '<circle cx="60" cy="60" r="52" fill="#fff"/>' +
          '<circle cx="' + (C + shift).toFixed(2) + '" cy="60" r="52" fill="#000"/>' +
        '</mask>' +
      '</defs>' +
      '<circle cx="60" cy="60" r="52" fill="url(#rkMoonLit)" mask="url(#rkMoonMask)"/>' +
      '<circle cx="60" cy="60" r="52" fill="none" stroke="rgba(242,203,109,.30)" stroke-width="1"/>';
    return svg;
  }

  function apply() {
    var img = document.querySelector('img.hero-moon');
    if (!img || !img.parentNode) return;
    var p = phase();
    if (!p) return; // يوم ملتبس: الهلال الثابت زي ما هو
    var k = litFraction(p.d, p.n);
    var svg = build(k, p.d <= p.n / 2);
    svg.setAttribute('data-hijri-day', String(p.d));
    svg.setAttribute('data-hijri-month-length', String(p.n));
    svg.setAttribute('data-illumination', k.toFixed(3));
    img.parentNode.replaceChild(svg, img);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
