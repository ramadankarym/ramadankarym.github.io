#!/usr/bin/env node
/* ملخص ERROR-LOG بيتولّد من البنود، مش مكتوب بإيد.
 *
 * العيب اللي بيمنعه (٣١ ديسمبر ٢٠٢٦): الملخص كان بيقول ٥٣ بند/١٧ مفتوح/٣٤ اتصلح
 * والملف بقى ٧٠ بند — أرقام بإيد هتكذب بعد أسبوع.
 *
 *   node tools/errorlog/summary.mjs --write   يكتب السطر الصح
 *   node tools/errorlog/summary.mjs --check   يفشل لو السطر مش مطابق
 *   node tools/errorlog/summary.mjs --self-test
 *
 * الحالة لازم تبدأ بواحدة من: «مفتوح» · «اتصلح» · «اتصلح من الأصل». أي بند
 * حالته بصيغة تانية (أو من غير حالة) = unknown، والفحص بيفشل — عشان بند
 * مش قادرين نعدّه ما يعدّيش بهدوء.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOG = path.join(ROOT, 'docs/ERROR-LOG.md');
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/[0-9]/g, (d) => AR[Number(d)]);

export function countItems(text) {
  const blocks = text.split(/^## /m).slice(1);
  let open = 0, fixed = 0, original = 0;
  const unknown = [];
  for (const b of blocks) {
    const num = (b.match(/^([٠-٩0-9]+)/) || [])[1] || '?';
    const m = b.match(/^[-*]\s*\*\*الحالة:\*\*\s*([^\n]*)/m);
    const st = m ? m[1].trim() : '';
    if (st.startsWith('اتصلح من الأصل')) original += 1;
    else if (st.startsWith('اتصلح')) fixed += 1;
    else if (st.startsWith('مفتوح')) open += 1;
    else unknown.push({ num, st: st || '(مفيش سطر حالة)' });
  }
  const total = blocks.length;
  return { total, open, fixed, original, unknown, sumOk: total === open + fixed + original };
}

export function summaryLine(c) {
  return `**ملخص سريع:** ${ar(c.total)} بند · مفتوح ${ar(c.open)} · اتصلح ${ar(c.fixed)} · اتصلح من الأصل ${ar(c.original)} · ` +
    'الأرقام دي بتتولّد من البنود نفسها (`node tools/errorlog/summary.mjs --write`)، و`--check` في preflight بيمسك أي فرق — أي رقم مكتوب بإيد مش بيتحقق منه حد.';
}

const LINE_RE = /^\*\*ملخص سريع:\*\*[^\n]*$/m;

function report(counts) {
  if (counts.unknown.length) {
    console.error(`✗ ${counts.unknown.length} بند حالته مش معروفة (لازم: مفتوح / اتصلح / اتصلح من الأصل):`);
    for (const u of counts.unknown.slice(0, 10)) console.error(`    بند ${u.num}: ${u.st}`);
    return false;
  }
  if (!counts.sumOk) {
    console.error(`✗ العدّ مش متساوي: ${counts.total} بند ≠ ${counts.open}+${counts.fixed}+${counts.original}`);
    return false;
  }
  return true;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const text = fs.readFileSync(LOG, 'utf8');
  const counts = countItems(text);
  if (!report(counts)) process.exit(1);
  const want = summaryLine(counts);
  const cur = (text.match(LINE_RE) || [''])[0];
  if (args.includes('--write')) {
    if (!LINE_RE.test(text)) { console.error('✗ مفيش سطر «ملخص سريع» في ERROR-LOG'); process.exit(1); }
    fs.writeFileSync(LOG, text.replace(LINE_RE, want));
    console.log('كتبت: ' + want);
    return;
  }
  if (cur !== want) {
    console.error('✗ ملخص ERROR-LOG مش مطابق للبنود');
    console.error('  الموجود: ' + (cur || '(مفيش)'));
    console.error('  الصح:    ' + want);
    console.error('  شغّل: node tools/errorlog/summary.mjs --write');
    process.exit(1);
  }
  console.log(`✓ ملخص ERROR-LOG مطابق: ${counts.total} بند · مفتوح ${counts.open} · اتصلح ${counts.fixed} · اتصلح من الأصل ${counts.original}`);
}

function selfTest() {
  let fail = 0, n = 0;
  const ok = (c, m) => { n += 1; if (!c) { fail += 1; console.error('FAIL: ' + m); } };

  const sample = [
    '## ١ — ٢٠٢٦-١٢-٢٢ — أول\n- **الحالة:** اتصلح — تم\n',
    '## ٢ — ٢٠٢٦-١٢-٢٣ — تاني\n- **الحالة:** مفتوح — لسه\n',
    '## ٣ — ٢٠٢٦-١٢-٢٤ — تالت\n- **الحالة:** مفتوح — لسه\n',
    '## ٤ — ٢٠٢٦-١٢-٢٥ — خامس\n- **الحالة:** اتصلح من الأصل\n',
  ].join('');
  const c = countItems(sample);
  ok(c.total === 4 && c.open === 2 && c.fixed === 1 && c.original === 1 && c.sumOk, `العدّ غلط: ${JSON.stringify(c)}`);

  /* حالة بصيغة تانية (نجمة بدل شرطة) لازم تتكشف */
  const weird = '## ١ — يوم\n* **الحالة:** اتصلح\n## ٢ — يوم\n- **الحالة:** حاجة غريبة\n';
  const w = countItems(weird);
  ok(w.unknown.length === 1 && !w.sumOk, 'بند بصيغة حالة مختلفة عدّى بهدوء: ' + JSON.stringify(w));

  /* fixture حقيقي: مجلد مؤقت، وكل حالة بتتقاس بمخرجها هي — مش بـexit code
     ممكن ييجي من سبب تاني. */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elsum-'));
  fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
  const logPath = path.join(tmp, 'docs/ERROR-LOG.md');
  const wrongLine = '**ملخص سريع:** ٥٣ بند · مفتوح ١٧ · اتصلح ٣٤ · اتصلح من الأصل ٢ · كلام قديم';
  const run = (flag) => {
    try {
      const stdout = execFileSync(process.execPath, [fileURLToPath(import.meta.url), flag],
        { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, SITE_ROOT: tmp } });
      return { status: 0, out: stdout };
    } catch (e) { return { status: e.status || 1, out: `${e.stdout || ''}${e.stderr || ''}` }; }
  };

  /* (أ) سطر ملخص غلط، والبنود سليمة → الرفض لازم يكون بسبب السطر بالظبط */
  fs.writeFileSync(logPath, '# السجل\n\n' + wrongLine + '\n\n' + sample);
  const badLine = run('--check');
  ok(badLine.status === 1 && /ملخص ERROR-LOG مش مطابق/.test(badLine.out) && !/حالته مش معروفة/.test(badLine.out),
     `رفض سطر غلط مش معزول: exit ${badLine.status} · ${badLine.out.slice(0, 120)}`);

  /* (ب) --write يصلّح السطر، وبعده --check يعدّي */
  const wrote = run('--write');
  ok(wrote.status === 0, `--write فشل (exit ${wrote.status})`);
  const good = run('--check');
  ok(good.status === 0 && /ملخص ERROR-LOG مطابق/.test(good.out), `--check بعد --write لسه بيفشل (exit ${good.status})`);

  /* (ج) السطر الصح مكتوب، وبعده بند بحالة مبهمة → الرفض لازم يكون بسبب الحالة بس */
  const afterWrite = fs.readFileSync(logPath, 'utf8');
  fs.writeFileSync(logPath, afterWrite + '\n## ٩ — يوم\n- **الحالة:** مبهم\n');
  const unknownCase = run('--check');
  ok(unknownCase.status === 1 && /حالته مش معروفة/.test(unknownCase.out) && !/ملخص ERROR-LOG مش مطابق/.test(unknownCase.out),
     `رفض الحالة المبهمة مش معزول: exit ${unknownCase.status} · ${unknownCase.out.slice(0, 120)}`);

  if (fail) { console.error(`\n${fail} من ${n} حالة فشلت`); process.exit(1); }
  console.log(`ملخص ERROR-LOG: ${n} فحص عدّوا`);
}

if (process.argv[1] && process.argv[1].endsWith('summary.mjs')) main();
