#!/usr/bin/env node
/* يضيف سطر تحميل زر واتساب (share-wa.js) لكل صفحة HTML في الموقع.
   يشتغل أكتر من مرة بأمان: لو السطر موجود ما يكررهوش.
   الاستخدام: node tools/share/apply.mjs [--check]
   --check يطبع الصفحات الناقصة ويرجع بكود 1 من غير ما يكتب حاجة. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TAG = '<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>';
const SKIP_DIRS = new Set(['.git', 'node_modules', 'vendor', 'parked', 'tools', 'schedule-images', 'schedule-videos', 'brand', 'fonts', 'docs', 'scripts']);
// صفحات العداد اللي بتتحط جوه iframe: زر المشاركة مش مكانه فيها.
const SKIP_FILES = new Set(['embed/counter/index.html', 'en/embed/counter/index.html',
  'ur/embed/counter/index.html', 'id/embed/counter/index.html', 'tr/embed/counter/index.html', 'fr/embed/counter/index.html']);
const checkOnly = process.argv.includes('--check');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name), out);
    } else if (e.name.endsWith('.html')) {
      const rel = path.relative(ROOT, path.join(dir, e.name)).split(path.sep).join('/');
      if (!SKIP_FILES.has(rel)) out.push(path.join(dir, e.name));
    }
  }
  return out;
}

const files = walk(ROOT);
const missing = [];
let changed = 0;

for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  if (s.includes('share-wa.js')) continue;
  // صفحات التحويل (tools/seo/redirects.json) مش صفحات محتوى: 200 + تحويل بس.
  if (s.includes('http-equiv="refresh"')) continue;
  if (!s.includes('</body>')) { missing.push(path.relative(ROOT, f) + ' (no </body>)'); continue; }
  if (checkOnly) { missing.push(path.relative(ROOT, f)); continue; }
  s = s.replace(/\s*<\/body>/, '\n' + TAG + '\n</body>');
  fs.writeFileSync(f, s);
  changed++;
}

console.log(`share-wa: ${files.length} pages scanned, ${changed} updated, ${missing.length} missing`);
if (missing.length) { for (const m of missing) console.log('  missing:', m); process.exit(checkOnly ? 1 : 0); }
