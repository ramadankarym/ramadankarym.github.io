#!/usr/bin/env node
// فحص خانة رقم العدّاد: لازم تتسع لأعرض رقم عربي-هندي في خط العدّاد.
//
// العيب اللي الفحص ده بيمنعه (٣١ ديسمبر ٢٠٢٦): خانة الرقم في العدّاد كانت
// `width: .62em; overflow: hidden`، والرقم ٣ في Cairo تقدّمه ٠٫٧٥em وحبره
// بيخرج برّه تقدّمه، فكان بيتقص منه جنبه في الصفحة الحية — حمادة شافه في
// سكرين شوت («رقم ٣ بيضيع منه حتة»). القياس بالمتصفح (Cairo 700، ١٠٠px):
//   ٣: تقدّم ٧٥ · ٥: ٧٠٫٥ · ٧: ٦٥٫٣ · ٨: ٦٥٫٣ · ٩: ٥٦٫١ · ٢: ٥٤٫٨
// فأعرض رقم = ٠٫٧٥em، والخانة لازم تبقى ٠٫٧٨em على الأقل (التقدّم + هامش).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(resolve(ROOT, 'v10.css'), 'utf8');

// أعرض تقدّم لأرقام Cairo العربية-الهندية، مقيس في المتصفح (em).
const WIDEST_ADVANCE_EM = 0.75;
const MIN_CELL_EM = 0.78;

const block = (css.match(/\.dg\s*\{([^}]*)\}/) || [])[1] || '';
const widthMatch = block.match(/width:\s*([\d.]+)em/);
const cellEm = widthMatch ? parseFloat(widthMatch[1]) : NaN;

let failures = 0;
let checks = 0;
function ok(cond, msg) {
  checks += 1;
  if (!cond) { failures += 1; console.error('FAIL: ' + msg); }
}

ok(Number.isFinite(cellEm), 'مش لاقي عرض خانة الرقم (width) في .dg داخل v10.css');
ok(cellEm >= MIN_CELL_EM,
   `خانة الرقم ${cellEm}em أضيق من ${MIN_CELL_EM}em — أعرض رقم (٣) تقدّمه ${WIDEST_ADVANCE_EM}em وبيتقص`);
ok(/overflow:\s*hidden/.test(block),
   'خانة الرقم لازم تفضل overflow: hidden — عليها حركة التمرير الرأسية');
const setBlock = (css.match(/\.dg-set\s*\{([^}]*)\}/) || [])[1] || '';
ok(/font-family:\s*'Cairo'/.test(setBlock), "خط العدّاد لازم يبدأ بـ'Cairo' — الأرقام العربية-الهندية كلها فيه");

// الاختبار السالب: نفس الحكم على القيمة القديمة لازم يفشل.
const legacy = 0.62;
ok(!(legacy >= MIN_CELL_EM),
   'الاختبار السالب ضعيف: القيمة القديمة ٠٫٦٢em عدّت الفحص');

if (failures) {
  console.error(`\n${failures} من ${checks} حالة فشلت`);
  process.exit(1);
}
console.log(`خانة رقم العدّاد: ${checks} فحص عدّوا — ${cellEm}em ≥ ${MIN_CELL_EM}em`);
