/* رمضان كريم — الدخول بباي (Pi sign-in) في الفوتر
   الدخول للتعريف بس: بيستخدم اسم المستخدم.
   الـ SDK بيتحمّل وقت الضغط بس، وجوه Pi Browser. */
(() => {
  'use strict';

  const LANG = (document.documentElement.lang || 'ar').toLowerCase().startsWith('en') ? 'en' : 'ar';
  const IS_PI = /PiBrowser/i.test(navigator.userAgent);
  const KEY = 'rk.pi.user';
  const SDK = 'https://sdk.minepi.com/pi-sdk.js';
  const PI_COPY = 'https://ramadankarym2985.pinet.com';

  const T = LANG === 'en' ? {
    signIn: 'Sign in with Pi',
    open: 'Open the Pi version',
    hello: 'Hi @{u}',
    working: 'Opening Pi sign-in…',
    failed: 'Try signing in again.',
    out: 'Sign out',
    note: 'Sign-in is only so we know you.',
  } : {
    signIn: 'سجّل بباي',
    open: 'افتح نسخة باي',
    hello: 'أهلاً @{u}',
    working: 'بنجهز تسجيل الدخول…',
    failed: 'جرّب تسجّل الدخول تاني.',
    out: 'تسجيل الخروج',
    note: 'الدخول للتعريف بس.',
  };

  const host = document.getElementById('pi-row');
  if (!host) return;

  const style = document.createElement('style');
  style.textContent = `
.pi-row-wrap{display:flex;flex-direction:column;align-items:center;gap:6px;margin:12px 16px 0;max-width:860px}
@media (min-width:761px){.pi-row-wrap{margin-inline:auto}}
.pi-row{display:flex;align-items:center;justify-content:center;gap:7px;width:176px;height:42px;min-height:42px;padding:0 8px;box-sizing:border-box;border:1px solid rgba(228,199,131,.26);border-radius:2px;background:transparent;color:#e8d8ac;font-family:inherit;font-size:13.5px;font-weight:700;line-height:1.2;text-decoration:none;cursor:pointer;white-space:nowrap;overflow:hidden;-webkit-tap-highlight-color:transparent;transition:border-color .18s ease,background .18s ease,color .18s ease}
@media (max-width:420px){.pi-row{width:calc((100% - 10px)/2)}}
@media (min-width:1180px){.pi-row{width:156px}}
.pi-row:hover{border-color:rgba(228,199,131,.6);background:rgba(228,199,131,.06)}
.pi-row:active{transform:translateY(1px)}
.pi-row:focus-visible{outline:2px solid #f5deb0;outline-offset:3px}
.pi-row[disabled]:not([data-pi-state="in"]){opacity:.75;cursor:progress}
.pi-row .pi-mark{display:grid;place-items:center;flex:none;width:22px;height:22px;border:1px solid rgba(228,199,131,.45);border-radius:2px;background:transparent;color:#f0d796;font-family:Georgia,"Times New Roman",serif;font-size:14px;font-weight:700;line-height:1;direction:ltr}
.pi-row .pi-label{overflow:hidden;text-overflow:ellipsis}
.pi-row .pi-dot{display:none;flex:none;width:6px;height:6px;border-radius:50%;background:#2f7d4f;margin-inline-start:2px}
.pi-row[data-pi-state="in"]{background:#e4c783;border-color:#e4c783;color:#07160f}
.pi-row[data-pi-state="in"] .pi-mark{background:#07160f;border-color:#07160f;color:#f6e0a6}
.pi-row[data-pi-state="in"]{border-color:rgba(228,199,131,.45)}
.pi-row[data-pi-state="in"] .pi-dot{display:block}
.pi-note{margin:0;color:#a9bdb0;font-size:12px;line-height:1.9;text-align:center}
.pi-note[hidden]{display:none}
.pi-note .pi-out{appearance:none;border:0;background:none;padding:0 2px;color:#c8ad70;font:inherit;font-size:12px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.pi-note .pi-out:focus-visible{outline:2px solid #f5deb0;outline-offset:2px}
@media (prefers-reduced-motion: reduce){.pi-row{transition:none}.pi-row:active{transform:none}}
`;
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.className = 'pi-row-wrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pi-row';
  btn.innerHTML = '<span class="pi-mark" aria-hidden="true">π</span><span class="pi-label"></span><span class="pi-dot" aria-hidden="true"></span>';
  const label = btn.querySelector('.pi-label');

  const note = document.createElement('p');
  note.className = 'pi-note';
  note.setAttribute('role', 'status');
  note.setAttribute('aria-live', 'polite');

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

  const say = (text) => {
    note.textContent = text || '';
    note.hidden = !text;
  };

  const paint = () => {
    const u = read();
    btn.disabled = false;
    if (u) {
      btn.dataset.piState = 'in';
      const username = document.createElement('bdi');
      username.dir = 'ltr';
      username.textContent = '@' + u.username;
      label.replaceChildren(T.hello.replace('@{u}', ''), username);
      btn.disabled = true;
      note.textContent = '';
      const out = document.createElement('button');
      out.type = 'button';
      out.className = 'pi-out';
      out.textContent = T.out;
      out.addEventListener('click', () => { write(null); paint(); });
      note.appendChild(out);
      note.hidden = false;
      return;
    }
    btn.dataset.piState = IS_PI ? 'ready' : '';
    label.textContent = IS_PI ? T.signIn : T.open;
      say(T.note);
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

  const onIncompletePaymentFound = () => { /* the site takes no payments */ };

  const signIn = async () => {
    btn.disabled = true;
    say(T.working);
    try {
      const Pi = await loadSdk();
      await Pi.init({ version: '2.0', sandbox: false });
      const auth = await Pi.authenticate(['username'], onIncompletePaymentFound);
      const user = auth && auth.user;
      if (!user || !user.username) throw new Error('no user');
      write({ username: user.username });
      paint();
    } catch (e) {
      btn.disabled = false;
      btn.dataset.piState = IS_PI ? 'ready' : '';
      say(T.failed);
    }
  };

  btn.addEventListener('click', () => {
    if (read()) return;
    if (!IS_PI) { window.location.href = PI_COPY; return; }
    signIn();
  });

  paint();
})();
