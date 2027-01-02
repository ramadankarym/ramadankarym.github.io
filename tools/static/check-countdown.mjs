#!/usr/bin/env node
/* أرقام العدّاد في الـHTML لازم تطابق اللي countdown-core.js كان بيحسبه
   في لحظة كوميت الصفحة نفسها. الفحص بيقرا الملف من `git show HEAD:<file>`
   (الحالة الملتزمة، مش شغل الشجرة) — عشان أي رندر في الـCI ما يقدرش يصلّح
   الرقم قبل الفحص. (٣١ ديسمبر ٢٠٢٦: الـCI كان بيرندر قبل الفحص، فمستحيل يفشل.)
   الرقم بيتخبز في الصفحات وقت الرندر (tools/static/render.mjs) عشان الزاحف
   واللي من غير JS يشوفوا رقم حقيقي، مش رقم قديم. الفحص ده بيمسك الاتنين:
   رقم ناقص/مش رقم، ورقم فات عليه أكتر من يوم.
   الاستخدام: node tools/static/check-countdown.mjs [--tol N]
   خروج 1 لو فيه صفحة مخالفة. */
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argTol = process.argv.indexOf('--tol');
const TOL = Number(argTol > -1 ? process.argv[argTol + 1] : (process.env.COUNTDOWN_TOLERANCE_DAYS || 0));

const ctx = {window: {}, Intl, Date, Math};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'countdown-core.js'), 'utf8'), ctx);
const RK = ctx.window.RK;
if (!RK || typeof RK.daysLeft !== 'function') {
  console.error('✗ countdown-core.js مش بيطلّع RK.daysLeft');
  process.exit(1);
}
const expectedNow = RK.daysLeft(Date.now());

/* طابع الرندر = المصدر الوحيد للرقم المخبوز.
   قرار Main ١ يناير ٢٠٢٧: الرقم بيتحسب في مكان واحد (الرندر)، والفحص بيقارن
   رقم الصفحة برقم لحظة الرندر — مش لحظة الكوميت. وأي صفحة اتكوميتت بعد آخر
   رندر = صفحة اتكتبت برقم من لحظة تانية = فحص فاشل. */
let stampFromGit = false;
function readStamp() {
  let txt = null;
  try { txt = execFileSync('git', ['show', 'HEAD:.render-stamp.json'], {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}); stampFromGit = true; } catch (e) {}
  const p = path.join(ROOT, '.render-stamp.json');
  if (txt === null && fs.existsSync(p)) txt = fs.readFileSync(p, 'utf8');
  if (txt === null) return null;
  let data;
  try { data = JSON.parse(txt); } catch (e) { return {bad: 'طابع الرندر مش JSON صالح'}; }
  let commitMs = null;
  try {
    const ct = execFileSync('git', ['log', '-1', '--format=%ct', '--', '.render-stamp.json'], {cwd: ROOT, encoding: 'utf8'}).trim();
    commitMs = ct ? Number(ct) * 1000 : null;
  } catch (e) {}
  return {...data, commitMs};
}

const stamp = readStamp();
let expected = expectedNow;
if (stamp && stamp.bad) { console.error('✗ ' + stamp.bad); process.exit(1); }
if (stamp) {
  if (typeof stamp.days !== 'number' || !stamp.rendered_at) {
    console.error('✗ طابع الرندر ناقص فيه days أو rendered_at');
    process.exit(1);
  }
  const fromStamp = RK.daysLeft(Date.parse(stamp.rendered_at));
  if (fromStamp !== stamp.days) {
    console.error(`✗ طابع الرندر متناقض: مكتوب ${stamp.days} واللحظة ${stamp.rendered_at} بتحسب ${fromStamp}`);
    process.exit(1);
  }
  expected = stamp.days;
}

/* المحتوى الملتزم + وقت الكوميت، من git نفسه. */
function committed(rel) {
  try {
    const html = execFileSync('git', ['show', `HEAD:${rel}`], {cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
    const ct = execFileSync('git', ['log', '-1', '--format=%ct', '--', rel], {cwd: ROOT, encoding: 'utf8'}).trim();
    return {html, commitMs: ct ? Number(ct) * 1000 : null};
  } catch (e) { return null; }
}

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
/* الأسابيع مش فيها «days»، فكانت خارج الفحص خالص: تغيير ٥ لـ٤ كان بيعدّي.
   (٢ يناير ٢٠٢٧ — المراجع لقطها) */
const ID_COUNTER = /id\s*=\s*["'][^"']*(?:days|weeks)[^"']*["']/i;
const OPEN = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;

/* التوقع لكل نوع: أيام = الأيام · أسابيع = أيام÷٧ · أيام الأسبوع = الباقي. */
function expectFor(kind, days) {
  return kind === 'weeks' ? Math.floor(days / 7) : kind === 'weekdays' ? days % 7 : days;
}

function isBad(row, tol) {
  return row.n === null || Math.abs(row.n - row.expect) > tol || row.newerThanRender;
}

function extractCounters(html) {
  const found = [];
  const unknown = [];
  OPEN.lastIndex = 0;
  let m;
  while ((m = OPEN.exec(html))) {
    const attrs = m[2] || '';
    if (!(/data-days-left/i.test(attrs) || ID_COUNTER.test(attrs))) continue;
    const shape = (attrs.match(/id\s*=\s*["']([^"']+)["']/) || [])[1] || 'data-days-left';
    /* «weekdays» فيها «days» — لو حسبناها عدّاد أيام هتفشل دايمًا وهي صح.
       الأسابيع = أيام ÷ ٧، وأيام الأسبوع = الباقي. (٢ يناير ٢٠٢٧) */
    const kind = /weekdays/i.test(shape) ? 'weekdays' : /weeks/i.test(shape) ? 'weeks' : 'days';
    const text = (html.slice(OPEN.lastIndex).split('<')[0] || '').trim();
    if (text === '' || /^[—–-]/.test(text)) { found.push({raw: '—', shape, kind, empty: true}); continue; }
    if (/[0-9٠-٩]/.test(text)) { found.push({raw: text, shape, kind, empty: false}); continue; }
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
    ['<b id="rk-weekdays">1</b>', 'number', 1],
    ['<b id="rk-weeks">5</b>', 'number', 5],
    ['<b id="rk-weeks-2">5</b>', 'number', 5],
    ['<b id="rk-weeks-3">5</b>', 'number', 5],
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
  /* الأسابيع وأيام الأسبوع: التوقع مش رقم الأيام، والرقم الغلط لازم يقع.
     (المراجع ٢ يناير ٢٠٢٧: غيّر rk-weeks من ٥ لـ٤ والحارس عدّى — الفحص ده بيمنع رجوعه) */
  {
    const cases2 = [
      ['days', 36, false], ['weeks', 5, false], ['weekdays', 1, false],
      ['weeks', 4, true], ['weekdays', 2, true], ['days', 35, true],
    ];
    for (const [kind, n, wantBad] of cases2) {
      const got = isBad({n, expect: expectFor(kind, 36), newerThanRender: false}, 0);
      const pass = got === wantBad;
      console.log(`${pass ? '✓' : '✗'} ${kind}=${n} (أيام 36) → ${got ? 'مخالفة' : 'سليم'}`);
      if (!pass) process.exit(1);
      ok++;
    }
  }
  /* الحالة اللي كسرت الموقع: رقم قديم في صفحة برّه days/ */
  const stale = '<html><body><h1>موعد رمضان</h1><span id="rk-days">51</span></body></html>';
  const {found} = extractCounters(stale);
  const staleNum = found.length ? Number(digits(found[0].raw)) : null;
  const wouldFail = staleNum === null || Math.abs(staleNum - expectedNow) > TOL;
  console.log(`${wouldFail ? '✓' : '✗'} رقم قديم خارج days/ (${staleNum} ضد المتوقع ${expectedNow}) بيسقط الفحص`);
  if (!wouldFail) process.exit(1);
  ok++;
  /* fixture حقيقي (نفس سيناريو المراجع ٣١ ديسمبر ٢٠٢٦): مستودع مؤقت، رقم غلط
     في الكوميت → لازم يقع، ورندر في الشجرة بعديه مايصلّحهوش، وبعد تصحيح الكوميت يعدّي. */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cdcheck-'));
  fs.copyFileSync(path.join(ROOT, 'countdown-core.js'), path.join(tmp, 'countdown-core.js'));
  fs.mkdirSync(path.join(tmp, 'days/01'), {recursive: true});
  const page = (n) => `<html><body><span id="days">${n}</span></body></html>`;
  fs.writeFileSync(path.join(tmp, 'days/01/index.html'), page('99'));
  const g = (args) => execFileSync('git', args, {cwd: tmp, encoding: 'utf8'});
  const gitC = (...a) => g(['-c', 'user.name=t', '-c', 'user.email=t@t', ...a]);
  g(['init', '-q']); gitC('add', '-A'); gitC('commit', '-qm', 'p');
  /* طابع الرندر بيتكومت مع الصفحات: الرقم المخبوز = رقم لحظة الرندر. */
  const commitMs1 = Number(g(['log', '-1', '--format=%ct']).trim()) * 1000;
  const daysAtCommit = RK.daysLeft(commitMs1);
  fs.writeFileSync(path.join(tmp, '.render-stamp.json'),
    JSON.stringify({rendered_at: new Date(commitMs1).toISOString(), days: daysAtCommit}));
  gitC('add', '-A'); gitC('commit', '-qm', 'stamp');
  const run = () => {
    try { execFileSync(process.execPath, [path.join(ROOT, 'tools/static/check-countdown.mjs')],
      {cwd: ROOT, encoding: 'utf8', env: {...process.env, SITE_ROOT: tmp}}); return 0; } catch (e) { return e.status || 1; }
  };
  const bad = run();
  console.log(`${bad === 1 ? '✓' : '✗'} رقم مخبوز غلط في الكوميت بيسقط الفحص (exit ${bad})`);

  /* الحالة اللي لبستنا ٢ يناير ٢٠٢٧: صفحة اتكوميتت بعد طابع الرندر. الرقمين
     بيطلعوا متساويين، فالرسالة لازم تقول السبب («أحدث من طابع الرندر») مش تطبع
     رقمين متساويين وتسيبه يخمّن. */
  const runOut = () => {
    try {
      return execFileSync(process.execPath, [path.join(ROOT, 'tools/static/check-countdown.mjs')],
        {cwd: ROOT, encoding: 'utf8', env: {...process.env, SITE_ROOT: tmp}});
    } catch (e) { return String((e.stdout || '') + (e.stderr || '')); }
  };
  fs.writeFileSync(path.join(tmp, 'days/01/index.html'), page(String(daysAtCommit)));
  gitC('add', '-A');
  /* تاريخ الكوميت لقدام بساعة — من غير كده الكوميتين في نفس الثانية و«أحدث من
     الطابع» مش هيتحقق، فالاختبار هيعدّي على الفاضي. */
  const later = new Date(commitMs1 + 3600 * 1000).toISOString();
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'touch-after-stamp'],
    {cwd: tmp, env: {...process.env, GIT_COMMITTER_DATE: later, GIT_AUTHOR_DATE: later}});
  const outNewer = runOut();
  const saysNewer = /أحدث من طابع الرندر/.test(outNewer);
  console.log(`${saysNewer ? '✓' : '✗'} صفحة أحدث من الطابع: الرسالة بتقول السبب`);
  if (!saysNewer) process.exit(1);
  ok++;
  /* نرجّع الـfixture لحالته قبل الكوميت الزيادة، عشان الحالات اللي بعده تتجرّب
     على نفس المستودع اللي كانت بتتجرّب عليه. */
  g(['reset', '-q', '--hard', 'HEAD~1']);
  if (bad !== 1) process.exit(1);
  ok++;
  /* تعديل الشجرة (زي رندر الـCI) مايصلّحش الفحص — الفحص بيقرا HEAD */
  fs.writeFileSync(path.join(tmp, 'days/01/index.html'), page(String(expectedNow)));
  const afterTreeEdit = run();
  console.log(`${afterTreeEdit === 1 ? '✓' : '✗'} تعديل الشجرة من غير كوميت مايصلّحش الفحص (exit ${afterTreeEdit})`);
  if (afterTreeEdit !== 1) process.exit(1);
  ok++;
  /* الحالة الموجبة: صفحة وطابع من نفس اللحظة، متكومتين مع بعض */
  const t2 = Date.now();
  const d2 = RK.daysLeft(t2);
  fs.writeFileSync(path.join(tmp, 'days/01/index.html'), page(String(d2)));
  fs.writeFileSync(path.join(tmp, '.render-stamp.json'), JSON.stringify({rendered_at: new Date(t2).toISOString(), days: d2}));
  gitC('add', '-A'); gitC('commit', '-qm', 'p2');
  const good = run();
  console.log(`${good === 0 ? '✓' : '✗'} رقم مطابق لوقت الكوميت بيعدّي (exit ${good})`);
  if (good !== 0) process.exit(1);
  ok++;
  /* fixture: نسخة shallow لازم توقف برسالة واضحة، مش بلاغ كاذب بـ١٢٤ صفحة مخالفة.
     بنعمل كوميت تاني مالوش علاقة بالصفحة، فالـclone --depth 1 بياخد تاريخه هو لكل ملف. */
  fs.writeFileSync(path.join(tmp, 'README.md'), 'x');
  gitC('add', '-A'); gitC('commit', '-qm', 'p3');
  const shallowParent = fs.mkdtempSync(path.join(os.tmpdir(), 'cdshallow-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${tmp}`, path.join(shallowParent, 'repo')],
    {encoding: 'utf8'});
  let shallowCode = 0, shallowOut = '';
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'tools/static/check-countdown.mjs')],
      {cwd: ROOT, encoding: 'utf8', env: {...process.env, SITE_ROOT: path.join(shallowParent, 'repo')}});
  } catch (e) { shallowCode = e.status || 1; shallowOut = String(e.stdout || '') + String(e.stderr || ''); }
  const shallowClear = shallowCode === 1 && /shallow/.test(shallowOut) && !/صفحة مخالفة/.test(shallowOut);
  console.log(`${shallowClear ? '✓' : '✗'} نسخة shallow بتوقف برسالة واضحة مش بلاغ كاذب (exit ${shallowCode})`);
  if (!shallowClear) process.exit(1);
  ok++;
  console.log(`كل حالات الاختبار الذاتي (${ok}) عدّت`);
  process.exit(0);
}

/* نسخة shallow: تاريخ آخر كوميت لكل ملف مش متاح — كل الملفات بتاخد تاريخ الكوميت
   الأخير للريبو، فالفحص بيقارن رقم كل صفحة بلحظة غلط ويبلّغ صفحات مخالفة كذابة.
   (١ يناير ٢٠٢٧: بلاغ كاذب على main من نسخة depth 1.) */
function repoIsShallow(root) {
  try {
    return execFileSync('git', ['rev-parse', '--is-shallow-repository'],
      {cwd: root, encoding: 'utf8'}).trim() === 'true';
  } catch (e) { return false; }
}

if (repoIsShallow(ROOT)) {
  console.error('✗ المستودع shallow: تاريخ آخر كوميت لكل ملف مش متاح (كل الملفات بتاخد تاريخ الكوميت الأخير)، ' +
    'فالفحص كان هيبلّغ صفحات مخالفة كذابة. شغّل git fetch --unshallow (أو fetch-depth: 0 في الـworkflow) وشغّل الفحص تاني.');
  process.exit(1);
}

const rows = [];
const shapes = new Set();
const unknown = [];
for (const f of walk(ROOT)) {
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  /* لو الطابع جاي من الشجرة (رندر جديد لسه ما اتكوميتش — زي وقت النشر)
     بنقارن صفحات الشجرة المرندرة. لو الطابع متكومت، بنقارن الحالة الملتزمة. */
  const fromGit = (stampFromGit || !stamp) ? committed(rel) : null;
  const h = fromGit ? fromGit.html : fs.readFileSync(f, 'utf8');
  const commitMs = fromGit ? fromGit.commitMs : null;
  const {found, unknown: unk} = extractCounters(h);
  if (!found.length && !unk.length) continue;
  for (const item of found) {
    if (item.empty) continue;
    const n = digits(item.raw);
    shapes.add(item.shape);
    const expect = expectFor(item.kind, expected);
    const newerThanRender = stamp && stamp.commitMs && commitMs && commitMs > stamp.commitMs;
    rows.push({rel, raw: item.raw, n: n === '' ? null : Number(n), shape: item.shape, kind: item.kind, commitMs, expect, newerThanRender});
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

const bad = rows.filter((r) => isBad(r, TOL));
const values = rows.map((r) => r.n).filter((n) => n !== null);
const expects = [...new Set(rows.map((r) => r.expect))].sort((a, b) => a - b);
const pages = new Set(rows.map((r) => r.rel));
console.log(`العدّاد: المتوقع من الرندر ${expects.join('/')} (دلوقتي ${expectedNow}) · الصفحات ${pages.size} · عناصر ${rows.length} · الأشكال ${[...shapes].join(' · ')} · المدى ${Math.min(...values)}–${Math.max(...values)} · تسامح ${TOL} يوم`);

if (bad.length) {
  console.log(`✗ ${bad.length} صفحة مخالفة:`);
  for (const r of bad.slice(0, 10)) {
    const at = r.commitMs ? new Date(r.commitMs).toISOString() : '—';
    /* سببين مختلفين تمامًا: صفحة أحدث من الطابع (الحل: أعد الرندر) ورقم غلط فعلي.
       الرسالة القديمة كانت بتطبع الرقمين في الحالتين، ففي حالة «أحدث من الطابع»
       كانوا بيطلعوا متساويين والرسالة تبان كأنها بتقول «٣٦ ≠ 36». */
    if (r.newerThanRender) console.log(`    ${r.rel}: الصفحة أحدث من طابع الرندر — أعد الرندر (كوميت ${at})`);
    else console.log(`    ${r.rel}: متوقع ${r.expect}، موجود «${r.raw}» (وقت كوميته ${at})`);
  }
  if (bad.length > 10) console.log(`    … و${bad.length - 10} كمان`);
  process.exit(1);
}
console.log(`✓ كل أرقام العدّاد المخبوزة مطابقة لطابع الرندر${stamp ? ` (${stamp.rendered_at} → ${stamp.days})` : ' — مفيش طابع، اتقارنت بساعة الرن'}`);
