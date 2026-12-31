#!/usr/bin/env node
/* بعد النشر: اتأكد من كل الصفحات اللي اتغيّرت، مش صفحة واحدة (بند ١٠).

   العيب اللي بيقفله: «التغيير لايف» بيتقال بعد ما تتفتح صفحة واحدة، وباقي الصفحات
   المتأثرة ممكن تكون ناقصة. وكمان لو الفحص نفسه وقع (شبكة، مهلة، رد غريب) لازم
   يقول إنه وقع — مش يعدّي بالسكوت.

   الاستخدام:
     node tools/deploy/verify-live.mjs --base https://ramadankarym.github.io --paths /a/ /b/
     node tools/deploy/verify-live.mjs --base URL --paths-file list.txt
     node tools/deploy/verify-live.mjs --self-test

   خروج 1 لو أي صفحة مش سليمة أو لو الفحص نفسه مش قادر يتحقق.
*/
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

const TIMEOUT_MS = Number(process.env.VERIFY_TIMEOUT_MS || 15000);

function get(url) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, {timeout: TIMEOUT_MS, headers: {'cache-control': 'no-cache'}}, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; if (body.length > 400000) req.destroy(); });
      res.on('end', () => resolve({status: res.statusCode, body, error: null}));
    });
    req.on('timeout', () => { req.destroy(); resolve({status: 0, body: '', error: `مهلة ${TIMEOUT_MS}ms`}); });
    req.on('error', (e) => resolve({status: 0, body: '', error: e.message}));
  });
}

/* مسارات noindex مقصودة: صفحات الودجت اللي المفروض ما تتترتبش.
   أي noindex برّا القايمة دي بيفضل يفشل. */
export const INTENTIONAL_NOINDEX = [
  '/embed/counter/', '/en/embed/counter/', '/fr/embed/counter/', '/tr/embed/counter/', '/ur/embed/counter/',
  '/404.html',
];
const isIntentionalNoindex = (p) => INTENTIONAL_NOINDEX.includes(p.startsWith('/') ? p : '/' + p);

/* بيرجّع {ok, problems, checked} — problems فاضية معناها كل الصفحات سليمة */
export async function verifyPages(base, paths, fetchImpl = get) {
  const problems = [];
  const checked = [];
  for (const p of paths) {
    const url = base.replace(/\/$/, '') + (p.startsWith('/') ? p : '/' + p);
    const r = await fetchImpl(url);
    if (r.error) { problems.push(`${url}: الفحص نفسه فشل — ${r.error}`); continue; }
    if (r.status !== 200) { problems.push(`${url}: رد ${r.status} بدل ٢٠٠`); continue; }
    if (!/<html[\s>]/i.test(r.body)) { problems.push(`${url}: الرد ٢٠٠ بس مش صفحة HTML`); continue; }
    /* صفحة noindex مقصودة لو: مسار ودجت في القايمة، أو فيها canonical (noindex + canonical = تعايش مقصود). */
    if (/noindex/i.test(r.body) && !/canonical/i.test(r.body) && !isIntentionalNoindex(p)) { problems.push(`${url}: صفحة noindex`); continue; }
    checked.push(url);
  }
  return {ok: problems.length === 0, problems, checked};
}

function pathsFromArgs() {
  const out = [];
  process.argv.forEach((a, i) => { if (a === '--paths') out.push(...process.argv.slice(i + 1).filter((x) => !x.startsWith('--'))); });
  const f = process.argv.indexOf('--paths-file');
  if (f > -1) {
    out.push(...fs.readFileSync(process.argv[f + 1], 'utf8').split('\n').map((s) => s.trim()).filter(Boolean));
  }
  return out;
}

if (isMain && process.argv.includes('--self-test')) {
  const routes = {
    '/ok/': '<!doctype html><html><head><link rel="canonical" href="/ok/"></head><body>ok</body></html>',
    '/noindex/': '<html><head><meta name="robots" content="noindex"></head><body>x</body></html>',
    '/notpage/': 'plain text, not html',
    '/embed/counter/': '<html><head><meta name="robots" content="noindex"></head><body>widget</body></html>',
    '/en/embed/counter/': '<html><head><meta name="robots" content="noindex"></head><body>widget</body></html>',
    '/plain/': '<html><head><meta name="robots" content="noindex"></head><body>page</body></html>',
    '/noindex-canonical/': '<html><head><meta name="robots" content="noindex"><link rel="canonical" href="/noindex-canonical/"></head><body>page</body></html>',
    '/404.html': '<html><head><meta name="robots" content="noindex"></head><body>404</body></html>',
  };
  const server = http.createServer((req, res) => {
    const body = routes[req.url];
    if (!body) { res.writeHead(404, {'content-type': 'text/html'}); res.end('<html>404</html>'); return; }
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const good = await verifyPages(base, ['/ok/']);
  const missing = await verifyPages(base, ['/ok/', '/nope/']);
  const notHtml = await verifyPages(base, ['/notpage/']);
  const noindex = await verifyPages(base, ['/noindex/']);
  const dead = await verifyPages('http://127.0.0.1:1', ['/ok/']);
  const widget = await verifyPages(base, ['/embed/counter/', '/en/embed/counter/']);
  const strayNoindex = await verifyPages(base, ['/plain/']);
  const noindexCanonical = await verifyPages(base, ['/noindex-canonical/']);
  const notFound = await verifyPages(base, ['/404.html']);

  server.close();
  const checks = [
    ['صفحة سليمة تعدّي', good.ok === true && good.checked.length === 1],
    ['صفحة ٤٠٤ تقع', missing.ok === false && missing.problems.some((p) => p.includes('404'))],
    ['رد مش HTML يقع', notHtml.ok === false],
    ['صفحة noindex تقع', noindex.ok === false],
    ['noindex مقصود في مسار الودجت يعدّي', widget.ok === true && widget.checked.length === 2],
    ['noindex في مسار برّا قايمة الودجت لسه يقع', strayNoindex.ok === false && strayNoindex.problems.some((p) => p.includes('noindex'))],
    ['noindex + canonical يعدّي (الإعفاء القديم رجع)', noindexCanonical.ok === true],
    ['/404.html يعدّي', notFound.ok === true],
    ['الشبكة واقعة = الفحص نفسه فشل، مش نجاح', dead.ok === false && dead.problems.some((p) => p.includes('الفحص نفسه فشل'))],
  ];
  let failed = 0;
  for (const [n, ok] of checks) { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${n}`); }
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${checks.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${checks.length} حالات`);
  process.exit(0);
}

const bi = isMain ? process.argv.indexOf('--base') : -1;
const base = bi > -1 ? process.argv[bi + 1] : '';
const paths = isMain ? pathsFromArgs() : [];
if (isMain && (!base || !paths.length)) { console.log('لازم --base و--paths (أو --paths-file)'); process.exit(2); }
if (isMain) {
const {ok, problems, checked} = await verifyPages(base, paths);
if (!ok) {
  console.log(`✗ ${problems.length} مشكلة من ${paths.length} صفحة:`);
  for (const p of problems) console.log('    ' + p);
  process.exit(1);
}
console.log(`✓ كل الصفحات المتأثرة سليمة — ${checked.length} صفحة`);
}
