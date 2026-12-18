/* زر مشاركة على واتساب في كل صفحة — رابط واحد جاهز بالعنوان والرابط.
   يُحمَّل في آخر كل صفحة، ويُدرج الزر آخر المحتوى قبل الفوتر.
   لا يرسل شيئًا لأي سيرفر: الرابط يُبنى على الجهاز. */
(function () {
  'use strict';
  if (window.top !== window.self) return;                 // لا نضيفه داخل إطار مضمَّن
  if (document.querySelector('.rk-wa-share')) return;     // مرة واحدة بس

  var lang = (document.documentElement.getAttribute('lang') || 'ar').toLowerCase();
  var isEn = lang.indexOf('en') === 0;

  var LANGS = {
    en: { label: 'Share this page on WhatsApp', text: 'Share on WhatsApp' },
    ur: { label: 'یہ صفحہ واٹس ایپ پر شیئر کریں', text: 'واٹس ایپ پر شیئر کریں' },
    id: { label: 'Bagikan halaman ini di WhatsApp', text: 'Bagikan di WhatsApp' },
    tr: { label: 'Bu sayfayı WhatsApp\u2019ta paylaş', text: 'WhatsApp\u2019ta paylaş' },
    fr: { label: 'Partager cette page sur WhatsApp', text: 'Partager sur WhatsApp' },
    ar: { label: 'شارك الصفحة على واتساب', text: 'شارك على واتساب' }
  };
  var code = lang.split('-')[0];
  var L = LANGS[code] || LANGS.ar;

  function pageUrl() {
    var c = document.querySelector('link[rel="canonical"]');
    var u = (c && c.href) ? c.href : location.href;
    return u.split('#')[0];
  }
  function pageTitle() {
    var t = (document.title || '').trim();
    return t || (isEn ? 'Ramadan Kareem' : 'رمضان كريم');
  }

  var href = 'https://wa.me/?text=' + encodeURIComponent(pageTitle() + '\n' + pageUrl());

  var css = ''
    + '.rk-wa-share{display:flex;justify-content:center;margin:26px auto 10px;padding:0 16px;max-width:760px}'
    + '.rk-wa-share a{display:inline-flex;align-items:center;gap:9px;min-height:46px;padding:10px 20px;'
    + 'border:1px solid rgba(228,199,131,.45);border-radius:999px;background:rgba(228,199,131,.09);'
    + 'color:#f0d796;font-family:inherit;font-size:14.5px;font-weight:700;line-height:1.4;'
    + 'text-decoration:none;transition:background .18s ease,border-color .18s ease,transform .18s ease}'
    + '.rk-wa-share a:hover,.rk-wa-share a:focus-visible{background:rgba(228,199,131,.17);'
    + 'border-color:rgba(228,199,131,.75);transform:translateY(-1px)}'
    + '.rk-wa-share a:focus-visible{outline:2px solid #f5deb0;outline-offset:2px}'
    + '.rk-wa-share svg{width:19px;height:19px;flex:none;fill:currentColor}'
    + '@media print{.rk-wa-share{display:none}}'
    + '@media (prefers-reduced-motion:reduce){.rk-wa-share a{transition:none}}';

  var style = document.createElement('style');
  style.id = 'rk-wa-share-css';
  style.textContent = css;
  document.head.appendChild(style);

  var wrap = document.createElement('div');
  wrap.className = 'rk-wa-share';
  wrap.setAttribute('dir', isEn ? 'ltr' : 'rtl');
  wrap.innerHTML = '<a href="' + href.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener" aria-label="' + L.label + '">'
    + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>'
    + '<span>' + L.text + '</span></a>';

  var main = document.querySelector('main') || document.body;
  var foot = main.querySelector('footer');
  if (foot && foot.parentNode) foot.parentNode.insertBefore(wrap, foot);
  else main.appendChild(wrap);

  wrap.querySelector('a').addEventListener('click', function () {
    try { if (typeof window.hit === 'function') window.hit('share-wa-page', 1); } catch (e) {}
  });
})();
