/* رمضان كريم — تسجيل الدخول بباي (Pi sign-in)
   The Pi SDK is fetched only when the visitor taps the button.
   Presentation only: no payments, no wallet, no access token kept. */
(() => {
  'use strict';

  const LANG = (document.documentElement.lang || 'ar').toLowerCase().startsWith('en') ? 'en' : 'ar';
  const IS_PI = /PiBrowser/i.test(navigator.userAgent);
  const KEY = 'rk.pi.user';
  const SDK = 'https://sdk.minepi.com/pi-sdk.js';
  const PI_COPY = 'https://ramadankarym2985.pinet.com';

  const T = LANG === 'en' ? {
    signIn: 'Sign in with Pi',
    hello: 'Hi @{u}',
    signOut: 'Sign out',
    idle: 'Pi sign-in opens inside Pi Browser. No payments, no wallet.',
    idlePi: 'Sign in with Pi so we know you next time. No payments, no wallet.',
    working: 'Signing you in…',
    done: 'Signed in with Pi. No payments, no wallet.',
    failed: 'We could not sign you in. Try again.',
    open: 'Open in Pi Browser',
  } : {
    signIn: 'سجّل بباي',
    hello: 'أهلاً @{u}',
    signOut: 'تسجيل الخروج',
    idle: 'تسجيل الدخول بباي بيفتح من جوه Pi Browser. مفيش دفع ولا محفظة.',
    idlePi: 'سجّل بباي عشان نعرفك المرة الجاية. مفيش دفع ولا محفظة.',
    working: 'بنجهز تسجيل الدخول…',
    done: 'اتسجلت بباي. مفيش دفع ولا محفظة.',
    failed: 'مقدرناش نسجّل الدخول. جرّب تاني.',
    open: 'افتح نسخة باي',
  };

  const host = document.querySelector('.hero-actions');
  if (!host) return;

  const style = document.createElement('style');
  style.textContent = `
.rk-pi-wrap{display:flex;flex-direction:column;align-items:center;gap:9px;width:100%;flex-basis:100%;grid-column:1/-1;margin-top:10px}
.rk-pi-btn{display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:10px 18px;border:1px solid rgba(228,199,131,.5);border-radius:999px;background:linear-gradient(135deg,rgba(228,199,131,.14),rgba(228,199,131,.04));color:#f5deb0;font-family:inherit;font-size:15px;font-weight:700;line-height:1.2;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 8px 20px rgba(0,0,0,.2);transition:border-color .18s ease,background .18s ease}
.rk-pi-btn:hover{border-color:rgba(228,199,131,.82);background:linear-gradient(135deg,rgba(228,199,131,.22),rgba(228,199,131,.07))}
.rk-pi-btn:active{transform:translateY(1px)}
.rk-pi-btn:focus-visible{outline:2px solid #f5deb0;outline-offset:3px}
.rk-pi-btn[disabled]{opacity:.72;cursor:progress}
.rk-pi-btn.is-in{border-color:rgba(228,199,131,.72);background:linear-gradient(135deg,rgba(240,215,150,.24),rgba(217,180,95,.08))}
.rk-pi-glyph{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;background:linear-gradient(135deg,#f0d796,#d9b45f);color:#241a05;font-family:Georgia,serif;font-size:15px;font-weight:700;line-height:1;text-transform:none}
.rk-pi-note{margin:0;color:#a9bdb0;font-size:12.5px;line-height:1.8;text-align:center}
.rk-pi-note[hidden]{display:none}
.rk-pi-note a{color:#e4c783;text-decoration:underline;text-underline-offset:3px}
.rk-pi-out{appearance:none;border:0;background:none;padding:0 2px;color:#c8ad70;font:inherit;font-size:12.5px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.rk-pi-out:focus-visible{outline:2px solid #f5deb0;outline-offset:2px}
@media (prefers-reduced-motion: reduce){.rk-pi-btn{transition:none}.rk-pi-btn:active{transform:none}}
`;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rk-pi-btn';
  btn.innerHTML = '<span class="rk-pi-glyph" aria-hidden="true">π</span><span class="rk-pi-label"></span>';
  const label = btn.querySelector('.rk-pi-label');

  const note = document.createElement('p');
  note.className = 'rk-pi-note';
  note.setAttribute('role', 'status');
  note.setAttribute('aria-live', 'polite');

  const wrap = document.createElement('div');
  wrap.className = 'rk-pi-wrap';
  wrap.appendChild(btn);
  wrap.appendChild(note);
  host.appendChild(wrap);

  const read = () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const u = JSON.parse(raw);
      return u && u.username ? u : null;
    } catch (e) { return null; }
  };
  const write = (u) => {
    try {
      if (u) localStorage.setItem(KEY, JSON.stringify(u));
      else localStorage.removeItem(KEY);
    } catch (e) {}
  };

  const paint = () => {
    const u = read();
    if (u) {
      label.textContent = T.hello.replace('{u}', u.username);
      btn.classList.add('is-in');
      btn.disabled = false;
      note.hidden = false;
      note.textContent = T.done + ' ';
      const out = document.createElement('button');
      out.type = 'button';
      out.className = 'rk-pi-out';
      out.textContent = T.signOut;
      out.addEventListener('click', () => { write(null); paint(); });
      note.appendChild(out);
    } else {
      label.textContent = T.signIn;
      btn.classList.remove('is-in');
      btn.disabled = false;
      note.hidden = false;
      note.textContent = IS_PI ? T.idlePi : T.idle;
      if (!IS_PI) {
        note.appendChild(document.createTextNode(' '));
        const a = document.createElement('a');
        a.href = PI_COPY;
        a.rel = 'noopener';
        a.textContent = T.open;
        note.appendChild(a);
      }
    }
  };

  const loadSdk = () => new Promise((resolve, reject) => {
    if (window.Pi) return resolve(window.Pi);
    const s = document.createElement('script');
    s.src = SDK;
    s.async = true;
    s.onload = () => (window.Pi ? resolve(window.Pi) : reject(new Error('Pi SDK missing')));
    s.onerror = () => reject(new Error('Pi SDK failed to load'));
    document.head.appendChild(s);
  });

  const onIncompletePaymentFound = () => { /* this site takes no payments */ };

  const signIn = async () => {
    btn.disabled = true;
    note.hidden = false;
    note.textContent = T.working;
    try {
      const Pi = await loadSdk();
      await Pi.init({ version: '2.0', sandbox: false });
      const auth = await Pi.authenticate(['username'], onIncompletePaymentFound);
      const user = auth && auth.user;
      if (!user || !user.username) throw new Error('no user');
      write({ uid: user.uid || '', username: user.username });
      paint();
    } catch (e) {
      btn.disabled = false;
      note.textContent = T.failed;
    }
  };

  btn.addEventListener('click', () => {
    if (read()) return;
    if (!IS_PI) {
      note.hidden = false;
      note.textContent = T.idle + ' ';
      const a = document.createElement('a');
      a.href = PI_COPY;
      a.rel = 'noopener';
      a.textContent = T.open;
      note.appendChild(a);
      return;
    }
    signIn();
  });

  paint();
})();
