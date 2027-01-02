#!/usr/bin/env node
/* طول عنوان الصفحة (تقرير Bing Webmaster، ٢ يناير ٢٠٢٧: «Title too long» — ١٤٧ صفحة).

   القاعدة: العنوان ≤ ٦٠ حرف. فوق كده جوجل وبينج بيقصّوه في نتيجة البحث،
   فالكلمة المهمة اللي في الآخر بتختفي.

   الاستخدام: node tools/seo/title-length.mjs [--max N] [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 فيه عنوان طويل
*/
import {readFileSync, readdirSync, statSync} from 'node:fs';
import path from 'node:path';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const MAX = 60;

export function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

export function titleOf(text) {
  const m = text.match(/<title>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

export function tooLong(text, max = MAX) {
  const t = titleOf(text);
  if (t === null) return null;               // صفحة من غير عنوان — مش شغلنا هنا
  return t.length > max ? {len: t.length, title: t} : null;
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); c ? ok++ : bad++; };
  t('عنوان قصير = سليم', tooLong('<title>رمضان ٢٠٢٧</title>') === null);
  t('عنوان ٦١ حرف = مخالفة', tooLong('<title>' + 'ا'.repeat(61) + '</title>') !== null);
  t('عنوان ٦٠ بالظبط = سليم', tooLong('<title>' + 'ا'.repeat(60) + '</title>') === null);
  t('بيقول الطول', (tooLong('<title>' + 'ا'.repeat(70) + '</title>') || {}).len === 70);
  t('صفحة من غير عنوان = مش مخالفة هنا', tooLong('<p>x</p>') === null);
  t('مسافات زيادة بتتحسب مرة واحدة', tooLong('<title>  ' + 'ا'.repeat(50) + '  </title>') === null);
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--self-test')) selfTest();
else {
  const maxArg = process.argv.indexOf('--max');
  const max = maxArg > -1 ? Number(process.argv[maxArg + 1]) : MAX;
  const files = walk(ROOT);
  const bad = files.map((f) => ({rel: path.relative(ROOT, f), ...(tooLong(readFileSync(f, 'utf8'), max) || {})})).filter((x) => x.len);
  if (process.argv.includes('--json')) console.log(JSON.stringify({max, problems: bad}, null, 1));
  else {
    for (const b of bad.slice(0, 20)) console.log(`✗ ${b.rel} — ${b.len} حرف: ${b.title.slice(0, 70)}`);
    console.log(bad.length ? `عناوين أطول من ${max}: ${bad.length}` : `✓ كل العناوين ≤ ${max} حرف (${files.length} صفحة)`);
  }
  process.exit(bad.length ? 1 : 0);
}
