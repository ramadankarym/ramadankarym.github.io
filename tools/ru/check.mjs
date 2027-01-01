#!/usr/bin/env node
/* فحص صفحات روسيا: الملفات، الوسوم، الجداول، شريط السوشيال، قائمة اللغة، الـsitemap،
   والفراغ اللي كان في آخر صف الجدول على الموبايل.
   بيشتغل من غير إنترنت، وبيتنادى من tools/preflight.mjs.
   الاستخدام: node tools/ru/check.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const S = require(path.join(ROOT, 'ru/salat.js'));

/* نسخة الملفات المشتركة بتتقرا من المولّد نفسه، فرفع النسخة ما يحتاجش تعديل هنا */
const BUILD = fs.readFileSync(path.join(ROOT, 'tools/ru/build.mjs'), 'utf8');
const V = (BUILD.match(/const V = '([^']+)'/) || [])[1] || '1';

/* نفس أرقام المولّد: لو اختلفوا الفحص بيفشل، وده المقصود */
const CITIES = [
  ['moskva', 55.7558, 37.6173, 3, 'Europe/Moscow', 'ru'],
  ['sankt-peterburg', 59.9343, 30.3351, 3, 'Europe/Moscow', 'ru'],
  ['kazan', 55.7963, 49.1088, 3, 'Europe/Moscow', 'tatarstan'],
  ['naberezhnye-chelny', 55.7436, 52.3958, 3, 'Europe/Moscow', 'tatarstan'],
  ['ufa', 54.7388, 55.9721, 5, 'Asia/Yekaterinburg', 'ru'],
  ['grozny', 43.3169, 45.6981, 3, 'Europe/Moscow', 'ru'],
  ['makhachkala', 42.9764, 47.5024, 3, 'Europe/Moscow', 'ru'],
  ['yekaterinburg', 56.8389, 60.6057, 5, 'Asia/Yekaterinburg', 'ru'],
  ['nizhny-novgorod', 56.3269, 44.0059, 3, 'Europe/Moscow', 'ru'],
  ['samara', 53.1959, 50.1002, 4, 'Europe/Samara', 'ru'],
  ['rostov-na-donu', 47.2357, 39.7015, 3, 'Europe/Moscow', 'ru'],
  ['simferopol', 44.9521, 34.1024, 3, 'Europe/Simferopol', 'ru']
];

/* النصوص العربية الوحيدة المسموحة في صفحة روسية: كلمة اللوجو واسم اللغة في القائمة والفوتر.
   أي عربي تاني = نص عربي فاضل من نسخة تانية. */
const AR_OK = ['رمضان كريم', 'العربية'];

/* شريط السوشيال: ٨ أزرار بالترتيب ده، ومن غير Pi */
const SOCIAL = [
  'https://www.facebook.com/RamadanKarym1448',
  'https://www.facebook.com/groups/ramadankarem1',
  'https://chat.whatsapp.com/BnFgo6SITL71IDhUFScol3',
  'https://t.me/ramadankarym_eg',
  'https://ramadankareem2027.blogspot.com/',
  'https://www.tiktok.com/@ramadankarym',
  'https://www.youtube.com/@ramadankareem_eg',
  'https://www.instagram.com/ramadankarym2027/'
];

const fails = [];
const fail = (m) => fails.push(m);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const DAYS = 30;
const pages = ['ru/index.html', ...CITIES.map(([slug]) => `ru/${slug}/index.html`)];

for (const p of pages) if (!fs.existsSync(path.join(ROOT, p))) fail(`صفحة ناقصة: ${p}`);

/* ---------- كل صفحة ---------- */
for (const p of pages) {
  if (!fs.existsSync(path.join(ROOT, p))) continue;
  const h = read(p);
  if (!/<html lang="ru" dir="ltr">/.test(h)) fail(`${p}: lang/dir`);
  if (!/rel="canonical"/.test(h)) fail(`${p}: مفيش canonical`);
  if (/noindex/i.test(h)) fail(`${p}: noindex`);
  if (!h.includes('share-wa.js')) fail(`${p}: سطر واتساب ناقص`);
  for (const a of [`ru.css?v=${V}`, `salat.js?v=${V}`, `ru-page.js?v=${V}`]) {
    if (!h.includes(a)) fail(`${p}: مش بيحمّل ${a}`);
  }
  if (/googleapis|gstatic/.test(h)) fail(`${p}: طلب خطوط من جوجل — المفروض مستضافة`);

  /* قائمة اللغة: الزرار محتاج lang-switch.js عشان يفتح، والأربع بنود كاملة */
  if (!/lang-switch\.js\?v=\d+/.test(h)) fail(`${p}: مش بيحمّل lang-switch.js — زرار اللغة مش هيفتح`);
  if (!/class="lang-switch"/.test(h)) fail(`${p}: مفيش زرار لغة`);
  for (const tag of ['hreflang="ru"', 'hreflang="ar"', 'hreflang="en"', 'hreflang="id"']) {
    if (!new RegExp(`class="lang-menu"[\\s\\S]*${tag}`).test(h)) fail(`${p}: قائمة اللغة ناقصة ${tag}`);
  }
  const self = p === 'ru/index.html' ? '/ru/' : '/' + p.replace(/index\.html$/, '');
  if (!h.includes(`href="${self}" hreflang="ru"`)) fail(`${p}: بند Русский مش بيشاور على الصفحة نفسها (${self})`);
  /* كل بند في المينيو لازم يكون لينك حقيقي، مش onclick فاضي */
  const menu = (h.match(/<span class="lang-menu"[\s\S]*?<\/span>/) || [''])[0];
  const menuLinks = [...menu.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);
  if (menuLinks.length !== 4) fail(`${p}: المينيو فيه ${menuLinks.length} لينك بدل ٤`);
  if (menuLinks.some((u) => !u || u.startsWith('#') || u.startsWith('javascript'))) fail(`${p}: لينك فاضي/onclick في المينيو`);
  if (/onclick/i.test(menu)) fail(`${p}: onclick في المينيو`);

  /* نص عربي فاضل */
  let rest = h;
  for (const s of AR_OK) rest = rest.split(s).join('');
  const ar = rest.match(/[\u0600-\u06FF][\u0600-\u06FF\s]{2,}/g);
  if (ar) fail(`${p}: نص عربي فاضل: ${ar.slice(0, 3).join(' | ')}`);

  /* شريط السوشيال */
  const nav = (h.match(/<nav class="follow"[\s\S]*?<\/nav>/) || [''])[0];
  if (!nav) fail(`${p}: مفيش شريط سوشيال`);
  else {
    const hrefs = [...nav.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    if (hrefs.length !== SOCIAL.length) fail(`${p}: ${hrefs.length} زرار سوشيال بدل ${SOCIAL.length}`);
    hrefs.forEach((u, i) => { if (u !== SOCIAL[i]) fail(`${p}: ترتيب السوشيال اتغير عند ${i + 1} (${u})`); });
    if (/pinet\.com/.test(nav)) fail(`${p}: زرار Pi موجود في الروسي`);
    if (!/follow-label/.test(nav)) fail(`${p}: مفيش تسمية فوق أزرار السوشيال`);
  }
}

/* ---------- صفحات المدن: ٣٠ يوم و٩ خانات ---------- */
for (const [slug, lat, lon, tz, , method] of CITIES) {
  const p = `ru/${slug}/index.html`;
  if (!fs.existsSync(path.join(ROOT, p))) continue;
  const h = read(p);
  const rows = [...h.matchAll(/<tr data-date="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/tr>/g)];
  if (rows.length !== DAYS) fail(`${p}: ${rows.length} يوم بدل ${DAYS}`);
  if (rows[0] && rows[0][1] !== '2027-02-08') fail(`${p}: أول يوم ${rows[0][1]}`);
  if (rows.length && rows[rows.length - 1][1] !== '2027-03-09') fail(`${p}: آخر يوم ${rows[rows.length - 1][1]}`);
  for (const [, date, body] of rows) {
    const cells = [...body.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
    if (cells.length !== 9) { fail(`${p} ${date}: ${cells.length} خلية بدل ٩`); break; }
    const times = cells.slice(2);
    if (!times.every((t) => /^\d{2}:\d{2}$/.test(t))) { fail(`${p} ${date}: وقت مش بصيغة HH:MM`); break; }
    const [fajr, sunrise, dhuhr, asr, maghrib, isha, fast] = times.map((t) => {
      const [a, b] = t.split(':').map(Number); return a * 60 + b;
    });
    /* ساعات الصوم: من الفجر للمغرب زي العربي، مش من الإمساك */
    if (fast !== maghrib - fajr) { fail(`${p} ${date}: الصوم ${times[6]} مش ${maghrib - fajr} دقيقة`); break; }
    if (!(fajr < sunrise && sunrise < dhuhr && dhuhr < asr && asr < maghrib && maghrib < isha)) {
      fail(`${p} ${date}: ترتيب المواقيت غلط`); break;
    }
    /* نفس أرقام الحساب في المولّد، مش رقم مكتوب بالإيد */
    const [y, m, d] = date.split('-').map(Number);
    const t = S.times(y, m, d, lat, lon, tz, S.METHODS[method]);
    if (S.hhmm(t.fajr) !== times[0] || S.hhmm(t.maghrib) !== times[4] || S.hhmm(t.fast) !== times[6]) {
      fail(`${p} ${date}: الجدول مش مطابق للحساب (${times[0]}/${S.hhmm(t.fajr)} · ${times[4]}/${S.hhmm(t.maghrib)})`); break;
    }
  }
}

/* ---------- شبكة الموبايل: ٧ خانات في ٤ أعمدة ---------- */
const css = read('ru/ru.css');
const mobileBlock = (css.match(/@media \(max-width: 560px\) \{[\s\S]*?\n\}/g) || []).join('\n');
if (!/table\.imsak td\.f \{[^}]*grid-column: span 2/.test(mobileBlock)) {
  fail('ru.css: آخر خانة (Пост) مش واخدة عمودين على الموبايل — الصف التاني هيسيب فراغ');
}
if (!/\.follow a \{/.test(css)) fail('ru.css: مفيش ستايل لشريط السوشيال (.follow a) — الأزرار هتطلع لينكات عادية');
if (!/table\.imsak td:nth-child\(1\)::after \{ content: none/.test(mobileBlock)) {
  fail('ru.css: كلمة «Ramadan» الإندونيسية لسه بتطلع بعد رقم اليوم');
}

/* ---------- hreflang + sitemap ---------- */
const hub = read('ru/index.html');
for (const tag of ['hreflang="ru-RU"', 'hreflang="ar"', 'hreflang="en"', 'hreflang="id"', 'hreflang="x-default"']) {
  if (!hub.includes(tag)) fail(`ru/index.html: ناقص ${tag}`);
}
for (const p of ['index.html', 'en/index.html', 'id/index.html']) {
  if (!read(p).includes('hreflang="ru"')) fail(`${p}: مش بيشاور على النسخة الروسية`);
}
const sm = read('sitemap.xml');
for (const u of ['/ru/', ...CITIES.map(([s]) => `/ru/${s}/`)]) {
  if (!sm.includes(`<loc>https://ramadankarym.github.io${u}</loc>`)) fail(`sitemap: ناقص ${u}`);
}

console.log('');
if (fails.length) {
  console.log(`فشل ${fails.length} فحص:`);
  fails.slice(0, 30).forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log(`كل فحوص صفحات روسيا عدّت (${pages.length} صفحة)`);
