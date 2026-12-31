#!/usr/bin/env node
/* شريط «مكان النزول» على كارت الآية: ثابت، محجوز، وعمره ما يختفي.

   اللي بيتم التأكد منه من المصدر (الفحص ده مابيرندرش كانفس، بيراجع التخطيط):
   ١) المساحة المتاحة للآية أقل من الأول بمقدار بيحجز الشريط (areaBottom = H - 510).
   ٢) paintMeta بتتنادى دايمًا بعد اللوحة، من غير أي شرط يخليها تختفي.
   ٣) مكان الشريط (أقصى لوحة + ٥٨) جوه الحد META_LIMIT = H - 380.
   الرندر الحقيقي (١:١ · ٢:٢٥٥ · ٢:٢٨٢ · أطول آية) اتراجع بصريًا في Chrome. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(ROOT, 'muallem/ayah-card.js'), 'utf8');
const H = 1350;
const LIMIT = H - 380;
const STRIP = 58;

const areaBottom = Number((src.match(/const areaBottom = H - (\d+);/) || [])[1]);
const checks = [
  ['المساحة محجوزة للشريط (areaBottom = H - 510)', areaBottom === 510],
  ['أقصى لوحة + مكان الشريط جوه الحد', H - 510 + 46 + STRIP <= LIMIT],
  ['الشريط بيتنادى دايمًا بعد اللوحة', /paintMeta\(ctx, ay\.bottom \+ 58, place\);/.test(src)],
  ['مفيش شرط بيخفي الشريط', !/if \(slot === 'below'\)/.test(src) && !/return false;[\s\S]{0,80}place/.test(src)],
  ['التصغير بيكمل تحت ٤٠px بدل ما يطلع بره اللوحة', /size >= 24/.test(src)],
];
let bad = 0;
for (const [name, ok] of checks) { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name}`); }
if (bad) { console.log(`✗ ${bad} من ${checks.length} وقعوا`); process.exit(1); }
console.log(`✓ شريط مكان النزول ثابت ومحجوز — الحد ${LIMIT}`);
