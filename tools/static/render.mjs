#!/usr/bin/env node
/* بيحط الرقم الحقيقي ومواقيت اليوم في الـHTML نفسه، مش يسيبها للجافاسكريبت.
   نفس مصدر التاريخ ونفس قاعدة التحويل عند مغرب القاهرة (countdown-core.js)،
   ونفس حساب المواقيت (prayer-times.js). الجافاسكريبت بيفضل بيحدّث بعد التحميل.
   الاستخدام: TZ=Africa/Cairo node tools/static/render.mjs */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NOW = process.env.RENDER_NOW ? new Date(process.env.RENDER_NOW) : new Date();
const AR = '٠١٢٣٤٥٦٧٨٩';

function run(file, ctx) {
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx);
  return ctx;
}

/* ---------- العدّاد ---------- */
const core = run('countdown-core.js', {window: {}, Intl, Date, Math}).window.RK;
const days = core.daysLeft(NOW.getTime());
const left = Math.max(0, core.target.getTime() - NOW.getTime());
const secs = Math.floor(left / 1000);
const parts = {days, hours: Math.floor((secs % 86400) / 3600), minutes: Math.floor((secs % 3600) / 60)};

function num(n, lang) { return new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'ar-EG', {useGrouping: false}).format(n); }
function pad2(n, lang) { const s = num(n, lang); return s.length >= 2 ? s : (lang === 'en' ? '0' : AR[0]) + s; }

/* ---------- المواقيت ---------- */
function prayerBox(lang) {
  const doc = {documentElement: {getAttribute: () => lang}, getElementById: () => null};
  const ctx = {window: {}, document: doc, Intl, Date, Math, console};
  if (lang === 'en') run('prayer-times-en.js', ctx);
  run('hijri.js', ctx);
  run('prayer-times.js', ctx);
  const P = ctx.window.PrayerTimes;
  const eg = P.COUNTRIES.find((c) => c.c === 'EG');
  const city = eg.cities[0]; // القاهرة
  const tz = city[3], lat = city[1], lng = city[2];
  const t = P.times(NOW, tz, lat, lng, 'egypt', false);
  const locale = lang === 'en' ? 'en-GB' : 'ar-EG';
  const fmt = (d) => (d ? new Intl.DateTimeFormat(locale, {timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true}).format(d) : '—');
  const names = lang === 'en'
    ? [['fajr', 'Fajr'], ['sunrise', 'Sunrise'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']]
    : [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  let next = null;
  names.forEach((n) => { if (!next && n[0] !== 'sunrise' && t[n[0]] && t[n[0]] > NOW) next = n[0]; });
  const rows = names.map((n) => '<li' + (n[0] === next ? ' class="next"' : '') + '><span>' + n[1] + '</span><b>' + fmt(t[n[0]]) + '</b></li>').join('');
  const where = lang === 'en'
    ? 'Cairo, Egypt · default city, pick yours'
    : 'القاهرة، مصر · مدينة افتراضية، اختر مدينتك';
  let date = new Intl.DateTimeFormat(locale, {timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}).format(NOW);
  const H = ctx.window.RKHijri;
  if (H) {
    const p = {};
    new Intl.DateTimeFormat('en-US', {timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric'})
      .formatToParts(NOW).forEach((x) => { p[x.type] = x.value; });
    const h = H.fromMs(Date.UTC(+p.year, +p.month - 1, +p.day, 12));
    if (h) date += ' · ' + (lang === 'en'
      ? h.d + ' ' + h.en + ' ' + h.y + ' AH'
      : num(h.d, 'ar') + ' ' + h.ar + ' ' + num(h.y, 'ar') + ' هـ');
  }
  return {rows, where, date, next};
}

/* ---------- الكتابة ---------- */
let touched = 0;
function edit(file, fn) {
  const p = path.join(ROOT, file);
  const before = fs.readFileSync(p, 'utf8');
  const after = fn(before);
  if (after !== before) { fs.writeFileSync(p, after); touched++; }
  return after;
}
function must(html, re, what) { if (!re.test(html)) throw new Error('مفيش مطابقة لـ' + what); return html; }

for (const [file, lang] of [['index.html', 'ar'], ['en/index.html', 'en']]) {
  const box = prayerBox(lang);
  edit(file, (html) => {
    html = must(html, /(<span class="time-value[^"]*" id="days">)[^<]*(<\/span>)/, 'days');
    html = html.replace(/(<span class="time-value[^"]*" id="days">)[^<]*(<\/span>)/, (m, a, b) => a + num(parts.days, lang) + b);
    html = html.replace(/(<span class="time-value[^"]*" id="hours">)[^<]*(<\/span>)/, (m, a, b) => a + pad2(parts.hours, lang) + b);
    html = html.replace(/(<span class="time-value[^"]*" id="minutes">)[^<]*(<\/span>)/, (m, a, b) => a + pad2(parts.minutes, lang) + b);
    html = must(html, /<ul id="pt-list">[\s\S]*?<\/ul>/, 'pt-list');
    html = html.replace(/(<ul id="pt-list">)[\s\S]*?(<\/ul>)/, (m, a, b) => a + box.rows + b);
    html = html.replace(/(<p class="pt-where" id="pt-where">)[\s\S]*?(<\/p>)/, (m, a, b) => a + box.where + b);
    html = html.replace(/(<p class="pt-date" id="pt-date">)[\s\S]*?(<\/p>)/, (m, a, b) => a + box.date + b);
    return html;
  });
}

const dayFiles = [];
for (const base of ['days', 'en/days']) {
  const dir = path.join(ROOT, base);
  if (!fs.existsSync(dir)) continue;
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'index.html');
    if (fs.existsSync(f)) dayFiles.push([path.relative(ROOT, f), base === 'en/days' ? 'en' : 'ar']);
  }
}
for (const [file, lang] of dayFiles) {
  edit(file, (html) => {
    html = must(html, /<b data-days-left>[^<]*<\/b>/, 'data-days-left in ' + file);
    html = html.replace(/(<b data-days-left>)[^<]*(<\/b>)/, (m, a, b) => a + num(parts.days, lang) + b);
    html = html.replace(/<p class="count" hidden>/, '<p class="count">');
    html = html.replace(/<p class="note" data-clock-fallback>/, '<p class="note" data-clock-fallback hidden>');
    return html;
  });
}

/* الثواني مش بتتكتب: بتتغير كل لحظة، والجافاسكريبت بيملاها أول ما الصفحة تفتح. */
console.log(JSON.stringify({at: NOW.toISOString(), days: parts.days, hours: parts.hours, minutes: parts.minutes, dayPages: dayFiles.length, filesChanged: touched}, null, 1));
