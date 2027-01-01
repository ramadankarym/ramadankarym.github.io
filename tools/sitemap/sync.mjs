// sitemap.xml هو المصدر: المولّدات بتكتب فيه. الملف ده بيطلّع منه الحاجتين اللي جوجل بيقراهم:
//   sitemaps/main.xml    — نسخة مطابقة بايت ببايت
//   sitemap-index.xml    — الـindex اللي بيشاور عليها
// شغّله بعد أي تغيير في sitemap.xml: node tools/sitemap/sync.mjs
// preflight بيفشل لو الاتنين مش متزامنين، فمفيش drift بيسكت.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'sitemap.xml');
const OUT_DIR = path.join(ROOT, 'sitemaps');
const OUT = path.join(OUT_DIR, 'main.xml');
const INDEX = path.join(ROOT, 'sitemap-index.xml');
const SITE = 'https://ramadankarym.github.io';

const xml = fs.readFileSync(SRC, 'utf8');
if (!xml.includes('</urlset>')) throw new Error('sitemap.xml ناقص: مفيش </urlset>');
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!locs.length) throw new Error('sitemap.xml مفيش فيه <loc>');
const dates = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]).sort();
const lastmod = dates.length ? dates[dates.length - 1] : new Date().toISOString().slice(0, 10); // clock-date-ok: fallback لآخر تاريخ في السايت ماب، مش تاريخ سلوت

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, xml);

const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE}/sitemaps/main.xml</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>
</sitemapindex>
`;
fs.writeFileSync(INDEX, index);
console.log(`sitemap: ${locs.length} URL → sitemaps/main.xml · index lastmod ${lastmod}`);
