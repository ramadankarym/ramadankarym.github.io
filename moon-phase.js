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
    // الاتجاه على نفس اتجاه هلال البراند اللي كان في الصفحة: النور على الشمال
    // وهو متزايد، وينقلب على اليمين بعد البدر.
    var shift = 2 * R * k * (waxing ? 1 : -1);
    var svg = document.createElementNS(NS, 'svg');
    // مش بنستخدم كلاس hero-moon: v10.css بيخفيه بـdisplay:none !important.
    svg.setAttribute('class', 'rk-moon-phase');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('width', '120');
    svg.setAttribute('height', '120');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML =
      '<defs>' +
        '<radialGradient id="rkMoonBloom" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ffd27a" stop-opacity=".30"/>' +
          '<stop offset="38%" stop-color="#ffc266" stop-opacity=".10"/>' +
          '<stop offset="100%" stop-color="#ffb347" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<radialGradient id="rkMoonBody" cx="36%" cy="30%" r="82%">' +
          '<stop offset="0%" stop-color="#fffdf4"/>' +
          '<stop offset="30%" stop-color="#fff0c8"/>' +
          '<stop offset="62%" stop-color="#f6d189"/>' +
          '<stop offset="88%" stop-color="#d8a94f"/>' +
          '<stop offset="100%" stop-color="#b98c33"/>' +
        '</radialGradient>' +
        '<mask id="rkMoonMask">' +
          '<circle cx="60" cy="60" r="50" fill="#fff"/>' +
          '<circle cx="' + (C + shift).toFixed(2) + '" cy="60" r="50" fill="#000"/>' +
        '</mask>' +
      '</defs>' +
      '<circle class="rk-moon-bloom" cx="60" cy="60" r="60" fill="url(#rkMoonBloom)"/>' +
      '<g class="rk-moon-limb" transform="rotate(-16 60 60)">' +
        '<circle cx="60" cy="60" r="50" fill="url(#rkMoonBody)" mask="url(#rkMoonMask)"/>' +
      '</g>';
    return svg;
  }


  // حركة خفيفة: الهالة بتتنفّس، والحد المنوّر بيميل درجتين ونص على ٤٦ ثانية.
  // الطور نفسه ما بيتغيّرش — الحركة على الشكل مش على الحساب. ومع
  // prefers-reduced-motion بنوقف الاتنين ونرجع للصورة الثابتة.
  function ensureMotion() {
    if (document.getElementById('rk-moon-motion')) return;
    var st = document.createElement('style');
    st.id = 'rk-moon-motion';
    st.textContent =
      '@keyframes rkMoonBreathe{0%,100%{opacity:.55}50%{opacity:.95}}' +
      '@keyframes rkMoonDrift{0%,100%{transform:rotate(-17.6deg)}50%{transform:rotate(-14.4deg)}}' +
      '.rk-moon-bloom{animation:rkMoonBreathe 9s ease-in-out infinite}' +
      '.rk-moon-limb{transform-origin:60px 60px;animation:rkMoonDrift 46s ease-in-out infinite}' +
      '@media (prefers-reduced-motion: reduce){.rk-moon-bloom,.rk-moon-limb{animation:none !important}}';
    document.head.appendChild(st);
  }

  function apply() {
    // القمر الظاهر في الهيرو هو img اللي v10.js بيركّبه جوه .fx-moon.
    var img = document.querySelector('.fx-moon img');
    if (!img || !img.parentNode) return false;
    var p = phase();
    if (!p) return true; // يوم ملتبس: الهلال الثابت زي ما هو
    var k = litFraction(p.d, p.n);
    ensureMotion();
    var svg = build(k, p.d <= p.n / 2);
    svg.setAttribute('data-hijri-day', String(p.d));
    svg.setAttribute('data-hijri-month-length', String(p.n));
    svg.setAttribute('data-illumination', k.toFixed(3));
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.display = 'block';
    img.parentNode.replaceChild(svg, img);
    return true;
  }

  // v10.js بيركّب القمر بعدنا بشوية، فبنستنى لحد ما يظهر (بحد أقصى ٤ ثواني).
  function start() {
    if (apply()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      if (apply() || tries > 60) clearInterval(timer);
    }, 100);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
