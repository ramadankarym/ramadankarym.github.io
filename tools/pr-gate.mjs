#!/usr/bin/env node
/* بوابة التشيك ليست: بتمنع الـ PR لو أي سطر في التشيك ليست مش متعلّم.
   بتشتغل في CI على كل pull request. محتاجة PR_BODY في البيئة.

   المراجعة المستقلة مش هنا: بتيجي كـ status منفصل اسمه `review`، بيتحط على
   الكوميت نفسه لما المراجع يحط كومنت فيه `review:PASS sha=<head> by=<اسمه>`
   (`.github/workflows/review-check.yml`). الفصل ده مقصود: الكومنت بييجي بعد
   ما الـ CI يخلص، فلو كان جوه نفس الفحص كان الـ PR هيفضل أحمر لحد ما حد
   يعيد تشغيل الـ workflow بإيده.
*/
import {readFileSync} from 'node:fs';
import {findSignature} from './review-signature.mjs';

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

/* توقيع المراجع من الكومنت: الـstatus هو الأساس، والكومنت شبكة أمان —
   لو الـAPI اتأخر أو رفض، التوقيع يبان في اللوج بدل ما يضيع. */
let signature = null;
const commentsFile = process.env.REVIEW_COMMENTS_FILE;
if (commentsFile && process.env.HEAD_SHA) {
  try {
    const comments = JSON.parse(readFileSync(commentsFile, 'utf8'));
    signature = findSignature({
      comments,
      headSha: process.env.HEAD_SHA,
      headCommittedAt: process.env.HEAD_COMMITTED_AT || '',
    });
  } catch (e) {
    signature = {ok: false, reason: 'مش قادر أقرا كومنتات المراجعة: ' + e.message};
  }
}

if (problems.length) {
  console.log('بوابة التشيك ليست: مرفوض');
  for (const p of problems) console.log('  ✗ ' + p);
  process.exit(1);
}
console.log(`بوابة التشيك ليست: تمام — ${REQUIRED.length} سطور متعلّمين.`);
if (signature) {
  if (signature.ok) {
    console.log(`توقيع المراجع (كومنت): ${signature.verdict} · by=${signature.by} · sha=${String(signature.sha).slice(0, 7)} · ${signature.at}`);
  } else {
    console.log(`توقيع المراجع (كومنت): مش موجود على الهيد الحالي — ${signature.reason}`);
    console.log('  (ده مش رفض: الـstatus بتاع `review` هو اللي بيحكم على main. السطر ده بيسجل الحالة بس.)');
  }
}
