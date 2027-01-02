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
const flipAt = core.nextFlip ? core.nextFlip(NOW.getTime()) : core.target;
const left = days > 0 ? Math.max(0, flipAt.getTime() - NOW.getTime()) : 0;
const secs = Math.floor(left / 1000);
const parts = {days, hours: Math.floor((secs % 86400) / 3600), minutes: Math.floor((secs % 3600) / 60)};

/* طابع الرندر: مصدر الحقيقة الوحيد للرقم المخبوز. الفحص بيقارن رقم كل صفحة
   بالرقم اللي هنا، مش بلحظة الكوميت — عشان مفيش رقمين يتناقضوا. */
fs.writeFileSync(path.join(ROOT, '.render-stamp.json'),
  JSON.stringify({rendered_at: NOW.toISOString(), days}, null, 2) + '\n');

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

/* ---------- الحماية قبل أي كتابة: الرقم ميرجعش لورا وميقفزش ---------- */
const problems = [];
if (process.env.ALLOW_JUMP !== '1') {
  // الحارس بيقارن بالرقم **المنشور على الموقع** (PUBLISHED_DAYS) مش بالرقم اللي في
  // الملف. الفرق مهم: الملف على main بيتأخر لما يتدمج فرع قديم شايل رقمه القديم،
  // وكان الحارس بيقرا الرجوع الطبيعي (٤١ ← ٣٩ لأن الوقت عدّى) كإنه قفزة ويقفل النشر
  // كله. اللايف هو اللي الزائر شايفه، وهو المرجع الصح.
  const liveRaw = process.env.PUBLISHED_DAYS;
  const fromLive = liveRaw != null && String(liveRaw).trim() !== '';
  const oldDays = fromLive
    ? unNum(liveRaw)
    : unNum(cell(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), 'days'));
  const src = fromLive ? 'المنشور' : 'الملف';
  if (Number.isFinite(oldDays)) {
    if (parts.days > oldDays) problems.push('العدد رجع لورا (' + src + '): ' + oldDays + ' → ' + parts.days + ' (بيقل يوم كل يوم، مبيزيدش)');
    else if (oldDays - parts.days > 1) problems.push('العدد قفز (' + src + '): ' + oldDays + ' → ' + parts.days + ' (أكتر من يوم في مرة)');
  }
}
if (problems.length) {
  console.error('وقفت من غير ما أكتب حاجة:\n- ' + problems.join('\n- ') + '\nلو ده مقصود، شغّل بـ ALLOW_JUMP=1');
  process.exit(1);
}

/* ---------- الكتابة ---------- */
let touched = 0;
const changed = [];
const visited = [];
const DRY = process.env.RENDER_DRY === '1';
function edit(file, fn) {
  visited.push(file);
  const p = path.join(ROOT, file);
  const before = fs.readFileSync(p, 'utf8');
  const after = fn(before);
  if (after !== before) { if (!DRY) fs.writeFileSync(p, after); touched++; changed.push(file); }
  return {before, after};
}
/* بيطلّع الرقم من الـHTML زي ما هو مكتوب (عربي أو إنجليزي) */
function cell(html, id) {
  const m = html.match(new RegExp('id="' + id + '">([^<]*)<'));
  return m ? m[1] : null;
}
function dayCell(html) {
  const m = html.match(/<b data-days-left>([^<]*)<\/b>/);
  return m ? m[1] : null;
}
function listRows(html) {
  const m = html.match(/<ul id="pt-list">[\s\S]*?<\/ul>/);
  if (!m) return [];
  return [...m[0].matchAll(/<li[^>]*><span>([^<]*)<\/span><b>([^<]*)<\/b><\/li>/g)].map((x) => x[1] + ' ' + x[2]);
}
function unNum(text) {
  if (text == null) return NaN;
  return Number(String(text).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9]/g, ''));
}
function must(html, re, what) { if (!re.test(html)) throw new Error('مفيش مطابقة لـ' + what); return html; }

const seen = {};
for (const [file, lang] of [['index.html', 'ar'], ['en/index.html', 'en']]) {
  const box = prayerBox(lang);
  const res = edit(file, (html) => {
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
  seen[lang] = {
    before: {days: cell(res.before, 'days'), hours: cell(res.before, 'hours'), minutes: cell(res.before, 'minutes'), rows: listRows(res.before)},
    after: {days: cell(res.after, 'days'), hours: cell(res.after, 'hours'), minutes: cell(res.after, 'minutes'), rows: listRows(res.after)},
  };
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
const newDays = parts.days;
const dayBefore = {};
for (const [file, lang] of dayFiles) {
  const res = edit(file, (html) => {
    html = must(html, /<b data-days-left>[^<]*<\/b>/, 'data-days-left in ' + file);
    html = html.replace(/(<b data-days-left>)[^<]*(<\/b>)/, (m, a, b) => a + num(parts.days, lang) + b);
    html = html.replace(/<p class="count" hidden>/, '<p class="count">');
    html = html.replace(/<p class="note" data-clock-fallback>/, '<p class="note" data-clock-fallback hidden>');
    return html;
  });
  dayBefore[file] = dayCell(res.before);
}


/* صفحات /ramadan-2027/: عندها نفس العدّاد بصيغة <span id="rk-days">، وكانت
   برّه الرندر اليومي فبتقعد على رقم الأمس — والفحص بيسامح صفر. (٣١ ديسمبر ٢٠٢٦) */
const landingFiles = [];
for (const [file, lang] of [['ramadan-2027/index.html', 'ar'], ['en/ramadan-2027/index.html', 'en'], ['how-many-days-until-ramadan/index.html', 'ar']]) {
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const res = edit(file, (html) => {
    html = must(html, /<span id="rk-days">[^<]*<\/span>/, 'rk-days in ' + file);
    return html.replace(/(<span id="rk-days">)[^<]*(<\/span>)/, (m, a, b) => a + num(parts.days, lang) + b);
  });
  landingFiles.push([file, dayCell(res.before)]);
}

/* صفحات «كم بقي على رمضان»: كل خانات العدّاد بتتخبز، مش الخانة الكبيرة بس —
   الصفحة هدفها السؤال ده، ومن غير JS لازم الزائر يقرا رقم مش شرطة.
   الـJS بعد كده بيحدّث الأرقام لو اتغيّرت بعد النشر. (٢ يناير ٢٠٢٧) */
const howManyFiles = [
  ['how-many-days-until-ramadan/index.html', 'ar'],
  ['en/how-many-days-until-ramadan/index.html', 'en'],
];
const howManyDays = parts.days;
const howManyWeeks = Math.floor(howManyDays / 7);
const howManyRest = howManyDays % 7;
const unit = (lang, n) => (lang === 'en' ? (n === 1 ? ' day' : ' days') : ' يومًا');
for (const [file, lang] of howManyFiles) {
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const d = num(howManyDays, lang), w = num(howManyWeeks, lang), r = num(howManyRest, lang);
  const inline = d + unit(lang, howManyDays);
  edit(file, (html) => {
    html = must(html, /<span id="rk-days">[^<]*<\/span>/, 'rk-days in ' + file);
    html = html.replace(/(<span id="rk-days">)[^<]*(<\/span>)/, (m, a, b) => a + d + b);
    for (const id of ['rk-days-inline', 'rk-days-2']) {
      html = must(html, new RegExp('<b id="' + id + '">[^<]*<\\/b>'), id + ' in ' + file);
      html = html.replace(new RegExp('(<b id="' + id + '">)[^<]*(<\\/b>)'), (m, a, b) => a + inline + b);
    }
    for (const id of ['rk-weeks', 'rk-weeks-2', 'rk-weeks-3']) {
      html = must(html, new RegExp('<b id="' + id + '">[^<]*<\\/b>'), id + ' in ' + file);
      html = html.replace(new RegExp('(<b id="' + id + '">)[^<]*(<\\/b>)'), (m, a, b) => a + w + b);
    }
    for (const id of ['rk-weekdays', 'rk-weekdays-2', 'rk-weekdays-3']) {
      html = must(html, new RegExp('<b id="' + id + '">[^<]*<\\/b>'), id + ' in ' + file);
      html = html.replace(new RegExp('(<b id="' + id + '">)[^<]*(<\\/b>)'), (m, a, b) => a + r + b);
    }
    return html;
  });
}

/* ---------- التقرير ---------- */
function line(lang, key, label) {
  const b = seen[lang].before[key], a = seen[lang].after[key];
  return label + ': ' + a + (b === a ? ' (زي ما هو)' : ' (كان ' + b + ')');
}
const report = [];
report.push('العدّاد (عربي) — ' + line('ar', 'days', 'أيام') + ' · ' + line('ar', 'hours', 'ساعات') + ' · ' + line('ar', 'minutes', 'دقايق'));
report.push('العدّاد (إنجليزي) — ' + line('en', 'days', 'days') + ' · ' + line('en', 'hours', 'hours') + ' · ' + line('en', 'minutes', 'minutes'));
for (const [lang, label] of [['ar', 'المواقيت (عربي)'], ['en', 'المواقيت (إنجليزي)']]) {
  const b = seen[lang].before.rows, a = seen[lang].after.rows;
  if (!b.length) { report.push(label + ' — ' + a.join(' · ')); continue; }
  const diffs = a.map((row, i) => (row !== b[i] ? row + ' (كان ' + (b[i] || '—') + ')' : null)).filter(Boolean);
  report.push(label + ' — ' + (diffs.length ? diffs.length + ' اتغيروا: ' + diffs.join(' · ') : 'زي ما هي'));
}
const dayMoved = Object.entries(dayBefore).filter(([f]) => changed.includes(f)).length;
report.push('صفحات الأيام — ' + dayFiles.length + ' صفحة، اتكتب فيهم ' + newDays + ' يوم، اتغيّر منهم ' + dayMoved);
if (landingFiles.length) {
  const moved = landingFiles.filter(([f]) => changed.includes(f)).length;
  report.push('صفحات رمضان ٢٠٢٧ — ' + landingFiles.length + ' صفحة، اتغيّر منهم ' + moved);
}
report.push('ملفات اتغيّرت — ' + touched);
console.log(report.join('\n'));

/* الثواني مش بتتكتب: بتتغير كل لحظة، والجافاسكريبت بيملاها أول ما الصفحة تفتح. */
if (process.env.RENDER_JSON === '1') {
  console.log(JSON.stringify({at: NOW.toISOString(), days: parts.days, hours: parts.hours, minutes: parts.minutes, dayPages: dayFiles.length, filesChanged: touched, changed, visited}, null, 1));
}
if (problems.length) {
  console.error('\nمش هينفع أكمّل:\n- ' + problems.join('\n- ') + '\nلو ده مقصود، شغّل بـ ALLOW_JUMP=1');
  process.exit(1);
}
