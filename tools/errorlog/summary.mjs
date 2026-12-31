#!/usr/bin/env node
/* ملخص ERROR-LOG بيتولّد من البنود، مش مكتوب بإيد.
 *
 * العيب اللي بيمنعه (٣١ ديسمبر ٢٠٢٦): الملخص كان بيقول ٥٣ بند/١٧ مفتوح/٣٤ اتصلح
 * والملف بقى ٧٠ بند — أرقام بإيد هتكذب بعد أسبوع. الحل: السطر بيتولّد من البنود،
 * وpreflight بيتأكد إنه مطابق (--check).
 *
 *   node tools/errorlog/summary.mjs --write   يكتب السطر الصح
 *   node tools/errorlog/summary.mjs --check   يفشل لو السطر مش مطابق
 *   node tools/errorlog/summary.mjs --self-test
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOG = path.join(ROOT, 'docs/ERROR-LOG.md');
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/[0-9]/g, (d) => AR[Number(d)]);

export function countItems(text) {
  const blocks = text.split(/^## /m).slice(1);
  let open = 0, fixed = 0, original = 0;
  for (const b of blocks) {
    const m = b.match(/-\s*\*\*الحالة:\*\*\s*([^\n]*)/);
    const st = m ? m[1].trim() : '';
    if (st.startsWith('اتصلح من الأصل')) original += 1;
    else if (st.startsWith('اتصلح')) fixed += 1;
    else if (st.startsWith('مفتوح')) open += 1;
  }
  return { total: blocks.length, open, fixed, original };
}

export function summaryLine(c) {
  return `**ملخص سريع:** ${ar(c.total)} بند · مفتوح ${ar(c.open)} · اتصلح ${ar(c.fixed)} · اتصلح من الأصل ${ar(c.original)} · ` +
    'الأرقام دي بتتولّد من البنود نفسها (`node tools/errorlog/summary.mjs --write`)، و`--check` في preflight بيمسك أي فرق — أي رقم مكتوب بإيد مش بيتحقق منه حد.';
}

const LINE_RE = /^\*\*ملخص سريع:\*\*[^\n]*$/m;

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const text = fs.readFileSync(LOG, 'utf8');
  const counts = countItems(text);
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
    '## ٤ — ٢٠٢٦-١٢-٢٥ — رابع\n- **الحالة:** اتصلح من الأصل\n',
  ].join('');
  const c = countItems(sample);
  ok(c.total === 4 && c.open === 2 && c.fixed === 1 && c.original === 1, `العدّ غلط: ${JSON.stringify(c)}`);
  const line = summaryLine(c);
  ok(line.includes('٤ بند') && line.includes('مفتوح ٢') && line.includes('اتصلح ١'), 'السطر المتولّد غلط: ' + line);
  const wrong = '**ملخص سريع:** ٥٣ بند · مفتوح ١٧ · اتصلح ٣٤ · اتصلح من الأصل ٢ · التغطية بنسبة مئوية';
  ok(wrong !== line, 'السطر القديم الغلط اتقبل');
  if (fail) { console.error(`\n${fail} من ${n} حالة فشلت`); process.exit(1); }
  console.log(`ملخص ERROR-LOG: ${n} فحص عدّوا`);
}

if (process.argv[1] && process.argv[1].endsWith('summary.mjs')) main();
