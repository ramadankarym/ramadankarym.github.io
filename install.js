/* زرار «ثبّت التطبيق» في الهيرو.
   بيظهر بس لما المتصفح يعلن إن الموقع قابل للتثبيت (beforeinstallprompt)،
   وبيقفل نفسه جوه التطبيق المثبّت أصلاً. على سفاري آيفون مفيش الحدث ده،
   فبنعرض الزرار وبنديله خطوات المشاركة بدل نافذة التثبيت.
   مفيش أي تحميل من برّه ومفيش تتبع هنا. */
(function () {
  'use strict';
  var btn = document.getElementById('rk-install');
  if (!btn) return;
  var label = document.getElementById('rk-install-label');
  var isEn = (document.documentElement.getAttribute('lang') || 'ar').toLowerCase().indexOf('en') === 0;
  var T = isEn
    ? { label: 'Install the app', ios: 'Share, then Add to Home Screen', aria: 'Install the app on your phone' }
    : { label: 'ثبّت التطبيق', ios: 'شارك ثم أضف إلى الشاشة', aria: 'ثبّت التطبيق على تليفونك' };
  if (label) label.textContent = T.label;
  btn.setAttribute('aria-label', T.aria);

  var standalone = false;
  try {
    standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch (e) {}
  if (standalone) { btn.hidden = true; return; }

  var deferred = null, hintOn = false;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    btn.hidden = true;
  });

  // سفاري على آيفون مش بيبعت beforeinstallprompt: بنعرض الزرار بالخطوات.
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) btn.hidden = false;

  btn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (r) {
        if (r && r.outcome === 'accepted') btn.hidden = true;
        deferred = null;
      }, function () { deferred = null; });
      return;
    }
    if (!label || hintOn) return;
    hintOn = true;
    label.textContent = T.ios;
    setTimeout(function () { hintOn = false; label.textContent = T.label; }, 8000);
  });
})();
