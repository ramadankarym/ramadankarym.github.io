#!/usr/bin/env node
/* lastmod حقيقي لكل لينك في sitemap.xml: تاريخ آخر كوميت لمس الملف اللي بيقابله.
   الصفحات المولّدة بتاخد تاريخ آخر كوميت على مصدرها (الداتا/المولّد) مش على الملف المولّد،
   لأن الملف المولّد بيتكتب من جديد في كوميتات مالهاش علاقة بمحتواه.
   الترتيب والشكل ما بيتغيّروش: بيضيف/بيصلّح سطر <lastmod> بس.
   الاستخدام: node tools/sitemap/lastmod.mjs [--dry] */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'sitemap.xml');
const SITE = 'https://ramadankarym.github.io';
const DRY = process.argv.includes('--dry');
const CHECK = process.argv.includes('--check');
const SELF_TEST = process.argv.includes('--self-test');

// العائلات المولّدة: أي لينك تحتها بياخد تاريخ مصدره
const GENERATED = [
  {match: /^(en\/)?days\//, sources: ['scripts/ramadan-days/content.json', 'scripts/ramadan-days/build.py', 'scripts/ramadan-days/calendar.json']},
];

// مستودع shallow = كل الملفات هتاخد تاريخ الـtip، وده بالظبط التاريخ الموحّد الكذّاب.
try {
  if (execFileSync('git', ['rev-parse', '--is-shallow-repository'], {cwd: ROOT, encoding: 'utf8'}).trim() === 'true') {
    console.error('✗ المستودع shallow: تواريخ lastmod هتطلع غلط. شغّل git fetch --unshallow (أو fetch-depth: 0 في الـworkflow).');
    process.exit(1);
  }
} catch { /* مش مستودع git */ }

const cache = new Map();
function commitDate(rel) {
  if (cache.has(rel)) return cache.get(rel);
  let d = null;
  try {
    d = execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], {cwd: ROOT, encoding: 'utf8'}).trim() || null;
  } catch { d = null; }
  cache.set(rel, d);
  return d;
}

function fileFor(url) {
  const p = url.startsWith(SITE) ? url.slice(SITE.length) : url;
  if (p === '' || p === '/') return 'index.html';
  return p.endsWith('/') ? p.replace(/^\//, '') + 'index.html' : p.replace(/^\//, '');
}

function lastmodFor(url) {
  const rel = fileFor(url);
  const fam = GENERATED.find((g) => g.match.test(rel));
  if (fam) {
    const dates = fam.sources.map(commitDate).filter(Boolean).sort();
    if (dates.length) return dates[dates.length - 1];
  }
  return commitDate(rel);
}

/* اختبار المولّد نفسه: ريبو git مصغّر بتواريخ معروفة، ونتأكد إن كل لينك خد
   تاريخ كوميته، وإن اللينك المولّد خد تاريخ مصدره. من غير الاختبار ده، لو
   lastmod.mjs رجع يحط تاريخ واحد للكل، مفيش حاجة هتمسكه. */
function selfTest() {
  const {execFileSync: ex} = require('node:child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lastmod-selftest-'));
  const git = (args, date) => ex('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd: tmp, encoding: 'utf8',
    env: {...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date},
  });
  const write = (rel, body) => {
    const f = path.join(tmp, rel);
    fs.mkdirSync(path.dirname(f), {recursive: true});
    fs.writeFileSync(f, body);
  };
  try {
    git(['init', '-q'], '2026-01-01T12:00:00+0200');
    write('a/index.html', 'a'); git(['add', 'a/index.html'], '2026-01-01T12:00:00+0200'); git(['commit', '-qm', 'a'], '2026-01-01T12:00:00+0200');
    write('b/index.html', 'b'); git(['add', 'b/index.html'], '2026-02-02T12:00:00+0200'); git(['commit', '-qm', 'b'], '2026-02-02T12:00:00+0200');
    write('c/index.html', 'c'); git(['add', 'c/index.html'], '2026-03-03T12:00:00+0200'); git(['commit', '-qm', 'c'], '2026-03-03T12:00:00+0200');
    write('scripts/ramadan-days/content.json', '{}');
    git(['add', 'scripts/ramadan-days/content.json'], '2026-04-04T12:00:00+0200');
    git(['commit', '-qm', 'src'], '2026-04-04T12:00:00+0200');
    write('sitemap.xml', [`<url><loc>${SITE}/a/</loc></url>`, `<url><loc>${SITE}/b/</loc></url>`,
      `<url><loc>${SITE}/c/</loc></url>`, `<url><loc>${SITE}/days/01/</loc></url>`].join('\n'));
    write('tools/sitemap/lastmod.mjs', fs.readFileSync(fileURLToPath(import.meta.url), 'utf8'));
    const out = ex('node', [path.join(tmp, 'tools/sitemap/lastmod.mjs'), '--print'], {cwd: tmp, encoding: 'utf8'});
    const got = Object.fromEntries(out.trim().split('\n').map((l) => l.split('\t')));
    const want = {
      [`${SITE}/a/`]: '2026-01-01', [`${SITE}/b/`]: '2026-02-02', [`${SITE}/c/`]: '2026-03-03',
      [`${SITE}/days/01/`]: '2026-04-04',
    };
    const bad = Object.entries(want).filter(([u, d]) => got[u] !== d);
    if (bad.length) {
      console.log('✗ اختبار المولّد فشل:');
      for (const [u, d] of bad) console.log(`    ${u}: متوقع ${d} — طلع ${got[u] || 'مفيش'}`);
      return 1;
    }
    console.log('✓ المولّد بياخد تواريخ git الحقيقية (fixture 4 ملفات)');
    return 0;
  } catch (e) {
    console.log('✗ اختبار المولّد وقع: ' + (e.message || e));
    return 1;
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}

const xml = fs.readFileSync(SRC, 'utf8');
const missing = [];
let added = 0, fixed = 0, same = 0;
const dates = [];

const out = xml.replace(/<url>[\s\S]*?<\/url>/g, (block) => {
  const loc = block.match(/<loc>([^<]+)<\/loc>/);
  if (!loc) return block;
  const url = loc[1];
  const d = lastmodFor(url);
  if (!d) { missing.push(url); return block; }
  dates.push(d);
  const cur = block.match(/<lastmod>([^<]+)<\/lastmod>/);
  if (cur) {
    if (cur[1] === d) { same++; return block; }
    fixed++;
    return block.replace(/<lastmod>[^<]+<\/lastmod>/, `<lastmod>${d}</lastmod>`);
  }
  added++;
  return block.replace(/(\n(\s*)<loc>[^<]+<\/loc>)/, `$1\n$2<lastmod>${d}</lastmod>`);
});

console.log(`sitemap: ${dates.length} لينك · جديد ${added} · اتصلّح ${fixed} · زي ما هو ${same}${missing.length ? ` · من غير تاريخ ${missing.length}` : ''}`);
if (missing.length) for (const u of missing.slice(0, 10)) console.log('    من غير تاريخ:', u);
if (CHECK) {
  /* الفحص بيسأل: القيم المكوميتة بتقول الحقيقة؟ مش: هي متزامنة النهارده؟
     السبب: الـsquash merge بيغيّر تاريخ كوميت الملفات بعد ما الـPR اتكتب، فالـsitemap
     المكوميت مستحيل يفضل متزامن مع git. النشر (pages-deploy) بيعيد التوليد من git
     قبل ما يرفع، فالحي صح. اللي يهم هنا: مفيش لينك من غير تاريخ، مفيش تاريخ في
     المستقبل، ومفيش قيمة أحدث من الكوميت بتاعها (دي اللي تبقى كذب). */
  const problems = [];
  if (missing.length) problems.push(`${missing.length} لينك من غير lastmod خالص`);
  // «النهاردة» بتوقيت القاهرة مش UTC: تواريخ الكوميتات بتتكتب بتوقيت القاهرة،
  // فبين ١٢ بالليل و٢ الصبح (UTC لسه اليوم اللي فات) كل كوميت جديد كان بيطلع «في المستقبل».
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()); // clock-date-ok: لفحص تاريخ مستقبلي بس، مش تاريخ سلوت
  const future = dates.filter((d) => d > today);
  if (future.length) problems.push(`${future.length} لينك lastmod بتاعه في المستقبل (${future[0]})`);

  let newer = 0;
  const newerSample = [];
  for (const block of xml.matchAll(/<url>[\s\S]*?<\/url>/g)) {
    const loc = block[0].match(/<loc>([^<]+)<\/loc>/);
    const lm = block[0].match(/<lastmod>([^<]+)<\/lastmod>/);
    if (!loc || !lm) continue;
    const computed = lastmodFor(loc[1]);
    if (computed && lm[1] > computed) {
      newer++;
      if (newerSample.length < 5) newerSample.push(`${fileFor(loc[1])}: مكتوب ${lm[1]} والكوميت ${computed}`);
    }
  }
  if (newer) problems.push(`${newer} لينك lastmod بتاعه أحدث من تاريخ الكوميت بتاعه`);

  if (problems.length) {
    for (const p of problems) console.log('✗ ' + p);
    for (const s2 of newerSample) console.log('    ' + s2);
    process.exit(1);
  }
  if (added + fixed) {
    console.log(`ℹ ${added + fixed} لينك lastmod بتاعه أقدم من الكوميت — النشر بيجدّده من git قبل الرفع`);
  }
  console.log('✓ كل lastmod قيمة حقيقية من git (مش مستقبل ومش أحدث من الكوميت)');
  process.exit(0);
}

if (SELF_TEST) {
  process.exit(selfTest());
}
if (process.argv.includes('--print')) {
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) console.log(`${m[1]}\t${lastmodFor(m[1]) || ''}`);
  process.exit(0);
}
if (DRY) { console.log('(dry run — مفيش كتابة)'); process.exit(missing.length ? 1 : 0); }
if (out !== xml) fs.writeFileSync(SRC, out);
process.exit(missing.length ? 1 : 0);
