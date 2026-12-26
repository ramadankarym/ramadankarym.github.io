// قمر الهيرو بيعرض الطور الحقيقي، ذهبي، وبيتحرك بهدوء.
// الطور بيتحسب من يوم الشهر الهجري اللي جاي من hijri.js بتاعنا (نفس الملف اللي
// بيغذّي التقويم والعداد) — مفيش صورة ثابتة ومفيش API خارجي.
//   phase = 2π(d−1)/N   ·   k = (1 − cos phase)/2   ·   N طول الشهر (٢٩ أو ٣٠)
// الحد الفاصل (terminator) بيتـرسم كقوس بيضاوي نص قطره الأفقي |cos phase|·R —
// ده الشكل الحقيقي مش قرص مسطّح ولا هلال مرسوم.
// اتجاه النور مثبّت على اتجاه اللوجو (الشمال) طول الشهر — قرار صاحب الموقع،
// مش الفلك. النسبة نفسها (k) هي الحقيقية بتاعة اليوم الهجري، اللي بيتغيّر هو الجانب بس.
// لو اليوم الهجري مش معروف (مفيش شهر مطابق، أو اليوم برّه ١..N) سايبين الهلال
// الثابت اللي في الصفحة زي ما هو — مش بنرسم طور غلط.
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
    // النسبة الحقيقية، بحد أدنى ١٨٪: هلال أول يوم حقيقته ٠–٣٪ وبيبقى قرص مطفي على ١١٨ بكسل.
    return Math.min(1, Math.max(0.18, k));
  }

  function build(k) {
    var R = 50;
    // نص القطر الأفقي للحد الفاصل. لازم يتقاس من نفس النسبة المرسومة k
    // (a/R = |1−2k|): لو اتقاس من الطور الخام، اليوم اللي النسبة بتتقصّ فيه
    // بيرسم قوس على الليمب بالظبط والنور بيختفي خالص.
    var a = Math.abs(1 - 2 * k) * R;
    // الليمب المنوّر دايمًا الشمال (زي اللوجو). القوس الراجع لازم ينحى نفس
    // ناحية الليمب في الهلال، والعكس في الأحدب.
    var limbSweep = 0;
    var backSweep = k < 0.5 ? 1 : 0;
    var litPath = 'M 60 10 A 50 50 0 0 ' + limbSweep + ' 60 110 A ' + a.toFixed(2) + ' 50 0 0 ' + backSweep + ' 60 10 Z';

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'rk-moon-phase');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('width', '120');
    svg.setAttribute('height', '120');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML =
      '<defs>' +
        '<radialGradient id="rkMoonGold" cx="36%" cy="30%" r="80%">' +
          '<stop offset="0%" stop-color="#ffeec2"/>' +
          '<stop offset="30%" stop-color="#f4cf74"/>' +
          '<stop offset="66%" stop-color="#dcaa4c"/>' +
          '<stop offset="100%" stop-color="#a87b2b"/>' +
        '</radialGradient>' +
        '<radialGradient id="rkMoonShade" cx="36%" cy="30%" r="80%">' +
          '<stop offset="0%" stop-color="#6d4c16"/>' +
          '<stop offset="70%" stop-color="#3b2809"/>' +
          '<stop offset="100%" stop-color="#231605"/>' +
        '</radialGradient>' +
        '<radialGradient id="rkMoonBloom" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ffd27a" stop-opacity=".30"/>' +
          '<stop offset="40%" stop-color="#ffc266" stop-opacity=".11"/>' +
          '<stop offset="100%" stop-color="#ffb347" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<clipPath id="rkMoonDisc"><circle cx="60" cy="60" r="50"/></clipPath>' +
      '</defs>' +
      '<circle class="rk-moon-bloom" cx="60" cy="60" r="62" fill="url(#rkMoonBloom)"/>' +
      '<g class="rk-moon-limb" transform="rotate(-12 60 60)">' +
        '<circle cx="60" cy="60" r="50" fill="url(#rkMoonShade)"/>' +
        '<g clip-path="url(#rkMoonDisc)">' +
          '<path d="' + litPath + '" fill="url(#rkMoonGold)"/>' +
          '<g fill="#7a5316" opacity=".16">' +
            '<ellipse cx="44" cy="38" rx="13" ry="9"/>' +
            '<ellipse cx="73" cy="64" rx="11" ry="7"/>' +
            '<ellipse cx="52" cy="80" rx="9" ry="6"/>' +
          '</g>' +
          '<circle cx="60" cy="60" r="49.5" fill="none" stroke="rgba(255,225,160,.16)" stroke-width="1"/>' +
        '</g>' +
      '</g>';
    return svg;
  }

  // حركة خفيفة: الهالة بتتنفّس، والحد المنوّر بيميل درجة ونص على ٥٢ ثانية.
  // الطور نفسه ما بيتغيّرش — الحركة على الشكل مش على الحساب. ومع
  // prefers-reduced-motion بنوقف الاتنين ونرجع للصورة الثابتة.
  function ensureMotion() {
    if (document.getElementById('rk-moon-motion')) return;
    var st = document.createElement('style');
    st.id = 'rk-moon-motion';
    st.textContent =
      '@keyframes rkMoonBreathe{0%,100%{opacity:.55}50%{opacity:.95}}' +
      '@keyframes rkMoonDrift{0%,100%{transform:rotate(-13.2deg)}50%{transform:rotate(-10.8deg)}}' +
      '.rk-moon-bloom{animation:rkMoonBreathe 9s ease-in-out infinite}' +
      '.rk-moon-limb{transform-origin:60px 60px;animation:rkMoonDrift 52s ease-in-out infinite}' +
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
    var svg = build(k);
    svg.setAttribute('data-hijri-day', String(p.d));
    svg.setAttribute('data-hijri-month-length', String(p.n));
    svg.setAttribute('data-illumination', k.toFixed(3));
    svg.setAttribute('data-illumination-real', ((1 - Math.cos((2 * Math.PI * (p.d - 1)) / p.n)) / 2).toFixed(3));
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
