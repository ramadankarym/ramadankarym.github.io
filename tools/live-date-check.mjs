#!/usr/bin/env node
/* بيتأكد إن التاريخ المكتوب في HTML على الموقع اللايف = تاريخ النهاردة بتوقيت القاهرة.
   السبب: الزاحف واللي من غير JS بيقروا HTML زي ما هو، فلما الرندر يتأخر يوم، جوجل
   ومعاينات السوشيال بيشوفوا تاريخ قديم من غير ما حد ياخد باله.

   الاستخدام:
     node tools/live-date-check.mjs                  فحص عادي (٦ محاولات × ١٥ ثانية)
     node tools/live-date-check.mjs --attempts 1     محاولة واحدة
     node tools/live-date-check.mjs --expect 2026-12-29   للاختبار: يقارن بتاريخ تاني
   بيطلع بكود ١ لو التاريخ مش مطابق، وبيكتب رسالة عربي في ملخص الـjob لو موجود. */
import process from 'node:process';
import fs from 'node:fs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const BASE = arg('base', 'https://ramadankarym.github.io');
const ATTEMPTS = Number(arg('attempts', '6'));
const DELAY = Number(arg('delay', '15')) * 1000;
const EXPECT = arg('expect', '');

const PAGES = [
  {name: 'العربي', url: BASE + '/', locale: 'ar-EG', digits: 'ar'},
  {name: 'الإنجليزي', url: BASE + '/en/', locale: 'en-GB', digits: 'en'},
];

function todayInCairo() {
  if (EXPECT) return EXPECT;
  // تاريخ الساعة: الصفحة بتترندر بنفس الرن، فالفحص بيسأل «هل اللي على الموقع
  // هو تاريخ الرندر؟» — مش «هل السلوت اللي فات اتنفذ؟». التاريخ من السلوت هنا
  // كان بيخلّي كل ديبلوي مجدول يفشل، لأن كرونات النشر قبل ٩ م (١ يناير ٢٠٢٧).
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date()); // clock-date-ok: الصفحة بتترندر بنفس الرن
}

function expectedLine(dateISO, locale, digits) {
  const [y, m, d] = dateISO.split('-').map(Number);
  const noon = new Date(Date.UTC(y, m - 1, d, 12));
  const month = new Intl.DateTimeFormat(locale, {timeZone: 'UTC', month: 'long'}).format(noon);
  if (digits === 'ar') {
    const ar = (n) => String(n).replace(/[0-9]/g, (c) => '٠١٢٣٤٥٦٧٨٩'[Number(c)]);
    return ar(d) + ' ' + month + ' ' + ar(y);
  }
  return d + ' ' + month + ' ' + y;
}

async function grab(url) {
  const bust = url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now();
  const res = await fetch(bust, {cache: 'no-store', headers: {'cache-control': 'no-cache'}});
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();
  const m = html.match(/id="pt-date"[^>]*>([^<]*)</);
  return m ? m[1].trim() : null;
}

function summarize(lines, ok) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  const head = ok ? '### ✅ تاريخ الموقع اللايف مطابق للنهاردة' : '### ❌ الموقع اللايف مش مطابق للنهاردة';
  try {
    fs.appendFileSync(file, head + '\n\n' + lines.join('\n') + '\n');
  } catch { /* مفيش ملخص، مش مشكلة */ }
}

const want = todayInCairo();
const targets = PAGES.map((p) => ({...p, want: expectedLine(want, p.locale, p.digits)}));

let last = [];
for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  last = [];
  let allOk = true;
  for (const t of targets) {
    let got = null, err = null;
    try { got = await grab(t.url); } catch (e) { err = e.message; }
    const ok = !!(got && got.includes(t.want));
    if (!ok) allOk = false;
    last.push({...t, got, ok, err});
  }
  if (allOk) {
    console.log('تاريخ اللايف مطابق للنهاردة (' + want + '):');
    last.forEach((r) => console.log('  ' + r.name + ': ' + r.got));
    summarize(last.map((r) => '- ' + r.name + ': `' + r.got + '`'), true);
    process.exit(0);
  }
  console.log('محاولة ' + attempt + '/' + ATTEMPTS + ' — لسه مش مطابق:');
  last.forEach((r) => console.log('  ' + r.name + ': متوقع «' + r.want + '» — اللي على الموقع «' + (r.got || r.err || 'مفيش') + '»'));
  if (attempt < ATTEMPTS) await new Promise((r) => setTimeout(r, DELAY));
}

console.error('::error title=الموقع اللايف لسه بتاريخ قديم::النهاردة ' + want + ' والمكتوب على الموقع مش مطابق — الزاحف ومعاينات السوشيال بيشوفوا تاريخ قديم.');
summarize(last.map((r) => '- ' + r.name + ': متوقع `' + r.want + '` — اللي على الموقع `' + (r.got || r.err || 'مفيش') + '`'), false);
process.exit(1);
