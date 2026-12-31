#!/usr/bin/env node
/* تغطية الرندر: كل صفحة فيها رقم عدّاد لازم يكون الرندر بيمشي عليها.
 *
 * العيب اللي الفحص ده بيمنعه (٣١ ديسمبر ٢٠٢٦): `ramadan-2027/index.html` و
 * `en/ramadan-2027/index.html` كانوا بيعرضوا رقم أمس، لأن `render.mjs` مكانش
 * بيمشي عليهم أصلًا — والفحص القديم مكنش هيمسكهم لأن الـCI كان بيرندر قبل ما يفحص.
 * الفحص هنا بيقارن مجموعتين: الصفحات اللي فيها عدّاد، والصفحات اللي الرندر
 * بيمشي عليها فعلًا (RENDER_DRY=1 RENDER_JSON=1).
 *
 *   node tools/static/render-coverage.mjs [--self-test]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* صفحة «فيها عدّاد مخبوز» = عنصر عدّاد وجواه رقم فعلًا. العنصر الفاضي أو
   اللي بيتعبّى بالجافاسكريبت مش محتاج رندر، ومش داخل المقارنة. */
const COUNTER_OPEN = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ID_DAYS = /id\s*=\s*["'][^"']*days[^"']*["']|data-days-left/i;
function hasBakedCounter(html) {
  COUNTER_OPEN.lastIndex = 0;
  let m;
  while ((m = COUNTER_OPEN.exec(html))) {
    if (!ID_DAYS.test(m[2] || '')) continue;
    const text = (html.slice(COUNTER_OPEN.lastIndex).split('<')[0] || '').trim();
    if (/[0-9٠-٩]/.test(text)) return true;
  }
  return false;
}
function counterPages(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (['.git', 'node_modules', '_site', 'vendor', 'parked', 'deliveries'].includes(e.name)) continue;
      counterPages(path.join(dir, e.name), out);
    } else if (e.name.endsWith('.html')) {
      const rel = path.relative(ROOT, path.join(dir, e.name)).split(path.sep).join('/');
      const html = fs.readFileSync(path.join(dir, e.name), 'utf8');
      if (hasBakedCounter(html)) out.push(rel);
    }
  }
  return out;
}

function compare(counters, visited) {
  const v = new Set(visited);
  const missing = counters.filter((p) => !v.has(p)).sort();
  const extra = [...v].filter((p) => !counters.includes(p)).sort();
  return { missing, extra };
}

if (process.argv.includes('--self-test')) {
  let fail = 0, n = 0;
  const ok = (c, m) => { n += 1; if (!c) { fail += 1; console.error('FAIL: ' + m); } };
  /* العيب الحقيقي بتاع ٣١ ديسمبر ٢٠٢٦: صفحتين رمضان ٢٠٢٧ كانوا برّه الرندر */
  const r1 = compare(['a', 'b', 'ramadan-2027/index.html', 'en/ramadan-2027/index.html'], ['a', 'b']);
  ok(r1.missing.length === 2 && r1.missing.includes('ramadan-2027/index.html') && r1.missing.includes('en/ramadan-2027/index.html'),
     'صفحات العدّاد اللي برّه الرندر ماتمسكتش');
  const r2 = compare(['a'], ['a', 'b']);
  ok(r2.missing.length === 0 && r2.extra.length === 1, 'ملف زيادة في الرندر اتعدّى');
  const r3 = compare(['a', 'b'], ['a', 'b']);
  ok(r3.missing.length === 0 && r3.extra.length === 0, 'تغطية كاملة اترفضت');
  if (fail) { console.error(`\n${fail} من ${n} حالة فشلت`); process.exit(1); }
  console.log(`تغطية الرندر: ${n} فحص عدّوا`);
  process.exit(0);
}

const counters = counterPages(ROOT);
const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/static/render.mjs')], {
  cwd: ROOT, encoding: 'utf8',
  env: { ...process.env, RENDER_DRY: '1', RENDER_JSON: '1', TZ: 'Africa/Cairo', ALLOW_JUMP: '1' },
});
const start = out.lastIndexOf('\n{\n');
const json = JSON.parse(out.slice(start + 1));
const visited = json.visited || [];
const { missing, extra } = compare(counters, visited);

console.log(`تغطية الرندر: ${counters.length} صفحة فيها عدّاد · الرندر بيمشي على ${visited.length} ملف`);
if (missing.length) {
  console.log(`✗ ${missing.length} صفحة فيها عدّاد والرندر مش بيمشي عليها:`);
  for (const p of missing.slice(0, 15)) console.log('    ' + p);
  process.exit(1);
}
if (extra.length) {
  console.log(`✗ ${extra.length} ملف الرندر بيمشي عليه ومفيهوش عدّاد (مش عيب قاتل، بس التغطية مش مضبوطة):`);
  for (const p of extra.slice(0, 15)) console.log('    ' + p);
  process.exit(1);
}
console.log('✓ كل صفحة فيها عدّاد بيمشي عليها الرندر');
