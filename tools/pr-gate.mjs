#!/usr/bin/env node
/* بوابة التشيك ليست: بتمنع الـ PR لو أي سطر في التشيك ليست مش متعلّم.
   بتشتغل في CI على كل pull request. محتاجة PR_BODY في البيئة.

   المراجعة المستقلة مش هنا: بتيجي كـ status منفصل اسمه `review`، بيتحط على
   الكوميت نفسه لما المراجع يحط كومنت فيه `review:PASS sha=<head> by=<اسمه>`
   (`.github/workflows/review-check.yml`). الفصل ده مقصود: الكومنت بييجي بعد
   ما الـ CI يخلص، فلو كان جوه نفس الفحص كان الـ PR هيفضل أحمر لحد ما حد
   يعيد تشغيل الـ workflow بإيده.
*/
const body = String(process.env.PR_BODY || '').replace(/\r/g, '');

const REQUIRED = [
  ['preflight', 'node tools/preflight.mjs عدّى أخضر'],
  ['pages', 'كل عيلة صفحات اتفحصت، مش الرئيسية بس'],
  ['live', 'الموقع الحقيقي اتفتح واتأكد (لو التغيير باين للناس)'],
  ['evidence', 'دليل مرفق: سكرين شوت أو لينك'],
  ['arabic', 'العربي والإنجليزي في نفس الخطوة'],
];

const problems = [];
for (const [tag, label] of REQUIRED) {
  const line = body.split('\n').find((l) => l.toLowerCase().includes(`[${tag}]`));
  if (!line) problems.push(`مفيش سطر [${tag}] — ${label}`);
  else if (!/^\s*[-*]\s*\[[xX]\]/.test(line)) problems.push(`[${tag}] لسه مش متعلّم — ${label}`);
}

if (problems.length) {
  console.log('بوابة التشيك ليست: مرفوض');
  for (const p of problems) console.log('  ✗ ' + p);
  process.exit(1);
}
console.log(`بوابة التشيك ليست: تمام — ${REQUIRED.length} سطور متعلّمين.`);
