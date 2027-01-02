#!/usr/bin/env node
/* فحص «خريطة واحدة»: ملف sitemap واحد، سطر Sitemap واحد في robots.txt، ومفيش lastmod.

   السبب (٢ يناير ٢٠٢٧): كان فيه sitemap.xml و sitemaps/main.xml متطابقين بايت
   ببايت و sitemap-index.xml بيشاور على التاني، والاتنين معرّفين في robots.txt —
   فجوجل بيقرا نفس اللينكات مرتين. والفحص القديم كان بيتأكد إن الـindex موجود،
   يعني كان بيثبّت العيب بدل ما يمسكه.

   الاستخدام:
     node tools/sitemap/check-single.mjs            يفحص الريبو
     node tools/sitemap/check-single.mjs --self-test  اختبار سالب على fixtures */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SELF_TEST = process.argv.includes('--self-test');

const SITE = 'https://ramadankarym.github.io';
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
  </url>
</urlset>
`;
const ROBOTS_OK = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;

export function checkSingle(dir) {
  const problems = [];
  const has = (f) => fs.existsSync(path.join(dir, f));
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');

  if (!has('sitemap.xml')) problems.push('sitemap.xml مش موجود');
  else {
    const xml = read('sitemap.xml');
    if (/<lastmod>/.test(xml)) problems.push('sitemap.xml فيه <lastmod> — الخريطة مبتكتبش lastmod (الصفحات بتتغير كل يوم بالرندر)');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    const dup = locs.filter((u, i) => locs.indexOf(u) !== i);
    if (dup.length) problems.push(`لينك مكرر في sitemap.xml: ${[...new Set(dup)].slice(0, 5).join(' · ')}`);
  }

  for (const f of ['sitemap-index.xml', 'sitemaps/main.xml']) {
    if (has(f)) problems.push(`${f} لسه موجود — خريطة واحدة بس: sitemap.xml`);
  }
  if (fs.existsSync(path.join(dir, 'sitemaps'))) {
    const extra = fs.readdirSync(path.join(dir, 'sitemaps')).filter((f) => f.endsWith('.xml'));
    if (extra.length) problems.push(`في ملفات XML في /sitemaps/: ${extra.join(', ')} — مكانها sitemap.xml`);
  }

  if (!has('robots.txt')) problems.push('robots.txt مش موجود');
  else {
    const robots = read('robots.txt');
    const lines = [...robots.matchAll(/^sitemap:\s*(\S+)\s*$/gim)].map((m) => m[1]);
    if (lines.length !== 1) problems.push(`robots.txt فيه ${lines.length} سطر Sitemap — لازم سطر واحد بس (${SITE}/sitemap.xml)`);
    else if (lines[0] !== `${SITE}/sitemap.xml`) problems.push(`robots.txt بيعرّف ${lines[0]} — لازم ${SITE}/sitemap.xml`);
    if (/^disallow:\s*\/\s*$/im.test(robots)) problems.push('robots.txt فيه «Disallow: /» — الموقع كله مقفول على جوجل');
  }
  return problems;
}

function selfTest() {
  const cases = [
    ['نضيف: ملف واحد وسطر واحد', {}, true],
    ['sitemap-index.xml رجع', {'sitemap-index.xml': '<?xml version="1.0"?><sitemapindex/>'}, false],
    ['sitemaps/main.xml رجع', {'sitemaps/main.xml': XML}, false],
    ['سطرين Sitemap في robots', {'robots.txt': ROBOTS_OK + `Sitemap: ${SITE}/sitemap-index.xml\n`}, false],
    ['lastmod رجع في الخريطة', {'sitemap.xml': XML.replace('<loc>', '<lastmod>2027-01-02</lastmod><loc>')}, false],
    ['لينك مكرر', {'sitemap.xml': XML.replace('</urlset>', `  <url>\n    <loc>${SITE}/</loc>\n  </url>\n</urlset>`)}, false],
    ['robots بلا سطر Sitemap', {'robots.txt': 'User-agent: *\nAllow: /\n'}, false],
    ['Disallow: /', {'robots.txt': `User-agent: *\nDisallow: /\n\nSitemap: ${SITE}/sitemap.xml\n`}, false],
  ];
  let bad = 0;
  for (const [name, files, wantPass] of cases) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm1-'));
    try {
      fs.writeFileSync(path.join(dir, 'sitemap.xml'), XML);
      fs.writeFileSync(path.join(dir, 'robots.txt'), ROBOTS_OK);
      for (const [f, body] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive: true});
        fs.writeFileSync(path.join(dir, f), body);
      }
      const problems = checkSingle(dir);
      const pass = problems.length === 0;
      if (pass !== wantPass) { bad++; console.log(`  ✗ ${name}: متوقع ${wantPass ? 'PASS' : 'FAIL'} وطلع ${pass ? 'PASS' : 'FAIL'} — ${problems.join(' · ')}`); }
      else console.log(`  ✓ ${name} → ${pass ? 'PASS' : 'FAIL'}`);
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  }
  if (bad) { console.log(`✗ فحص «خريطة واحدة»: ${bad} حالة غلط`); return 1; }
  console.log(`✓ فحص «خريطة واحدة»: ${cases.length} حالة، كلهم صح`);
  return 0;
}

if (SELF_TEST) process.exit(selfTest());

const problems = checkSingle(ROOT);
if (problems.length) {
  console.log('✗ خريطة واحدة:');
  for (const p of problems) console.log('  ✗ ' + p);
  process.exit(1);
}
console.log('✓ خريطة واحدة: sitemap.xml بس، سطر Sitemap واحد، بلا lastmod');
