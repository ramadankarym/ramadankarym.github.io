#!/usr/bin/env node
/* أرقام العدّاد في الـHTML لازم تطابق اللي countdown-core.js بيحسبه.
   الرقم بيتخبز في الصفحات وقت الرندر (tools/static/render.mjs) عشان الزاحف
   واللي من غير JS يشوفوا رقم حقيقي، مش رقم قديم. الفحص ده بيمسك الاتنين:
   رقم ناقص/مش رقم، ورقم فات عليه أكتر من يوم.
   الاستخدام: node tools/static/check-countdown.mjs [--tol N]
   خروج 1 لو فيه صفحة مخالفة. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argTol = process.argv.indexOf('--tol');
const TOL = Number(argTol > -1 ? process.argv[argTol + 1] : (process.env.COUNTDOWN_TOLERANCE_DAYS || 1));

const ctx = {window: {}, Intl, Date, Math};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'countdown-core.js'), 'utf8'), ctx);
const RK = ctx.window.RK;
if (!RK || typeof RK.daysLeft !== 'function') {
  console.error('✗ countdown-core.js مش بيطلّع RK.daysLeft');
  process.exit(1);
}
const expected = RK.daysLeft(Date.now());

const AR = '٠١٢٣٤٥٦٧٨٩';
function digits(s) {
  return String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^0-9]/g, '');
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.isDirectory()) {
      if (['.git', 'node_modules', '_site', 'vendor', 'parked'].includes(e.name)) continue;
      walk(path.join(dir, e.name), out);
    } else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
}

/* أي عنصر بيحمل عدّاد بيتعرف من حاجتين: خاصية data-days-left، أو id فيه كلمة days
   (days · rk-days · أي شكل جديد). الرقم اللي بعد التاج هو القيمة المخبوزة.
   عنصر فاضي («—») مش مخالفة، لكن عنصر فيه نص مش رقم = شكل جديد معرفناهوش = مخالفة. */
const ID_DAYS = /id\s*=\s*["'][^"']*days[^"']*["']/i;
const OPEN = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;

function extractCounters(html) {
  const found = [];
  const unknown = [];
  OPEN.lastIndex = 0;
  let m;
  while ((m = OPEN.exec(html))) {
    const attrs = m[2] || '';
    if (!(/data-days-left/i.test(attrs) || ID_DAYS.test(attrs))) continue;
    const shape = (attrs.match(/id\s*=\s*["']([^"']+)["']/) || [])[1] || 'data-days-left';
    const text = (html.slice(OPEN.lastIndex).split('<')[0] || '').trim();
    if (text === '' || /^[—–-]/.test(text)) { found.push({raw: '—', shape, empty: true}); continue; }
    if (/[0-9٠-٩]/.test(text)) { found.push({raw: text, shape, empty: false}); continue; }
    /* نص طويل = تلميح أو شرح، مش عدّاد. النص القصير اللي مش رقم = شكل جديد لازم يتكشف. */
    if (text.length <= 12) unknown.push({shape, text: text.slice(0, 40)});
  }
  return {found, unknown};
}

/* اختبار ذاتي: كل شكل عدّاد لازم يتقرا، والرقم القديم لازم يقع. */
if (process.argv.includes('--self-test')) {
  const cases = [
    ['<b data-days-left>39</b>', 'number', 39],
    ['<span id="days">٣٩</span>', 'number', 39],
    ['<span id="rk-days">51</span>', 'number', 51],
    ['<span id="rk-days">—</span>', 'empty', null],
    ['<span id="some-future-days-widget">12</span>', 'number', 12],
    ['<span id="rk-days">قريب</span>', 'unknown', null],
  ];
  let ok = 0;
  for (const [html, kind, val] of cases) {
    const {found, unknown} = extractCounters(html);
    const got = unknown.length ? 'unknown' : (found[0] && found[0].empty ? 'empty' : 'number');
    const num = found[0] && !found[0].empty ? Number(digits(found[0].raw)) : null;
    const pass = got === kind && (kind !== 'number' || num === val);
    console.log(`${pass ? '✓' : '✗'} ${html} → ${got}${num !== null ? ' ' + num : ''}`);
    if (!pass) process.exit(1);
    ok++;
  }
  /* الحالة اللي كسرت الموقع: رقم قديم في صفحة برّه days/ */
  const stale = '<html><body><h1>موعد رمضان</h1><span id="rk-days">51</span></body></html>';
  const {found} = extractCounters(stale);
  const staleNum = found.length ? Number(digits(found[0].raw)) : null;
  const wouldFail = staleNum === null || Math.abs(staleNum - expected) > TOL;
  console.log(`${wouldFail ? '✓' : '✗'} رقم قديم خارج days/ (${staleNum} ضد المتوقع ${expected}) بيسقط الفحص`);
  if (!wouldFail) process.exit(1);
  ok++;
  console.log(`كل حالات الاختبار الذاتي (${ok}) عدّت`);
  process.exit(0);
}

const rows = [];
const shapes = new Set();
const unknown = [];
for (const f of walk(ROOT)) {
  const h = fs.readFileSync(f, 'utf8');
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  const {found, unknown: unk} = extractCounters(h);
  if (!found.length && !unk.length) continue;
  for (const item of found) {
    if (item.empty) continue;
    const n = digits(item.raw);
    shapes.add(item.shape);
    rows.push({rel, raw: item.raw, n: n === '' ? null : Number(n), shape: item.shape});
  }
  for (const u of unk) unknown.push({rel, attrs: `${u.shape} → «${u.text}»`});
}

if (unknown.length) {
  console.log(`✗ ${unknown.length} صفحة فيها عنصر شكله عدّاد ومش عارفين نقراه:`);
  for (const u of unknown.slice(0, 10)) console.log(`    ${u.rel}: ${u.attrs}`);
  process.exit(1);
}

if (!rows.length) {
  console.error('✗ مفيش أي صفحة فيها رقم عدّاد مخبوز — الرندر مش شغال');
  process.exit(1);
}

const bad = rows.filter((r) => r.n === null || Math.abs(r.n - expected) > TOL);
const values = rows.map((r) => r.n).filter((n) => n !== null);
const pages = new Set(rows.map((r) => r.rel));
console.log(`العدّاد: المحسوب ${expected} · الصفحات ${pages.size} · عناصر ${rows.length} · الأشكال ${[...shapes].join(' · ')} · المدى ${Math.min(...values)}–${Math.max(...values)} · تسامح ${TOL} يوم`);

if (bad.length) {
  console.log(`✗ ${bad.length} صفحة مخالفة:`);
  for (const r of bad.slice(0, 10)) console.log(`    ${r.rel}: «${r.raw}» (المتوقع ${expected})`);
  if (bad.length > 10) console.log(`    … و${bad.length - 10} كمان`);
  process.exit(1);
}
console.log('✓ كل أرقام العدّاد المخبوزة مطابقة للمحسوب');
