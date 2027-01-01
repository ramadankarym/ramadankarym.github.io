// فحص غلاف الريل: كل ريل/ريل انستجرام لسه ما اتنشرش لازم يكون له غلاف معتمد
// وموجود على القرص فعلًا.
//
// ليه في ملف لوحده: الفحص ده كان جوّه preflight.mjs وبينده `existsSync` من غير
// ما يكون متستورد، فوقع على main بـ`ReferenceError: existsSync is not defined`
// أول ما دخل ريل بغلاف في الطابور (١ يناير ٢٠٢٧) — والسطر ده عمره ما اتشغّل قبل
// كده لأن مفيش ريل بغلاف كان موجود. الكود هنا بيتنادى من preflight ومن
// الاختبارات، فالفرع ده بيتشغّل في الـCI قبل ما يوصل main.
import fs from 'node:fs';
import path from 'node:path';

const REEL_KINDS = new Set(['reel', 'ig_reel']);
const DONE = new Set(['published', 'cancelled', 'canceled', 'example']);

export function checkReelCovers(posts, { root, nowMin }) {
  const list = Array.isArray(posts) ? posts : [];
  const details = [];

  const needCover = list
    .filter((e) => e && REEL_KINDS.has(String(e.kind)))
    .filter((e) => !DONE.has(String(e.status || 'pending')))
    // السطور القديمة اللي عدّت خلاص مش بنطالبها بغلاف — القاعدة للسطور الجاية
    .filter((e) => String(e.when || '') >= nowMin)
    .filter((e) => !e.cover);
  if (needCover.length) {
    details.push(`ريل من غير cover (الغلاف المعتمد): ${needCover.slice(0, 10).map((e) => e.id).join(', ')}`);
  }

  for (const e of list.filter((x) => x && REEL_KINDS.has(String(x.kind)) && x.cover).slice(0, 30)) {
    const rel = String(e.cover).replace(/^https?:\/\/[^/]+\//, '');
    if (!fs.existsSync(path.join(root, rel))) details.push(`${e.id}: ملف الغلاف مش موجود — ${e.cover}`);
  }

  return details;
}
