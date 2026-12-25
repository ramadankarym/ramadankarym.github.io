#!/usr/bin/env node
/* فحص صفحات إندونيسيا: الملفات، الوسوم، الجداول، الـ sitemap، وhreflang.
   الاستخدام:
     node tools/id/check.mjs             فحص محلي (من غير إنترنت)
     node tools/id/check.mjs --kemenag   وكمان مقارنة المواقيت بجدول Kemenag المنشور
*/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const S = require(path.join(ROOT, 'id/salat.js'));
const WITH_KEMENAG = process.argv.includes('--kemenag');
/* نسخة الملفات المشتركة بتتقرا من المولّد نفسه: رفع النسخة (V) ما يحتاجش تعديل
   في مكانين، والفحص ما يفشلش لمجرد إن النسخة اتغيرت. */
const V = (fs.readFileSync(path.join(ROOT, 'tools/id/build.mjs'), 'utf8').match(/const V = '([^']+)'/) || [])[1] || '2';

const CITIES = [
  ['jakarta', '1301', -6.2088, 106.8456, 7], ['surabaya', '1638', -7.2575, 112.7521, 7],
  ['bandung', '1219', -6.9175, 107.6191, 7], ['medan', '0228', 3.5952, 98.6722, 7],
  ['semarang', '1433', -6.9932, 110.4203, 7], ['makassar', '2622', -5.1477, 119.4327, 8],
  ['palembang', '0816', -2.9761, 104.7754, 7], ['yogyakarta', '1505', -7.7956, 110.3695, 7],
  ['denpasar', '1709', -8.6705, 115.2126, 8], ['bekasi', '1221', -6.2383, 106.9756, 7]
];

/* مرجع Kemenag اللي بنقارن بيه (api.myquran.com) فيه صف باندونج مش متسق مع نفسه:
   بيطلّع الشروق قبل جاكرتا ٦ دقايق والمغرب بعدها دقيقتين، وده مستحيل جغرافياً
   (باندونج جنوب جاكرتا بـ٠.٧° وشرقها بـ٠.٧°). الفرق المسموح هناك موثّق هنا. */
const KNOWN_REF_GAP = { bandung: { gap: 6, why: 'صف باندونج في المرجع نفسه مش متسق مع صف جاكرتا' } };

/* مدن موقوفة: الصفحة موجودة بس مش منشورة — لا قايمة ولا sitemap، وعليها noindex. */
const HELD = new Set(['bandung']);
const LIVE = CITIES.filter(([slug]) => !HELD.has(slug));

const fails = [];
const ok = [];
const fail = (m) => fails.push(m);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const pages = ['id/index.html', ...CITIES.map(([slug]) => `id/${slug}/index.html`)];
for (const p of pages) if (!fs.existsSync(path.join(ROOT, p))) fail(`صفحة ناقصة: ${p}`);

/* ---------- كل صفحة ---------- */
for (const p of pages) {
  if (!fs.existsSync(path.join(ROOT, p))) continue;
  const h = read(p);
  if (!/<html lang="id" dir="ltr">/.test(h)) fail(`${p}: lang/dir`);
  if (!/rel="canonical"/.test(h)) fail(`${p}: مفيش canonical`);
  const slugOf = p === 'id/index.html' ? null : p.split('/')[1];
  const held = slugOf && HELD.has(slugOf);
  if (held && !/name="robots" content="noindex/.test(h)) fail(`${p}: صفحة موقوفة من غير noindex`);
  if (!held && /noindex/i.test(h)) fail(`${p}: noindex`);
  if (!h.includes('share-wa.js')) fail(`${p}: سطر واتساب ناقص`);
  if (held) {
    if (/id="rk-imsak"/.test(h)) fail(`${p}: صفحة موقوفة وفيها جدول مواقيت`);
    if (/Ihtiyat 2 menit/.test(h)) fail(`${p}: صفحة موقوفة وفيها سطر المواقيت`);
  }
  for (const a of [`id.css?v=${V}`, `salat.js?v=${V}`, `id-page.js?v=${V}`]) {
    if (!h.includes(a)) fail(`${p}: مش بيحمّل ${a}`);
  }
  /* menu bahasa: tombolnya harus digerakkan lang-switch.js (kalau tidak, tombolnya
     mati seperti yang dilaporkan), dan tiga entrinya harus lengkap. */
  if (!/lang-switch\.js\?v=\d+/.test(h)) fail(`${p}: مش بيحمّل lang-switch.js — زرار اللغة مش هيفتح`);
  if (!/class="lang-switch"/.test(h)) fail(`${p}: مفيش زرار لغة`);
  for (const tag of ['hreflang="id"', 'hreflang="ar"', 'hreflang="en"']) {
    if (!new RegExp(`class="lang-menu"[\\s\\S]*${tag}`).test(h)) fail(`${p}: قائمة اللغة ناقصة ${tag}`);
  }
  const self = p === 'id/index.html' ? '/id/' : '/' + p.replace(/index\.html$/, '');
  if (!h.includes(`href="${self}" hreflang="id"`)) fail(`${p}: بند Bahasa Indonesia مش بيشاور على الصفحة نفسها (${self})`);
  for (const alt of ['id-ID', 'ar', 'en', 'x-default']) {
    if (!new RegExp(`<link rel="alternate" hreflang="${alt}"`).test(h)) fail(`${p}: ناقص alternate hreflang=${alt}`);
  }
  if (/[٠-٩]/.test(h)) fail(`${p}: فيه أرقام هندية`);
  if (/googleapis|gstatic/.test(h)) fail(`${p}: طلب خطوط من جوجل`);
}

/* ---------- صفحات المدن: 30 يوم ---------- */
const DAYS = 30;
for (const [slug] of CITIES) {
  const p = `id/${slug}/index.html`;
  if (!fs.existsSync(path.join(ROOT, p))) continue;
  if (HELD.has(slug)) continue;   /* الموقوفة مش عليها جداول أصلاً — بيتأكد فوق */
  const h = read(p);
  const rows = [...h.matchAll(/<tr data-date="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/tr>/g)];
  if (rows.length !== DAYS) fail(`${p}: ${rows.length} يوم بدل ${DAYS}`);
  if (rows[0] && rows[0][1] !== '2027-02-08') fail(`${p}: أول يوم ${rows[0][1]}`);
  if (rows.length && rows[rows.length - 1][1] !== '2027-03-09') fail(`${p}: آخر يوم ${rows[rows.length - 1][1]}`);
  for (const [, date, body] of rows) {
    const cells = [...body.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
    if (cells.length !== 10) { fail(`${p} ${date}: ${cells.length} خلية بدل 10`); break; }
    const times = cells.slice(2);
    if (!times.every((t) => /^\d{2}:\d{2}$/.test(t))) { fail(`${p} ${date}: وقت مش بصيغة HH:MM`); break; }
    const [imsak, fajr, sunrise, dhuhr, asr, maghrib, isha, fast] = times.map((t) => {
      const [a, b] = t.split(':').map(Number); return a * 60 + b;
    });
    /* ساعات الصوم: من الفجر للمغرب، مش من الإمساك */
    if (fast !== maghrib - fajr) { fail(`${p} ${date}: ساعات الصوم ${times[7]} مش ${maghrib - fajr} دقيقة`); break; }
    if (!(imsak === fajr - 10)) { fail(`${p} ${date}: الإمساك مش ١٠ دقايق قبل الفجر`); break; }
    if (!(fajr < sunrise && sunrise < dhuhr && dhuhr < asr && asr < maghrib && maghrib < isha)) {
      fail(`${p} ${date}: ترتيب المواقيت غلط`); break;
    }
  }
}

/* ---------- hreflang ---------- */
const hub = read('id/index.html');
for (const tag of ['hreflang="id-ID"', 'hreflang="ar"', 'hreflang="en"', 'hreflang="x-default"']) {
  if (!hub.includes(tag)) fail(`id/index.html: ناقص ${tag}`);
}
for (const p of ['index.html', 'en/index.html']) {
  if (!read(p).includes('hreflang="id-ID"')) fail(`${p}: مش بيشاور على النسخة الإندونيسية`);
}

/* ---------- sitemap ---------- */
const sm = read('sitemap.xml');
for (const u of ['/id/', ...LIVE.map(([s]) => `/id/${s}/`)]) {
  if (!sm.includes(`<loc>https://ramadankarym.github.io${u}</loc>`)) fail(`sitemap: ناقص ${u}`);
}
for (const [slug] of CITIES.filter(([s]) => HELD.has(s))) {
  if (sm.includes(`/id/${slug}/`)) fail(`sitemap: صفحة موقوفة ${slug} لسه في الخريطة`);
}

/* ---------- مقارنة Kemenag (اختياري، محتاج إنترنت) ---------- */
if (WITH_KEMENAG) {
  const keys = { fajr: 'subuh', sunrise: 'terbit', dhuhr: 'dzuhur', asr: 'ashar', maghrib: 'maghrib', isha: 'isya', imsak: 'imsak' };
  const toMin = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  for (const [slug, id, lat, lon, tz] of CITIES) {
    let worst = 0, worstAt = '';
    for (const [y, m] of [[2026, 2], [2026, 8]]) {
      const r = await fetch(`https://api.myquran.com/v2/sholat/jadwal/${id}/${y}/${String(m).padStart(2, '0')}`);
      if (!r.ok) { fail(`Kemenag ${slug}: الرد ${r.status}`); break; }
      const j = await r.json();
      if (!j.status) { fail(`Kemenag ${slug}: مفيش بيانات`); break; }
      for (const row of j.data.jadwal) {
        const [yy, mm, dd] = row.date.split('-').map(Number);
        const t = S.times(yy, mm, dd, lat, lon, tz);
        for (const [k, kk] of Object.entries(keys)) {
          if (t[k] === null) continue;
          const d = Math.abs(toMin(row[kk]) - t[k]);
          if (d > worst) { worst = d; worstAt = `${row.date} ${kk} ${row[kk]} vs ${S.hhmm(t[k])}`; }
        }
      }
    }
    const line = `${slug.padEnd(11)} أقصى فرق ${worst} دقيقة${worstAt ? ` (${worstAt})` : ''}`;
    console.log(line);
    const known = KNOWN_REF_GAP[slug];
    const limit = known ? known.gap : 3;
    if (worst > limit) fail(`Kemenag ${slug}: فرق ${worst} دقيقة`);
    else if (known) console.log(`             (${known.why}؛ الحد المسموح ${known.gap})`);
    else ok.push(slug);
  }
}

console.log('');
if (fails.length) {
  console.log(`فشل ${fails.length} فحص:`);
  fails.slice(0, 30).forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log(`كل فحوص صفحات إندونيسيا عدّت (${pages.length} صفحة)`);
