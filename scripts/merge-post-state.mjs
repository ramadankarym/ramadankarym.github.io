#!/usr/bin/env node
/* يدمج سجل الـpost ids اللي جاي من فرع الحالة (state/post-ids) في ملف الشغل.
   البند اللي موجود في الاتنين بنفس الـpost_id بيتحدّث، والبند اللي بيختلف بيفوز فيه
   اللي جاي من فرع الحالة، لأنه اللي كتبه هو التشغيل اللي أنشأ البوست فعلاً.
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
    console.log(`state merge: ${id} was ${here.post_id} here and ${rec.post_id} on the state branch — taking the state branch`);
    items[id] = { ...here, ...rec };
    conflicts += 1;
  }
}
writeFileSync(to, JSON.stringify({ ...dst, items }, null, 2) + '\n');
console.log(`state merge: ${added} added, ${updated} refreshed, ${conflicts} conflict(s) — ${Object.keys(items).length} total in ${to}`);
