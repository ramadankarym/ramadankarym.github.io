#!/usr/bin/env node
/* كل صورة ليها alt وصفي (تقرير Bing Webmaster، ٢ يناير ٢٠٢٧:
   «Alt attribute for images is missing — 2 instances found»).

   القاعدة: كل <img> لازم يكون فيه alt.
   - alt بنص وصفي = سليم.
   - alt="" مسموح **بس** لو الصورة زخرفية ومعلمة `aria-hidden="true"` —
     دي الطريقة الصح للقارئ الشاشي، والصورة الزخرفية مش محتاجة وصف.
   - alt="" من غير aria-hidden = مخالفة: الصورة بتوصل معلومة ومحدش وصفها.
   - مفيش alt خالص = مخالفة دايمًا.

   الاستخدام: node tools/seo/img-alt.mjs [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 فيه صورة من غير وصف
*/
import {readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

export function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

export function scanHtml(text, rel = '') {
  const bad = [];
  const re = /<img\b[^>]*>/gis;
  let m;
  while ((m = re.exec(text))) {
    const tag = m[0];
    const line = text.slice(0, m.index).split('\n').length;
    const altM = tag.match(/\balt\s*=\s*"([^"]*)"/i) || tag.match(/\balt\s*=\s*'([^']*)'/i);
    const hidden = /\baria-hidden\s*=\s*"true"/i.test(tag);
    if (!altM) bad.push({rel, line, why: 'مفيش alt خالص', tag: tag.slice(0, 120)});
    else if (!altM[1].trim() && !hidden) bad.push({rel, line, why: 'alt فاضي من غير aria-hidden', tag: tag.slice(0, 120)});
  }
  return bad;
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); c ? ok++ : bad++; };
  t('صورة بـalt وصفي = سليمة', scanHtml('<img src="a.png" alt="هلال رمضان">').length === 0);
  t('صورة من غير alt = مخالفة', scanHtml('<img src="a.png">').length === 1);
  t('alt فاضي من غير aria-hidden = مخالفة', scanHtml('<img src="a.png" alt="">').length === 1);
  t('alt فاضي مع aria-hidden = زخرفية وسليمة', scanHtml('<img src="a.png" alt="" aria-hidden="true">').length === 0);
  t('بيسمّي السبب', (scanHtml('<img src="a.png">')[0] || {}).why === 'مفيش alt خالص');
  t('بيعدّ أكتر من صورة في نفس الملف', scanHtml('<img src="a"><img src="b" alt="">').length === 2);
  t('alt بنص مسافات = فاضي', scanHtml('<img src="a.png" alt="   ">').length === 1);
  const root = mkdtempSync(path.join(os.tmpdir(), 'imgalt-'));
  mkdirSync(path.join(root, 'sub'));
  writeFileSync(path.join(root, 'sub', 'x.html'), '<img src="q.png">');
  t('بيمشي على الشجرة كلها', walk(root).length === 1 && scanHtml(readFileSync(walk(root)[0], 'utf8')).length === 1);
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

if (process.argv.includes('--self-test')) selfTest();
else {
  const files = walk(ROOT);
  const bad = files.flatMap((f) => scanHtml(readFileSync(f, 'utf8'), path.relative(ROOT, f)));
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({files: files.length, problems: bad}, null, 1));
  } else {
    for (const b of bad.slice(0, 30)) console.log(`✗ ${b.rel}:${b.line} — ${b.why} — ${b.tag}`);
    if (bad.length > 30) console.log(`… و${bad.length - 30} غيرهم`);
    console.log(bad.length ? `صور من غير وصف: ${bad.length}` : `✓ كل صور الموقع ليها وصف (${files.length} صفحة)`);
  }
  process.exit(bad.length ? 1 : 0);
}
