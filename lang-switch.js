/* قائمة اللغات: زر واحد في الهيدر بيفتح ليستة من ست لغات.
   بيشتغل بالكيبورد (Enter/Escape) وبيقفل بالضغط برّه. */
(function () {
  'use strict';
  var box = document.querySelector('.lang-switch');
  if (!box) return;
  var btn = box.querySelector('.lang-btn');
  var menu = box.querySelector('.lang-menu');
  if (!btn || !menu) return;

  function close() {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
  function open() {
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    var first = menu.querySelector('a');
    if (first) first.focus();
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (menu.hidden) open(); else close();
  });
  document.addEventListener('click', function (e) {
    if (!box.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); }
  });
  // القائمة مربوطة بالزر: أي سكرول بيقفلها بدل ما تفضل معلّقة فوق المحتوى.
  window.addEventListener('scroll', function () { if (!menu.hidden) close(); }, { passive: true });
})();
