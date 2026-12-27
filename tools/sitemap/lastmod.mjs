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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'sitemap.xml');
const SITE = 'https://ramadankarym.github.io';
const DRY = process.argv.includes('--dry');
const CHECK = process.argv.includes('--check');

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
  const bad = added + fixed;
  if (bad) {
    console.log(`✗ ${bad} لينك lastmod بتاعه مش تاريخ آخر كوميت للملف`);
    const lines = out.split('\n').filter((l) => l.includes('<lastmod>')).length;
    void lines;
    process.exit(1);
  }
  console.log('✓ كل lastmod = تاريخ آخر كوميت للملف');
  process.exit(0);
}
if (DRY) { console.log('(dry run — مفيش كتابة)'); process.exit(missing.length ? 1 : 0); }
if (out !== xml) fs.writeFileSync(SRC, out);
process.exit(missing.length ? 1 : 0);
