#!/usr/bin/env node
/* يدمج سجل الـpost ids اللي جاي من ملف (source) في ملف تاني (target).
   البند اللي موجود في الاتنين بنفس الـpost_id بيتحدّث، والبند اللي بيختلف بيفوز فيه
   اللي جاي من الـsource — وبيتعلم كتحذير في واجهة Actions، لأن التعارض معناه إن
   تشغيلين سجّلوا نفس البند بقيمتين مختلفتين.

   السكربت مش بيفترض مين هو فرع الحالة: اللي بيتبعت كـsource هو اللي بيفوز.
   - خطوة السحب بتبعت فرع الحالة كـsource، فقيمة الفرع هي اللي تفوز.
   - خطوة التسجيل بتبعت نسخة التشغيل كـsource، فقيمة التشغيل هي اللي تفوز.
   الاستخدام: node scripts/merge-post-state.mjs <source.json> <target.json> */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error('usage: node scripts/merge-post-state.mjs <source.json> <target.json>');
  process.exit(2);
}
const read = (p) => {
  try { return JSON.parse(readFileSync(p, 'utf8')) || {}; } catch { return {}; }
};
const src = read(from);
const dst = existsSync(to) ? read(to) : {};
const items = { ...(dst.items || {}) };
let added = 0;
let updated = 0;
let conflicts = 0;
for (const [id, rec] of Object.entries(src.items || {})) {
  if (!rec || !rec.post_id) continue;
  const here = items[id];
  if (!here || !here.post_id) {
    items[id] = rec;
    added += 1;
  } else if (here.post_id === rec.post_id) {
    items[id] = { ...here, ...rec };
    updated += 1;
  } else {
    // تحذير في واجهة Actions مش سطر عادي: التعارض معناه إن اتنين نشروا نفس البند.
    console.log(`::warning title=State merge conflict::${id}: source says ${rec.post_id}, target says ${here.post_id} — keeping the source value. Two runs recorded the same slot; check which one is live.`);
    items[id] = { ...here, ...rec };
    conflicts += 1;
  }
}
writeFileSync(to, JSON.stringify({ ...dst, items }, null, 2) + '\n');
console.log(`state merge: ${added} added, ${updated} refreshed, ${conflicts} conflict(s) — ${Object.keys(items).length} total in ${to}`);
if (conflicts) {
  console.log(`::warning title=State merge conflicts::${conflicts} slot(s) had two different ids. The source value won; verify which post is live.`);
}
