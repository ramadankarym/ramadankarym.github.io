#!/usr/bin/env node
// IndexNow: يبلّغ بنج (والمحركات اللي بتشارك في البروتوكول) بالصفحات اللي اتغيّرت.
//
// ليه: بنج بيدعم IndexNow من غير حساب ولا تسجيل دخول. المفتاح ملف نصي في جذر
// الموقع اسمه هو المفتاح، ومحتواه هو المفتاح نفسه — المحرك بيقراه ليتأكد من الملكية.
//
// الاستخدام:
//   node scripts/indexnow.mjs --all                 كل روابط الـsitemap
//   node scripts/indexnow.mjs --files "a.html b/index.html"   الصفحات اللي اتغيّرت
//   node scripts/indexnow.mjs --today               اللي lastmod بتاعها النهاردة
//   --dry-run  يطبع الـpayload من غير ما يبعت

import fs from 'node:fs';
import path from 'node:path';
import { slotDate } from '../tools/lib/slot-date.mjs';

const ROOT = process.env.SITE_ROOT || process.cwd();
const HOST = 'ramadankarym.github.io';
const ORIGIN = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const KEY_FILE_RE = /^[a-zA-Z0-9-]{8,128}\.txt$/;
// نفس مجلدات preflight اللي مش بتتفهرس
const SKIP_DIRS = ['parked/', 'tools/', 'embed/', 'schedule-images/', 'schedule-videos/'];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? '') : '';
};
const DRY = flag('--dry-run');

function findKey() {
  for (const f of fs.readdirSync(ROOT)) {
    if (!KEY_FILE_RE.test(f)) continue;
    const body = fs.readFileSync(path.join(ROOT, f), 'utf8').trim();
    if (body === f.replace(/\.txt$/, '')) return { key: body, file: f };
  }
  throw new Error('مفيش ملف مفتاح IndexNow في جذر الموقع (ملف <key>.txt ومحتواه هو المفتاح)');
}

function sitemapUrls() {
  const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

function urlsForFiles(list) {
  const out = [];
  for (const raw of list.split(/\s+/).filter(Boolean)) {
    const rel = raw.replace(/^\.?\//, '');
    if (!rel.endsWith('.html')) continue;
    if (SKIP_DIRS.some((d) => rel.startsWith(d))) continue;
    if (rel === '404.html') continue;
    if (rel === 'index.html') out.push(`${ORIGIN}/`);
    else if (rel.endsWith('/index.html')) out.push(`${ORIGIN}/${rel.slice(0, -'index.html'.length)}`);
    else out.push(`${ORIGIN}/${rel}`);
  }
  return out;
}

function urlsChangedToday() {
  const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  // «آخر يوم نشر» مش تاريخ الرن: الـlastmod بيتكتب في ديبلوي الساعة ٩ م،
  // ورن ٥:٢٥ ص بيدوّر على لينكات اتغيّرت امبارح. لو أخد التاريخ من الساعة
  // بيفضل يبعت صفر لينكات (نفس عيب حارس يوتيوب، ١ يناير ٢٠٢٧).
  const today = slotDate(new Date(), 21, 0);
  const out = [];
  for (const block of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block[1].match(/<loc>([^<]+)<\/loc>/);
    const mod = block[1].match(/<lastmod>([^<]+)<\/lastmod>/);
    if (loc && mod && mod[1].trim() === today) out.push(loc[1].trim());
  }
  return { urls: out, today };
}

function clean(list) {
  const seen = new Set();
  for (const u of list) {
    if (!u.startsWith(`${ORIGIN}/`)) continue; // IndexNow بيرفض أي URL من هوست تاني
    seen.add(u);
  }
  return [...seen];
}

async function main() {
  const { key, file } = findKey();
  const keyLocation = `${ORIGIN}/${file}`;

  let urls;
  let why;
  if (flag('--all')) {
    urls = sitemapUrls();
    why = 'كل صفحات الـsitemap';
  } else if (flag('--files')) {
    urls = urlsForFiles(valueOf('--files'));
    why = 'الصفحات اللي اتغيّرت في الكوميت';
  } else {
    const t = urlsChangedToday();
    urls = t.urls;
    why = `الصفحات اللي lastmod بتاعها ${t.today}`;
  }

  urls = clean(urls);
  console.log(`IndexNow: ${why} → ${urls.length} رابط`);
  if (!urls.length) {
    console.log('مفيش حاجة تتبعت النهاردة — مفيش طلب.');
    return;
  }

  const payload = { host: HOST, key, keyLocation, urlList: urls.slice(0, 10000) };
  if (DRY) {
    console.log('DRY RUN — الطلب اللي كان هيتبعت:');
    console.log(JSON.stringify({ ...payload, urlList: urls.slice(0, 5).concat(urls.length > 5 ? ['…'] : []) }, null, 2));
    return;
  }

  // المحرك بيتحقق من ملف المفتاح بنفسه، وبعد أول نشرة بيفضل شوية في حالة
  // «التحقق لسه ما اكتملش» (403 SiteVerificationNotCompleted) ويرجع 200 بعدها.
  // فقبل أي إرسال نتأكد إن الملف نفسه متاح ومطابق، ونفرّق بين عيب عندنا وعيب عندهم.
  await checkKeyFile(keyLocation, key);

  const waits = [5000, 20000, 60000, 120000];
  let res;
  let body = '';
  for (let attempt = 0; ; attempt++) {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    body = await res.text().catch(() => '');
    console.log(`IndexNow: HTTP ${res.status}${body ? ` — ${body.slice(0, 200)}` : ''}${attempt ? ` (محاولة ${attempt + 1})` : ''}`);
    if (res.status === 200 || res.status === 202) return;
    const retryable = res.status === 429 || res.status >= 500 || (res.status === 403 && /SiteVerificationNotCompleted/i.test(body));
    if (!retryable || attempt >= waits.length) break;
    await new Promise((r) => setTimeout(r, waits[attempt]));
  }

  if (res.status === 403 && /SiteVerificationNotCompleted/i.test(body)) {
    // الملف متاح ومطابق (اتأكدنا فوق)، فالباقي عند المحرك مش عندنا. تشغيلة حمرا كل مرة
    // بسبب حالة عندهم بتضيّع الإشارة، فبنطلع تحذير واضح من غير فشل.
    console.log('WARN: IndexNow لسه بيثبت ملكية الموقع. ملف المفتاح متاح ومطابق — مفيش حاجة تتصلّح هنا، والمحرك بيكمّل التحقق لوحده.');
    return;
  }
  throw new Error(`IndexNow رفض الطلب (HTTP ${res.status}) رغم إن المفتاح متاح على ${keyLocation}`);
}

async function checkKeyFile(keyLocation, key) {
  const res = await fetch(keyLocation, { headers: { 'cache-control': 'no-cache' } });
  const body = await res.text().catch(() => '');
  if (res.status !== 200) throw new Error(`ملف المفتاح مش متاح على ${keyLocation} (HTTP ${res.status}) — الدفع أو النشر فيه مشكلة`);
  if (String(body).trim() !== key) throw new Error(`محتوى ${keyLocation} مش مطابق للمفتاح`);
  console.log(`IndexNow: ملف المفتاح متاح ومطابق (${keyLocation})`);
}

main().catch((e) => {
  console.error(`ERROR: ${e.message}`);
  process.exitCode = 1;
});
