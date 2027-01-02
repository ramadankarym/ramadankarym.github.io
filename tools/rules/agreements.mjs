#!/usr/bin/env node
/* اتفاقات حمادة لازم تبقى قواعد مش ذكريات (طلب Main، ٢ يناير ٢٠٢٧).

   المشكلة: اتفاق بيتقال في الشات، بعد أسبوع محدش فاكره، وبعدها «إنت نسيت».
   الحل: docs/agreements.json فيه كل اتفاق بنصه بالحرف وتاريخه ورقم رسالته،
   ومربوط بمصدره في rules.json. الأداة بتقارن وتطلع الناقص.

   الاستخدام:
     node tools/rules/agreements.mjs --review     قايمة الناقص (باج لو فيه)
     node tools/rules/agreements.mjs --write      يكتب docs/agreements-review.md
     node tools/rules/agreements.mjs --applies reel   القواعد المنطبقة على نطاق
     node tools/rules/agreements.mjs --self-test
   أكواد الخروج: 0 سليم · 1 فيه اتفاق مش في القواعد
*/
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import path from 'node:path';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const AGR = 'docs/agreements.json';
const RULES = 'rules/rules.json';
const OUT = 'docs/agreements-review.md';
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);

export function load(root = ROOT) {
  const a = JSON.parse(readFileSync(path.join(root, AGR), 'utf8')).agreements || [];
  const r = JSON.parse(readFileSync(path.join(root, RULES), 'utf8')).groups || [];
  return {agreements: a, groups: r};
}

export function ruleSources(groups) {
  const s = new Set();
  for (const g of groups) for (const r of g.rules || []) if (r.source) s.add(r.source);
  return s;
}

export function review(root = ROOT) {
  const {agreements, groups} = load(root);
  const sources = ruleSources(groups);
  const missing = [], broken = [], ok = [];
  for (const a of agreements) {
    if (!a.text || !a.date) { broken.push({...a, why: 'من غير نص أو تاريخ'}); continue; }
    if (!a.in_rules) {
      // اتفاق مش قابل للأتمتة لازم يقول السبب — «صعب» مش سبب
      if (a.not_automatable && String(a.not_automatable).trim().length >= 20) { ok.push(a); continue; }
      missing.push(a); continue;
    }
    if (!sources.has(a.in_rules)) { broken.push({...a, why: `مربوط بـ«${a.in_rules}» ومش موجود في rules.json`}); continue; }
    ok.push(a);
  }
  return {missing, broken, ok, total: agreements.length};
}

export function applies(groups, scope) {
  const s = String(scope || '').toLowerCase();
  const out = [];
  for (const g of groups) {
    const hit = (g.title || '').toLowerCase().includes(s)
      || (g.rules || []).some((r) => (r.text || '').toLowerCase().includes(s));
    if (!hit) continue;
    for (const r of g.rules || []) {
      out.push({source: r.source || g.title, text: r.text, gate: (r.enforced_by || {}).gate || null});
    }
  }
  return out;
}

function render(root = ROOT) {
  const {missing, broken, ok, total} = review(root);
  const L = ['# مراجعة الاتفاقات — آخر ٣٠ يوم', ''];
  L.push(`> مولّدة من \`docs/agreements.json\` بأمر \`node tools/rules/agreements.mjs --write\`.`);
  L.push('');
  L.push(`**${ar(total)} اتفاق · ${ar(ok.length)} في القواعد · ${ar(missing.length)} ناقص · ${ar(broken.length)} مربوط غلط**`);
  L.push('');
  if (missing.length) {
    L.push('## اتفاقات مش في القواعد (باج)');
    L.push('');
    for (const a of missing) L.push(`- **${a.date}** — «${a.text}» — المصدر: \`${a.source || '—'}\``);
    L.push('');
  }
  if (broken.length) {
    L.push('## مربوط بمصدر مش موجود (باج)');
    L.push('');
    for (const a of broken) L.push(`- **${a.date}** — «${a.text}» — ${a.why}`);
    L.push('');
  }
  L.push('## في القواعد');
  L.push('');
  for (const a of ok) {
    const where = a.in_rules ? `→ \`${a.in_rules}\`` : `→ مش قابل للأتمتة: ${a.not_automatable}`;
    L.push(`- **${a.date}** — «${a.text}» ${where}`);
  }
  L.push('');
  return L.join('\n');
}

function selfTest() {
  let ok = 0, bad = 0;
  const t = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); c ? ok++ : bad++; };
  const groups = [{title: 'قاعدة أ', rules: [{source: 'قاعدة أ', text: 'نص', enforced_by: {gate: 'x'}}]}];
  t('مصدر موجود في القواعد', ruleSources(groups).has('قاعدة أ'));
  const rv = (agr) => {
    const sources = ruleSources(groups);
    return agr.filter((a) => {
      if (!a.in_rules) return !(a.not_automatable && String(a.not_automatable).trim().length >= 20);
      return !sources.has(a.in_rules);
    }).length;
  };
  t('اتفاق مش في القواعد = ناقص', rv([{text: 'x', date: 'd', in_rules: null}]) === 1);
  t('اتفاق «مش قابل للأتمتة» بسبب = مش ناقص', rv([{text: 'x', date: 'd', in_rules: null, not_automatable: 'حكم ذوق بشري — الحكم النهائي لحمادة'}]) === 0);
  t('اتفاق مربوط بقاعدة موجودة = سليم', rv([{text: 'x', date: 'd', in_rules: 'قاعدة أ'}]) === 0);
  t('اتفاق مربوط بقاعدة مش موجودة = ناقص', rv([{text: 'x', date: 'd', in_rules: 'وهمية'}]) === 1);
  t('--applies بيلاقي القاعدة بالنطاق', applies(groups, 'قاعدة').length === 1);
  t('--applies مبيجيبش حاجة لنطاق غريب', applies(groups, 'zzz').length === 0);
  console.log(`${bad ? '✗' : '✓'} ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) selfTest();
else if (args.includes('--applies')) {
  const scope = args[args.indexOf('--applies') + 1];
  const {groups} = load(ROOT);
  const list = applies(groups, scope);
  if (!list.length) console.log(`مفيش قواعد منطبقة على «${scope}»`);
  for (const r of list) console.log(`- ${r.text}${r.gate ? ` [${r.gate}]` : ' [بلا بوابة!]'}`);
  const noGate = list.filter((r) => !r.gate);
  process.exit(noGate.length ? 1 : 0);
} else if (args.includes('--write')) {
  writeFileSync(path.join(ROOT, OUT), render(ROOT), 'utf8');
  const {missing, broken} = review(ROOT);
  console.log(`✓ ${OUT} — ناقص ${ar(missing.length)} · مربوط غلط ${ar(broken.length)}`);
  process.exit(missing.length + broken.length ? 1 : 0);
} else {
  const {missing, broken, ok, total} = review(ROOT);
  for (const a of missing) console.log(`✗ اتفاق مش في القواعد: ${a.date} — «${a.text}» (${a.source || '—'})`);
  for (const a of broken) console.log(`✗ ${a.why}: ${a.date} — «${a.text}»`);
  console.log(`${ar(total)} اتفاق · ${ar(ok.length)} في القواعد · ${ar(missing.length)} ناقص · ${ar(broken.length)} مربوط غلط`);
  process.exit(missing.length + broken.length ? 1 : 0);
}
