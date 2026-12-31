#!/usr/bin/env node
/* «اتعمل» لازم يعني إن الملف الناتج موجود فعلًا (بند ٥٥).

   العيب: حد بيقول «اتعمل» وسطر في اللوج هو الدليل، والملف نفسه مش موجود أو فاضي
   أو امتداده غلط. الفحص ده بيتأكد من الملف نفسه مش من الكلام:
   - كل بوست في schedule/posts.json بيعلن صورة أو فيديو: الملف موجود؟
   - حجمه أكبر من صفر؟
   - امتداده من النوع الصح (صورة png/jpg/jpeg/webp · فيديو mp4)؟
   - الحالة scheduled/published ومفيش ملف خالص = مخالفة.

   الاستخدام:
     node tools/delivery/output-files.mjs            فحص الطابور الحقيقي
     node tools/delivery/output-files.mjs --self-test اختبار سلبي
*/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const VID_EXT = new Set(['.mp4']);
const CLAIMED = new Set(['scheduled', 'published']);

export function checkEntries(posts, base) {
  const problems = [];
  for (const e of posts) {
    const id = e.id || '(بدون id)';
    const status = String(e.status || '');
    const media = [
      ['image', e.image, IMG_EXT],
      ['video', e.video, VID_EXT],
    ].filter(([, v]) => v && String(v).trim() && String(v) !== 'None');
    if (!media.length) {
      if (CLAIMED.has(status)) problems.push(`${id}: حالته ${status} ومفيش صورة ولا فيديو`);
      continue;
    }
    for (const [field, rel, allowed] of media) {
      const p = path.join(base, String(rel));
      if (!fs.existsSync(p)) { problems.push(`${id}: ${field} «${rel}» مش موجود على القرص`); continue; }
      const st = fs.statSync(p);
      if (!st.isFile()) { problems.push(`${id}: ${field} «${rel}» مش ملف`); continue; }
      if (st.size === 0) { problems.push(`${id}: ${field} «${rel}» حجمه صفر`); continue; }
      const ext = path.extname(String(rel)).toLowerCase();
      if (!allowed.has(ext)) problems.push(`${id}: ${field} «${rel}» امتداده ${ext} مش من النوع الصح (${[...allowed].join('/')})`);
    }
  }
  return problems;
}

function loadQueue(file) {
  const q = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(q) ? q : (q.posts || []);
}

if (process.argv.includes('--self-test')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'outfiles-'));
  fs.writeFileSync(path.join(tmp, 'ok.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
  fs.writeFileSync(path.join(tmp, 'empty.png'), '');
  fs.writeFileSync(path.join(tmp, 'clip.mp4'), Buffer.from([0, 0, 0, 1]));
  fs.writeFileSync(path.join(tmp, 'wrong.png'), 'x');
  fs.writeFileSync(path.join(tmp, 'doc.txt'), 'x');
  const cases = [
    ['ملف سليم يعدّي', [], [
      {id: 'a', status: 'published', image: 'ok.png'},
      {id: 'b', status: 'scheduled', video: 'clip.mp4'},
      {id: 'c', status: 'draft'},
    ]],
    ['ملف مش موجود يقع', ['مش موجود'], [{id: 'd', status: 'published', image: 'missing.png'}]],
    ['ملف حجمه صفر يقع', ['حجمه صفر'], [{id: 'e', status: 'published', image: 'empty.png'}]],
    ['امتداد غلط يقع', ['امتداده'], [{id: 'f', status: 'published', image: 'doc.txt'}]],
    ['سcheduled بلا ملف يقع', ['مفيش صورة ولا فيديو'], [{id: 'g', status: 'scheduled'}]],
  ];
  let failed = 0;
  for (const [name, want, posts] of cases) {
    const got = checkEntries(posts, tmp);
    const ok = want.length === 0 ? got.length === 0 : want.every((w) => got.some((g) => g.includes(w)));
    if (!ok) failed++;
    console.log(`${ok ? '✓' : '✗'} ${name}${got.length ? ' → ' + got[0] : ''}`);
  }
  fs.rmSync(tmp, {recursive: true, force: true});
  if (failed) { console.log(`✗ الاختبار السلبي وقع: ${failed} من ${cases.length}`); process.exit(1); }
  console.log(`✓ الاختبار السلبي عدّى — ${cases.length} حالات`);
  process.exit(0);
}

const file = path.join(ROOT, 'schedule/posts.json');
if (!fs.existsSync(file)) { console.log('✗ schedule/posts.json مش موجود — الفحص مش قادر يفحص'); process.exit(1); }
const problems = checkEntries(loadQueue(file), ROOT);
if (problems.length) {
  console.log(`✗ ${problems.length} بوست بيعلن ملف مش سليم:`);
  for (const p of problems.slice(0, 15)) console.log('    ' + p);
  process.exit(1);
}
const n = loadQueue(file).length;
console.log(`✓ كل ملف معلن في الطابور موجود وسليم — ${n} بوست`);
