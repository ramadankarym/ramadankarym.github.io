/* مدفع كل لوجو: بيضرب لما اللوجو يدخل الشاشة بالسكرول ويقف عليها.
   قاعدة حمادة، ١ يناير ٢٠٢٧: «أول المشاهد ما يعمل سكرول ويقف علي أي عينه لوجو لينا تدرب مدفع».

   - IntersectionObserver واحد لكل الصفحة، وبيفضل شغّال على اللوجوهات اللي برّه الشاشة بس.
     أي لوجو بيضرب بيتشال من المراقبة فورًا، فمفيش شغل ولا أنيميشن على حاجة مش ظاهرة.
   - مرة واحدة لكل لوجو في كل زيارة (sessionStorage + ذاكرة الصفحة).
   - مش بيضرب قبل أول سكرول: الفلاش مرتبط بالسكرول، مش بتحميل الصفحة.
   - بيقف على اللوجو: لازم يفضل في الشاشة ٢٦٠ms متواصلة قبل ما يضرب، فلو عدّي بسرعة مايضربش.
   - اللمس والماوس زي ما هما (شغالين في لوجو الفوتر من قبل) — السكرول زيادة عليهم، مش بدالهم.
   - prefers-reduced-motion: مفيش أنيميشن خالص، ومفيش مراقبة أصلًا (توفير شغل).
   - صوت: الضربة بالسكرول بصرية بس. الصوت ما بيدقش غير باللمس/الماوس من السكربت بتاع الفوتر،
     لأن المتصفح بيمنع الصوت من غير لمس أصلًا، وصوت بيطلع لوحده وانت بتنزل بالصفحة مش مقبول.
*/
(function () {
  'use strict';
  if (window.__cannonScrollFx) return;
  window.__cannonScrollFx = 1;

  // نفس أنماط tools/cannon-fx/logo-patterns.json — wire.py --check بيتأكد إنهم متطابقين.
  var LOGO = 'img[src*="logo"], img[srcset*="logo"]';
  var SS_KEY = 'cannon-fx-fired';
  var HOLD_MS = 260;
  var THRESHOLD = 0.85;

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (reduce) return;
  if (!('IntersectionObserver' in window)) return;

  var CSS = ''
    + '.cfx{position:absolute;pointer-events:none;overflow:visible;z-index:3}'
    + '.cfx i{position:absolute;display:block;opacity:0;will-change:transform,opacity}'
    + '.cfx-flash{left:53%;top:64%;width:60%;height:26%;border-radius:50%;'
    + 'transform:translate(-50%,-50%) rotate(-136deg) scale(.2);'
    + 'background:radial-gradient(ellipse 50% 50% at 50% 50%,#fffdf4 0%,#fff0bc 22%,#ffcb62 42%,rgba(255,150,45,.5) 64%,rgba(255,120,20,0) 86%)}'
    + '.cfx-core{left:67%;top:74%;width:16%;height:16%;border-radius:50%;transform:translate(-50%,-50%) scale(.4);'
    + 'background:radial-gradient(circle,#ffffff 0%,#fff8de 52%,rgba(255,240,190,0) 100%)}'
    + '.cfx-smoke{left:67%;top:74%;width:40%;height:40%;border-radius:50%;'
    + 'background:radial-gradient(circle at 50% 50%,rgba(240,237,226,.85) 0%,rgba(212,207,192,.5) 46%,rgba(200,195,180,0) 74%);filter:blur(2px)}'
    + '.cfx-smoke.s2{width:32%;height:32%}'
    + '.cfx-on .cfx-flash{animation:cfxFlash .46s cubic-bezier(.15,.75,.3,1) 1 both}'
    + '.cfx-on .cfx-core{animation:cfxCore .34s ease-out 1 both}'
    + '.cfx-on .cfx-smoke{animation:cfxSmoke 1.05s ease-out .03s 1 both}'
    + '.cfx-on .cfx-smoke.s2{animation-delay:.16s;animation-duration:1.15s}'
    + '.cfx-on img{animation:cfxShake .5s ease-out 1 both}'
    + '@keyframes cfxFlash{0%{opacity:0;transform:translate(-50%,-50%) rotate(-136deg) scale(.2)}'
    + '12%{opacity:1;transform:translate(-50%,-50%) rotate(-136deg) scale(1)}'
    + '40%{opacity:.9;transform:translate(-50%,-50%) rotate(-136deg) scale(1.12)}'
    + '100%{opacity:0;transform:translate(-50%,-50%) rotate(-136deg) scale(1.35)}}'
    + '@keyframes cfxCore{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}'
    + '10%{opacity:1;transform:translate(-50%,-50%) scale(1.15)}100%{opacity:0;transform:translate(-50%,-50%) scale(.8)}}'
    + '@keyframes cfxSmoke{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}14%{opacity:.8}'
    + '55%{opacity:.55}100%{opacity:0;transform:translate(-150%,-190%) scale(2.1)}}'
    + '@keyframes cfxShake{0%,100%{transform:translate(0,0) rotate(0)}12%{transform:translate(-2.4px,1.6px) rotate(-1.1deg)}'
    + '28%{transform:translate(2.2px,-1.4px) rotate(.9deg)}44%{transform:translate(-1.5px,1px) rotate(-.6deg)}'
    + '60%{transform:translate(1px,-.7px) rotate(.4deg)}78%{transform:translate(-.5px,.4px) rotate(-.2deg)}}';

  function style() {
    if (document.getElementById('cfx-style')) return;
    var s = document.createElement('style');
    s.id = 'cfx-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function idOf(img) {
    // مسار الصفحة جزء من المعرّف: «مرة واحدة لكل لوجو في كل زيارة» بتخص كل صفحة،
    // وإلا لوجو الصفحة الأولى بيمنع لوجوهات باقي الصفحات في نفس الزيارة.
    return location.pathname + '|' + (img.getAttribute('src') || '') + '|' + (img.getAttribute('alt') || '');
  }

  function seen(id) {
    if (id in fired) return true;
    try { return (sessionStorage.getItem(SS_KEY) || '').split(',').indexOf(id) >= 0; } catch (e) { return false; }
  }
  function mark(id) {
    fired[id] = 1;
    try {
      var list = (sessionStorage.getItem(SS_KEY) || '').split(',').filter(Boolean);
      if (list.indexOf(id) < 0) list.push(id);
      sessionStorage.setItem(SS_KEY, list.slice(-60).join(','));
    } catch (e) {}
  }

  var fired = {};
  var boxes = {};   // img -> {host, span}
  var pending = {}; // img -> timer

  function hostOf(img) {
    var host = img.parentElement;
    if (!host) return null;
    var cs = window.getComputedStyle(host);
    if (cs.position === 'static') host.style.position = 'relative';
    return host;
  }

  function ensureFx(img) {
    if (boxes[img]) return boxes[img];
    var host = hostOf(img);
    if (!host) return null;
    var span = host.querySelector(':scope > .cannon-fx, :scope > .cfx');
    if (!span) {
      span = document.createElement('span');
      span.className = 'cfx';
      span.setAttribute('aria-hidden', 'true');
      span.innerHTML = '<i class="cfx-flash"></i><i class="cfx-core"></i>'
        + '<i class="cfx-smoke"></i><i class="cfx-smoke s2"></i>';
      host.appendChild(span);
      style();
    }
    boxes[img] = { host: host, span: span };
    return boxes[img];
  }

  function place(img) {
    var b = boxes[img];
    if (!b) return;
    var hr = b.host.getBoundingClientRect();
    var ir = img.getBoundingClientRect();
    var s = b.span.style;
    s.left = (ir.left - hr.left) + 'px';
    s.top = (ir.top - hr.top) + 'px';
    s.width = ir.width + 'px';
    s.height = ir.height + 'px';
  }

  function fire(img) {
    var id = idOf(img);
    if (seen(id)) return;
    mark(id);
    var b = ensureFx(img);
    if (!b) return;
    // لوجو الفوتر عنده ماركب وستايل من قبل: بنسيب هندسته زي ما هي ونضيف الكلاس بس.
    if (!b.span.classList.contains('cannon-fx')) place(img);
    var host = b.host;
    host.classList.remove('cfx-on');
    host.classList.remove('is-firing');
    void host.offsetWidth;
    host.classList.add('cfx-on');
    if (b.span.classList.contains('cannon-fx')) host.classList.add('is-firing');
    setTimeout(function () {
      host.classList.remove('cfx-on');
      host.classList.remove('is-firing');
    }, 1300);
  }

  var scrolled = false;
  var io = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var img = e.target;
      if (!scrolled) continue;
      if (e.intersectionRatio >= THRESHOLD) {
        if (pending[img]) continue;
        pending[img] = setTimeout(function () {
          delete pending[img];
          io.unobserve(img);
          fire(img);
        }, HOLD_MS);
      } else if (pending[img]) {
        clearTimeout(pending[img]);
        delete pending[img];
      }
    }
  }, { threshold: [0, THRESHOLD, 1] });

  function start() {
    var imgs = document.querySelectorAll(LOGO);
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.getAttribute('data-cfx-skip') === '1') continue;
      var id = idOf(img);
      if (seen(id)) continue;
      io.observe(img);
    }
  }

  function canScroll() {
    return document.documentElement.scrollHeight > window.innerHeight + 4;
  }

  function onFirstScroll() {
    if (scrolled) return;
    // صفحة قصيرة مفيش فيها سكرول أصلًا (404، الخصوصية، الشروط): مفيش «سكرول ويقف»،
    // فاللوجو اللي في الشاشة الأولى بيضرب بعد نفس الوقفة — وإلا عمره ما هيضرب.
    if (!canScroll()) {
      scrolled = true;
      start();
      return;
    }
    if (window.pageYOffset <= 0 && document.documentElement.scrollTop <= 0) return;
    scrolled = true;
    window.removeEventListener('scroll', onFirstScroll);
    start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      window.addEventListener('scroll', onFirstScroll, { passive: true });
      // لو الصفحة اتحمّلت وهي مسكرولّة أصلًا (رجوع من الهيستوري)
      onFirstScroll();
    });
  } else {
    window.addEventListener('scroll', onFirstScroll, { passive: true });
    onFirstScroll();
  }
})();
