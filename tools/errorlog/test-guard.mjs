#!/usr/bin/env node
/* قاعدة حمادة (٢ يناير ٢٠٢٧): «وخلينا كل يوم نلاقي أخطاء اتحلت وبترجع تاني»
   — يعني كل خطأ بيتصلح بيتحول لاختبار دائم.

   الفحص ده بيمشي على docs/ERROR-LOG.md ويتأكد من حقل «الاختبار» في كل بند:
   • الحقل موجود في كل بند، قديم وجديد.
   • بند «اتصلح» تاريخه ٢٠٢٧-٠١-٠٣ أو بعده لازم يسمّي اختبار **موجود فعلًا**
     بالشكل `<ملف>::<اسم الحالة>`. الاسم مش موجود = FAIL.
   • البديل الوحيد: `مش قابل للأتمتة: <سبب محدد>` — سبب قصير أو «صعب» = FAIL.
   • البنود الأقدم من ٢٠٢٧-٠١-٠٣ مسموح فيها `مفيش — قبل القاعدة`، وبتتحسب
     كدين في تقرير الجمعة لحد ما تتقفل.

   الاستخدام: node tools/errorlog/test-guard.mjs [--json] [--self-test]
   أكواد الخروج: 0 سليم · 1 فيه مخالفة
*/
import {readFileSync, existsSync} from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CUTOFF = '2027-01-03';
const MIN_REASON = 20;
const AR = '٠١٢٣٤٥٦٧٨٩';
const arToAscii = (s) => String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));

export function parseEntries(md) {
  const out = [];
  const parts = md.split(/^## /m).slice(1);
  for (const p of parts) {
    const head = p.split('\n')[0];
    const m = /^([٠-٩0-9]+)\s*—\s*([٠-٩0-9]{4}-[٠-٩0-9]{2}-[٠-٩0-9]{2})\s*—\s*(.*)$/.exec(head);
    if (!m) continue;
    const test = /^[ \t]*-[ \t]*\*\*الاختبار:\*\*[ \t]*(.*)$/m.exec(p);
    const status = /^[ \t]*-[ \t]*\*\*الحالة:\*\*[ \t]*(.*)$/m.exec(p);
    out.push({
      num: arToAscii(m[1]),
      date: arToAscii(m[2]),
      title: m[3].trim(),
      test: test ? test[1].trim() : null,
      status: status ? status[1].trim() : '',
    });
  }
  return out;
}

function testExists(ref) {
  const m = /^`?([\w./-]+\.(?:py|mjs|js|sh))`?\s*::\s*(.+)$/.exec(ref);
  if (!m) return false;
  const file = path.join(ROOT, m[1]);
  if (!existsSync(file)) return false;
  const needle = m[2].trim().replace(/^`|`$/g, '');
  if (!needle) return false;
  return readFileSync(file, 'utf8').includes(needle);
}

export function problems(entries) {
  const errs = [];
  const debt = [];
  for (const e of entries) {
    if (e.test === null) {
      errs.push(`بند ${e.num} («${e.title}») من غير حقل «الاختبار» — كل خطأ بيتحول لاختبار`);
      continue;
    }
    const t = e.test.trim();
    if (!t) {
      errs.push(`بند ${e.num} («${e.title}») حقل «الاختبار» فاضي`);
      continue;
    }
    const isDebt = /^مفيش/.test(t);
    const notAutomatable = /^مش قابل للأتمتة\s*:\s*(.+)$/.exec(t);
    if (notAutomatable) {
      if (notAutomatable[1].trim().length < MIN_REASON) {
        errs.push(`بند ${e.num}: سبب «مش قابل للأتمتة» قصير — لازم سبب محدد مش كلمة`);
      }
      continue;
    }
    if (isDebt) {
      if (e.date >= CUTOFF) {
        errs.push(`بند ${e.num} («${e.title}») اتفتح بعد ${CUTOFF} ومفيش له اختبار — ` +
          'سمّي اختبار موجود أو اكتب «مش قابل للأتمتة: <سبب>»');
      } else {
        debt.push({num: e.num, title: e.title, date: e.date});
      }
      continue;
    }
    if (!testExists(t)) {
      errs.push(`بند ${e.num} («${e.title}»): الاختبار «${t}» مش موجود في الريبو — ` +
        'الصيغة <ملف>::<اسم الحالة>');
    }
  }
  return {errs, debt};
}

function selfTest() {
  const good = `## ١ — ٢٠٢٧-٠١-٠٣ — عيب
- **الحالة:** اتصلح
- **الاختبار:** \`tools/gate-tests.py\`::باقة فيها صورة واللوجو المرجعي ناقص = FAIL (مش تحذير)
`;
  const missing = `## ٢ — ٢٠٢٧-٠١-٠٣ — عيب
- **الحالة:** اتصلح
`;
  const fake = `## ٣ — ٢٠٢٧-٠١-٠٣ — عيب
- **الحالة:** اتصلح
- **الاختبار:** \`tools/gate-tests.py\`::اختبار مش موجود خالص ١٢٣
`;
  const old = `## ٤ — ٢٠٢٦-١٢-٢٢ — قديم
- **الحالة:** اتصلح
- **الاختبار:** مفيش — قبل القاعدة
`;
  const shortReason = `## ٥ — ٢٠٢٧-٠١-٠٣ — عيب
- **الحالة:** اتصلح
- **الاختبار:** مش قابل للأتمتة: صعب
`;
  let ok = 0, fail = 0;
  const check = (label, md, wantErr, wantDebt = 0) => {
    const r = problems(parseEntries(md));
    const pass = (r.errs.length > 0) === wantErr && r.debt.length === wantDebt;
    console.log(`${pass ? '✓' : '✗'} ${label}`);
    pass ? ok++ : fail++;
  };
  check('بند جديد باختبار موجود = سليم', good, false);
  check('بند جديد من غير حقل = مخالفة', missing, true);
  check('بند جديد بيسمّي اختبار مش موجود = مخالفة', fake, true);
  check('بند قديم «مفيش» = دين مش مخالفة', old, false, 1);
  check('سبب قصير في «مش قابل للأتمتة» = مخالفة', shortReason, true);
  console.log(`${fail ? '✗' : '✓'} ${ok}/${ok + fail}`);
  return fail ? 1 : 0;
}

if (process.argv.includes('--self-test')) process.exit(selfTest());

const md = readFileSync(path.join(ROOT, 'docs/ERROR-LOG.md'), 'utf8');
const {errs, debt} = problems(parseEntries(md));
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ok: errs.length === 0, problems: errs, debt}, null, 1));
} else {
  for (const e of errs) console.log('✗ ' + e);
  if (errs.length) console.log(`${errs.length} مخالفة — كل خطأ بيتصلح لازم يبقى وراه اختبار`);
  else console.log(`✓ كل بنود ERROR-LOG ليها اختبار (دين قديم: ${debt.length})`);
}
process.exit(errs.length ? 1 : 0);
