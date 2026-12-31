#!/usr/bin/env node
// فحص القياس: Clarity على الصفحات العربية بس، وGoatCounter على كل صفحة.
//
// العيب اللي الفحص ده بيمنعه (٣١ ديسمبر ٢٠٢٦): clarity.js كان متحمّل على كل
// الصفحات، وشريط الموافقة نصه عربي، فطلع فوق محتوى فرنسي في /fr/ («نستخدم
// Clarity عشان نعرف نوصّل لك…» + «موافق / لا شكرًا»). حمادة شافه.
// القاعدة: Clarity (وشريطه) للعربي بس؛ GoatCounter لكل الصفحات لأنه ما بيعملش شريط.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

// صفحة = ملف فيه <html lang="…">؛ الأجزاء (fragments) مستثناة.
function inspect(html) {
  const m = html.match(/<html[^>]*\blang="([^"]*)"/i);
  if (!m) return null;
  return {
    lang: m[1].toLowerCase(),
    clarity: /clarity\.js/i.test(html),
    counter: /goatcounter|gc\.js/i.test(html),
  };
}

let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) { failures += 1; console.error('FAIL: ' + msg); }
}

// صفحات العداد المدمجة (iframe على مواقع تانية): مفيش أي تحليلات فيها.
const EMBED = /(^|\/)embed\/counter\/index\.html$/;

const pages = walk(ROOT).map((p) => ({ p, info: inspect(readFileSync(p, 'utf8')) }))
  .filter((x) => x.info);
const embeds = pages.filter((x) => EMBED.test(x.p.replace(/\\/g, '/')));
const normal = pages.filter((x) => !EMBED.test(x.p.replace(/\\/g, '/')));

const badClarity = normal.filter((x) => x.info.clarity && !x.info.lang.startsWith('ar'));
const noCounter = normal.filter((x) => !x.info.counter);
const dirtyEmbeds = embeds.filter((x) => x.info.clarity || x.info.counter);

ok(dirtyEmbeds.length === 0,
   `صفحة عداد مدمجة فيها تحليلات: ${dirtyEmbeds.map((x) => x.p.replace(ROOT + '/', '')).join(', ')}`);

ok(badClarity.length === 0,
   `Clarity متحمّل على ${badClarity.length} صفحة مش عربية: ${badClarity.slice(0, 5).map((x) => x.p.replace(ROOT + '/', '')).join(', ')}`);
ok(noCounter.length === 0,
   `${noCounter.length} صفحة من غير عدّاد: ${noCounter.slice(0, 5).map((x) => x.p.replace(ROOT + '/', '')).join(', ')}`);

// حزام أمان: clarity.js نفسه لازم يخرج بدري على أي صفحة مش عربية.
const claritySrc = readFileSync(resolve(ROOT, 'clarity.js'), 'utf8');
ok(/lang\.indexOf\('ar'\)\s*!==\s*0\)\s*return/.test(claritySrc),
   'clarity.js مبقى فيه بوابة اللغة — أي صفحة مش عربية هتاخد شريط عربي تاني');

// الاختبار السالب: نفس الحكم لازم يمسك العيب القديم.
const legacyFr = inspect('<html lang="fr"><script src="/clarity.js?v=1" defer></script></html>');
ok(legacyFr && legacyFr.clarity && !legacyFr.lang.startsWith('ar'),
   'الاختبار السالب مش بيمسك شريط عربي على صفحة فرنسية');
const missingCounter = inspect('<html lang="fr"><body>لا عدّاد</body></html>');
ok(missingCounter && !missingCounter.counter,
   'الاختبار السالب مش بيمسك صفحة من غير عدّاد');
const arabicOk = inspect('<html lang="ar"><script src="/clarity.js?v=1"></script><script src="/gc.js?v=1"></script></html>');
ok(arabicOk && arabicOk.clarity && arabicOk.counter,
   'الاختبار السالب ضعيف: صفحة عربية سليمة مااتقبلتش');

if (failures) {
  console.error(`\n${failures} من ${checks} حالة فشلت`);
  process.exit(1);
}
const arCount = pages.filter((x) => x.info.lang.startsWith('ar')).length;
console.log(`القياس: ${checks} فحص عدّوا — ${pages.length} صفحة (${arCount} عربي، ${pages.length - arCount} غير عربي)`);
