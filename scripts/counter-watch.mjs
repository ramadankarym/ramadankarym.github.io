#!/usr/bin/env node
// حارس العدّاد: بيقرا الرقم المنشور فعليًا من HTML الموقع ويقارنه بالحساب من
// countdown-core.js (نفس منطق المغرب). لو اختلفوا → إنذار Issue.
// السبب: الموقع وقف على ٤١ من ٢٧ ديسمبر لأن الوركفلو كان بيفشل، والرقم الغلط
// فضل على صفحة عامة (Main، ٢٩ ديسمبر ٨:٠٦ م).
import { readFileSync } from 'node:fs';

const SITE = process.env.SITE_URL || 'https://ramadankarym.github.io/';
const AR = '٠١٢٣٤٥٦٧٨٩';
const toLatin = (s) => String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d));

function expectedDays() {
  const src = readFileSync('countdown-core.js', 'utf8');
  const g = {};
  // الملف IIFE بيحتاج window بس
  new Function('window', src)(g);
  return g.RK.daysLeft();
}

async function publishedDays() {
  const res = await fetch(SITE, { headers: { 'cache-control': 'no-cache' } });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' من ' + SITE);
  const html = await res.text();
  const m = html.match(/id="days"[^>]*>\s*([^<]+?)\s*</);
  if (!m) throw new Error('مفيش عنصر id="days" في الصفحة المنشورة');
  const raw = m[1].trim();
  const n = Number(toLatin(raw).replace(/[^\d]/g, ''));
  return { raw, n: Number.isFinite(n) ? n : null };
}

async function openIssue(title, body) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) { console.log('مفيش توكن/ريبو — الإنذار طبع في اللوج بس'); return; }
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body }),
  });
  if (res.ok) console.log('ISSUE ' + (await res.json()).html_url);
  else console.log('تعذر فتح Issue: HTTP ' + res.status + ' ' + (await res.text()).slice(0, 200));
}

const want = expectedDays();
let got;
try {
  got = await publishedDays();
} catch (e) {
  console.log('ALERT: مش قادر أقرا العدّاد المنشور — ' + e.message);
  if (process.argv.includes('--issue')) await openIssue('العدّاد المنشور مش مقروء', String(e && e.message));
  process.exit(2);
}
if (got.n === null) {
  console.log(`ALERT: الرقم المنشور مش رقم: «${got.raw}» · المتوقع ${want}`);
  if (process.argv.includes('--issue')) await openIssue('العدّاد المنشور مش رقم', `الرقم المنشور: «${got.raw}» · المتوقع من countdown-core.js: ${want}`);
  process.exit(2);
}
if (got.n !== want) {
  console.log(`ALERT: العدّاد المنشور ${got.n} والمتوقع ${want} (فرق ${got.n - want})`);
  if (process.argv.includes('--issue')) {
    await openIssue(
      `العدّاد المنشور غلط: ${got.n} والمفروض ${want}`,
      `الرقم المنشور على ${SITE}: **${got.n}** («${got.raw}»)\nالمتوقع من countdown-core.js: **${want}**\nالفرق: ${got.n - want}\n\nالخطوة: شغّل Pages — رندر ثم نشر (workflow_dispatch). لو القفزة مقصودة اكتب السبب في الـIssue.`
    );
  }
  process.exit(2);
}
console.log(`OK: العدّاد المنشور ${got.n} = المتوقع ${want} ✓`);
