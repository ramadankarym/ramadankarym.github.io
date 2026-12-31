/* Microsoft Clarity — خرائط حرارة وتسجيلات جزء من الجلسات، عشان نعرف نصلّح اللي بيلخبط الزوار.
   مشروع Clarity: zwny0iad8d · ملف واحد بيتحمّل على كل صفحات الموقع.

   مفيش تحميل ولا كوكيز قبل موافقة الزائر:
   - مفيش اختيار محفوظ  → شريط صغير في آخر الصفحة، موافقة أو رفض.
   - موافق              → بنحمّل Clarity ونحفظ الاختيار على جهازه.
   - رافض               → مفيش تحميل ولا كوكيز، والاختيار محفوظ.
   - «عدم التتبع» أو Global Privacy Control مفعّل → مفيش تحميل ولا شريط.
   - جوه إطار (iframe)  → مفيش شريط ومفيش تحميل.
   التفاصيل: /privacy/ */
(function () {
  'use strict';
  // جوه التطبيق المثبّت مفيش تحليلات خالص: لا Clarity ولا شريط موافقة.
  var app = false;
  try { app = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) {}
  if (app) return;
  // Clarity على الصفحات العربية بس. الشريط نصه عربي، وطلع فوق محتوى فرنسي/تركي/أردي
  // (حمادة شافه في /fr/). الصفحات التانية بتاخد GoatCounter من gc.js، ومن غير شريط.
  var lang = (document.documentElement.getAttribute('lang') || 'ar').toLowerCase();
  if (lang.indexOf('ar') !== 0) return;
  var KEY = 'rk-clarity-consent', PROJECT = 'zwny0iad8d', loaded = false;

  function loadClarity() {
    if (loaded) return; loaded = true;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', PROJECT);
  }

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var choice = read();
  if (choice === 'granted') { loadClarity(); return; }
  if (choice === 'denied') return;
  if (navigator.globalPrivacyControl === true) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1') return;
  if (window.top !== window.self) return;

  var isEn = lang.indexOf('en') === 0;
  var T = isEn ? {
    text: 'We use Microsoft Clarity to see how the page is used.',
    ok: 'Allow', no: 'No thanks', more: 'Details', label: 'Cookies and analytics'
  } : {
    text: 'بنستخدم Clarity عشان نعرف نصلّح اللي بيلخبط الزوار.',
    ok: 'موافق', no: 'لأ شكرًا', more: 'التفاصيل', label: 'الكوكيز والإحصاءات'
  };
  var href = isEn ? '/en/privacy/' : '/privacy/';

  function show() {
    if (document.querySelector('.rk-consent')) return;
    var css = document.createElement('style');
    css.id = 'rk-consent-css';
    css.textContent =
      '.rk-consent{position:fixed;inset-inline:0;bottom:0;z-index:2147483000;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 14px;padding:12px 16px;background:rgba(7,27,23,.97);border-top:1px solid rgba(228,199,131,.5);color:#f5deb0;font-family:inherit;font-size:14px;line-height:1.55;box-shadow:0 -6px 24px rgba(0,0,0,.35)}' +
      '.rk-consent p{margin:0;max-width:min(62ch,100%);text-align:start}' +
      '.rk-consent a{color:#e4c783;text-decoration:underline}' +
      '.rk-consent .rk-consent-btns{display:flex;gap:8px;flex:none}' +
      '.rk-consent button{font:inherit;font-weight:700;border-radius:999px;padding:9px 18px;min-height:42px;cursor:pointer}' +
      '.rk-consent button:focus-visible{outline:2px solid #f5deb0;outline-offset:2px}' +
      '.rk-consent .rk-ok{background:#e4c783;color:#071b17;border:1px solid #e4c783}' +
      '.rk-consent .rk-no{background:transparent;color:#f5deb0;border:1px solid rgba(228,199,131,.6)}' +
      '@media (max-width:420px){.rk-consent{padding:10px 12px;font-size:13.5px}.rk-consent button{padding:8px 14px;min-height:40px}}';
    document.head.appendChild(css);

    var bar = document.createElement('div');
    bar.className = 'rk-consent';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', T.label);
    bar.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    bar.innerHTML = '<p>' + T.text + ' <a href="' + href + '">' + T.more + '</a></p>' +
      '<span class="rk-consent-btns">' +
      '<button type="button" class="rk-ok">' + T.ok + '</button>' +
      '<button type="button" class="rk-no">' + T.no + '</button></span>';
    document.body.appendChild(bar);

    /* الشريط ثابت في الآخر، فبنحجز مساحته تحت الصفحة عشان ميجاش على المحتوى. */
    function reserve() { document.body.style.paddingBottom = bar.offsetHeight + 'px'; }
    reserve();
    window.addEventListener('resize', reserve);

    function done(v) {
      save(v);
      window.removeEventListener('resize', reserve);
      document.body.style.paddingBottom = '';
      if (bar.parentNode) bar.parentNode.removeChild(bar);
    }
    bar.querySelector('.rk-ok').addEventListener('click', function () { done('granted'); loadClarity(); });
    bar.querySelector('.rk-no').addEventListener('click', function () { done('denied'); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();
