#!/usr/bin/env node
/* العريضة اليومية للاعتمادات (طلب حمادة، ٢ يناير ٢٠٢٧ ٤:١٦ م):
   «إنت محتاج يتكتب لك عريضة يوميه بالتفاصيل إللي إحنا بنعتمدها».

   المشكلة اللي بتحلها: الاتفاق بيتقال في الشات وبعدها بيضيع، وبعد أسبوع
   حد يقول «إنت نسيت». الحل: كل اعتماد بيتكتب في approvals/items.json بالنص
   بالحرف ومعاه وقته ومين اعتمده ووين اتنفذ، والبوابة بتقراه.

   البوابة بتفشل لو:
   - بند من غير وقت/نص/مين/فين.
   - يوم فيه اعتماد ومفيش له ملف approvals/YYYY-MM-DD.md.
   - قاعدة في rules/rules.json عليها approved_on = يوم، ومفيش بند في عريضة
     اليوم ده بيغطيها (covers: "rule:<المصدر>").
   - كود فحص في tools/gate.py اتضاف في يوم (INTRODUCED)، ومفيش بند في عريضة
     اليوم ده بيغطيه (covers: "gate:<الكود>").

   الاستخدام:
     node tools/approvals/ledger.mjs --write      يعيد بناء ملفات الأيام
     node tools/approvals/ledger.mjs --check      البوابة
     node tools/approvals/ledger.mjs --self-test
   أكواد الخروج: 0 سليم · 1 ناقص · 2 استخدام غلط
*/
import {readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync} from 'node:fs';
import os from 'node:os';
import {cairoDate} from '../lib/slot-date.mjs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const ITEMS = 'approvals/items.json';
const RULES = 'rules/rules.json';
const GATE = 'tools/gate.py';
const AR = '٠١٢٣٤٥٦٧٨٩';
// القاعدة سارية من اليوم ده. اللي قبله دين تاريخي مش مخالفة — زي الخط الفاصل في ERROR-LOG.
const LEDGER_FROM = '2027-01-02';
const ar = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);

export function loadItems(root = ROOT) {
  const p = path.join(root, ITEMS);
  if (!existsSync(p)) return {items: []};
  return JSON.parse(readFileSync(p, 'utf8'));
}

export function rulesApprovedOn(root = ROOT, date) {
  const p = path.join(root, RULES);
  if (!existsSync(p)) return [];
  const d = JSON.parse(readFileSync(p, 'utf8'));
  const out = [];
  for (const g of d.groups || []) {
    for (const r of g.rules || []) if (r.approved_on === date) out.push(String(r.source || ''));
  }
  return out;
}

export function gatesIntroducedOn(root = ROOT, date) {
  const p = path.join(root, GATE);
  if (!existsSync(p)) return [];
  const s = readFileSync(p, 'utf8');
  const i = s.indexOf('INTRODUCED = {');
  if (i < 0) return [];
  const j = s.indexOf('}', i);
  const blk = s.slice(i, j);
  const out = [];
  for (const m of blk.matchAll(/"([a-z_]+)":\s*"(\d{4}-\d{2}-\d{2})"/g)) {
    if (m[2] === date) out.push(m[1]);
  }
  return out;
}

const isArDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

export function problems(root = ROOT) {
  const {items} = loadItems(root);
  const errs = [];
  const byDate = new Map();
  for (const it of items) {
    if (!it.id || !isArDate(it.date)) { errs.push(`بند من غير id أو تاريخ صحيح: ${JSON.stringify(it).slice(0, 80)}`); continue; }
    if (!String(it.text || '').trim() || String(it.text).trim().length < 10) errs.push(`بند ${it.id} من غير نص معتمد`);
    if (!String(it.by || '').trim()) errs.push(`بند ${it.id} من غير «مين اعتمده»`);
    if (!String(it.where || '').trim()) errs.push(`بند ${it.id} من غير «فين اتنفذ»`);
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  }
  // ١) كل يوم فيه بند لازم يكون له ملف عريضة، والملف فيه البند
  for (const [date, list] of byDate) {
    const f = path.join(root, 'approvals', `${date}.md`);
    if (!existsSync(f)) { errs.push(`مفيش عريضة لـ${date} (فيه ${list.length} اعتماد)`); continue; }
    const md = readFileSync(f, 'utf8');
    for (const it of list) if (!md.includes(it.id)) errs.push(`العريضة ${date} مش فيها البند ${it.id}`);
  }
  // ٢) القواعد اللي اتعتمدت في يوم: لازم بند في عريضته بيغطيها
  const dates = new Set([...byDate.keys()]);
  for (const f of existsSync(path.join(root, 'rules')) ? [] : []) void f;
  const ruleDates = new Set();
  if (existsSync(path.join(root, RULES))) {
    const d = JSON.parse(readFileSync(path.join(root, RULES), 'utf8'));
    for (const g of d.groups || []) for (const r of g.rules || []) if (isArDate(r.approved_on)) ruleDates.add(r.approved_on);
  }
  for (const date of ruleDates) {
    if (date < LEDGER_FROM) continue;
    const covers = new Set((byDate.get(date) || []).flatMap((it) => it.covers || []));
    for (const src of rulesApprovedOn(root, date)) {
      if (!covers.has(`rule:${src}`)) errs.push(`قاعدة معتمدة يوم ${date} مش مسجّلة في عريضته: «${src}»`);
    }
  }
  // ٣) أكواد الفحص اللي دخلت في يوم: لازم بند بيغطيها
  // clock-date-ok: ده يوم العريضة (تاريخ تقويمي) مش تاريخ سلوت — مفيش سلوت هنا
  const today = cairoDate();
  const gateDates = new Set();
  if (existsSync(path.join(root, GATE))) {
    const s = readFileSync(path.join(root, GATE), 'utf8');
    const i = s.indexOf('INTRODUCED = {'); const j = s.indexOf('}', i);
    for (const m of s.slice(i, j).matchAll(/"([a-z_]+)":\s*"(\d{4}-\d{2}-\d{2})"/g)) gateDates.add(m[2]);
  }
  for (const date of gateDates) {
    if (date < LEDGER_FROM) continue;
    const covers = new Set((byDate.get(date) || []).flatMap((it) => it.covers || []));
    for (const code of gatesIntroducedOn(root, date)) {
      if (!covers.has(`gate:${code}`)) errs.push(`فحص دخل يوم ${date} مش مسجّل في عريضته: ${code}`);
    }
  }
  // ٤) النهاردة: لو فيه اعتماد النهاردة، لازم عريضة النهاردة
  if ((dates.has(today) || ruleDates.has(today) || gateDates.has(today))
      && !existsSync(path.join(root, 'approvals', `${today}.md`))) {
    errs.push(`عريضة النهاردة (${today}) مش موجودة — فيه اعتمادات النهاردة`);
  }
  return errs;
}

export function render(root = ROOT, date) {
  const {items} = loadItems(root);
  const list = items.filter((it) => it.date === date).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const rules = rulesApprovedOn(root, date);
  const gates = gatesIntroducedOn(root, date);
  const L = [];
  L.push(`# عريضة اعتمادات — ${date}`);
  L.push('');
  L.push('> بتتولد من `approvals/items.json` بأمر `node tools/approvals/ledger.mjs --write`. مفيش بند هنا مكتوب بإيد في الملف ده.');
  L.push('> كل بند: الوقت · اللي اتعتمد **بالنص** · مين اعتمده · فين اتنفذ.');
  L.push('');
  if (!list.length) L.push('مفيش اعتمادات مسجّلة اليوم ده.');
  for (const it of list) {
    L.push(`## ${it.id}${it.time ? ` — ${it.time}` : ''}`);
    L.push('');
    L.push(`- **اللي اتعتمد:** ${it.text}`);
    L.push(`- **مين:** ${it.by}`);
    L.push(`- **فين اتنفذ:** ${it.where}`);
    if (it.covers?.length) L.push(`- **بيغطي:** ${it.covers.join(' · ')}`);
    if (it.note) L.push(`- **ملاحظة:** ${it.note}`);
    L.push('');
  }
  if (rules.length || gates.length) {
    L.push('## اللي البوابة بتشوفه لليوم ده');
    L.push('');
    if (rules.length) L.push(`- قواعد عليها \`approved_on: ${date}\`: ${rules.map((r) => `«${r}»`).join(' · ')}`);
    if (gates.length) L.push(`- أكواد فحص دخلت النهاردة (${ar(gates.length)}): ${gates.join(' · ')}`);
    L.push('');
  }
  return L.join('\n');
}

function writeAll() {
  const {items} = loadItems();
  const dates = [...new Set(items.map((i) => i.date))].sort();
  mkdirSync(path.join(ROOT, 'approvals'), {recursive: true});
  for (const d of dates) {
    writeFileSync(path.join(ROOT, 'approvals', `${d}.md`), render(ROOT, d), 'utf8');
    console.log(`✓ approvals/${d}.md (${items.filter((i) => i.date === d).length} بند)`);
  }
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (label, cond) => { console.log(`${cond ? '✓' : '✗'} ${label}`); cond ? ok++ : bad++; };
  const root = mkdtempSync(path.join(os.tmpdir(), 'ledger-'));
  mkdirSync(path.join(root, 'approvals'));
  mkdirSync(path.join(root, 'rules'));
  mkdirSync(path.join(root, 'tools'));
  writeFileSync(path.join(root, 'rules', 'rules.json'),
    JSON.stringify({groups: [{rules: [{source: 'قاعدة النهاردة', approved_on: '2027-01-02'}]}]}));
  writeFileSync(path.join(root, 'tools', 'gate.py'), 'INTRODUCED = {\n    "cannon": "2027-01-02",\n}\n');
  const items = {items: [
    {id: '2027-01-02-01', date: '2027-01-02', time: '٣:٤٢ م', text: 'نص معتمد كفاية', by: 'حمادة',
     where: 'tools/gate.py', covers: []},
  ]};
  const save = () => writeFileSync(path.join(root, 'approvals', 'items.json'), JSON.stringify(items));
  save();
  const p1 = problems(root);
  t('قاعدة معتمدة من غير بند بيغطيها = مخالفة', p1.some((e) => e.includes('مش مسجّلة')));
  t('فحص دخل النهاردة من غير بند = مخالفة', p1.some((e) => e.includes('cannon')));
  t('يوم فيه اعتماد من غير ملف عريضة = مخالفة', p1.some((e) => e.includes('مفيش عريضة')));
  items.items[0].covers = ['rule:قاعدة النهاردة', 'gate:cannon'];
  save();
  writeFileSync(path.join(root, 'approvals', '2027-01-02.md'), render(root, '2027-01-02'));
  const p2 = problems(root);
  t('لما البند يغطي القاعدة والفحص = سليم', p2.length === 0);
  t('العريضة فيها نص الاعتماد بالحرف', readFileSync(path.join(root, 'approvals', '2027-01-02.md'), 'utf8').includes('نص معتمد كفاية'));
  items.items[0].by = '';
  save();
  t('بند من غير «مين اعتمده» = مخالفة', problems(root).some((e) => e.includes('مين اعتمده')));
  items.items[0].by = 'حمادة';
  items.items[0].text = 'قصير';
  save();
  t('بند بنص قصير = مخالفة', problems(root).some((e) => e.includes('من غير نص معتمد')));
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) selfTest();
else if (args.includes('--write')) { writeAll(); process.exit(0); }
else {
  const errs = problems(ROOT);
  for (const e of errs) console.error(`✗ ${e}`);
  if (errs.length) { console.error(`العريضة: ${ar(errs.length)} ناقص`); process.exit(1); }
  const {items} = loadItems(ROOT);
  const legacy = [...new Set(items.map((i) => i.date))].filter((d) => d < LEDGER_FROM).length;
  console.log(`✓ العريضة اليومية كاملة — كل اعتماد مكتوب في يومه (${ar(items.length)} بند · دين قبل ${LEDGER_FROM}: ${ar(legacy)} يوم)`);
}
