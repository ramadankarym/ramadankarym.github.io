/* رمضان كريم: Pi SDK sign-in from the footer link, inside Pi Browser only. */
(() => {
  'use strict';

  const btn = document.getElementById('pi-entry');
  if (!btn || !/PiBrowser/i.test(navigator.userAgent)) return;

  const lang = (document.documentElement.lang || 'ar').toLowerCase();
  const t = lang.startsWith('en')
    ? { working: 'Signing in…', failed: 'Try Pi sign-in again', out: 'Sign out of Pi', signin: 'Sign in with Pi' }
    : { working: 'بنجهز الدخول…', failed: 'جرّب تسجّل بباي تاني', out: 'خروج من باي', signin: 'سجّل الدخول بباي' };
  // بره متصفح باي الزرار مجرد لينك لصفحتنا على Pi، فالنص الافتراضي بيقول كده.
  // جوه متصفح باي هو بيسجّل دخول فعلًا، فساعتها بس النص بيتغيّر.
  const signInLabel = [document.createTextNode(t.signin)];
  const key = 'rk.pi.user';
  let busy = false;
  let signedIn = false;
  try { signedIn = Boolean(JSON.parse(localStorage.getItem(key))?.username); } catch (_) {}

  btn.setAttribute('role', 'button');
  btn.setAttribute('aria-live', 'polite');
  const paint = () => {
    if (signedIn) btn.textContent = t.out;
    else btn.replaceChildren(...signInLabel.map(node => node.cloneNode(true)));
  };
  paint();

  const loadSdk = () => new Promise((resolve, reject) => {
    if (window.Pi) return resolve(window.Pi);
    const script = document.createElement('script');
    script.src = 'https://sdk.minepi.com/pi-sdk.js';
    script.async = true;
    script.onload = () => window.Pi ? resolve(window.Pi) : reject(new Error('Pi SDK missing'));
    script.onerror = () => reject(new Error('Pi SDK failed to load'));
    document.head.appendChild(script);
  });

  btn.addEventListener('click', async (event) => {
    event.preventDefault();
    if (busy) return;
    if (signedIn) {
      try { localStorage.removeItem(key); } catch (_) {}
      signedIn = false;
      paint();
      return;
    }
    busy = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = t.working;
    try {
      const pi = await loadSdk();
      await pi.init({ version: '2.0', sandbox: false });
      const auth = await pi.authenticate(['username'], () => {});
      const username = auth?.user?.username;
      if (!username) throw new Error('Pi username missing');
      try { localStorage.setItem(key, JSON.stringify({ username })); } catch (_) {}
      signedIn = true;
      paint();
    } catch (_) {
      btn.textContent = t.failed;
    } finally {
      busy = false;
      btn.removeAttribute('aria-busy');
    }
  });
  btn.addEventListener('keydown', (event) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) btn.click();
  });
})();
