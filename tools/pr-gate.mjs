#!/usr/bin/env node
/* بوابة الـ PR: بتمنع الدمج لو التشيك ليست مش كاملة أو مفيش مراجعة مستقلة.
   بتشتغل في CI على كل pull request. محتاجة:
     PR_BODY      نص وصف الـ PR
     PR_NUMBER    رقم الـ PR
     REPO         owner/repo
     GH_TOKEN     توكن القراءة
     HEAD_SHA     آخر كوميت في البرانش
   المراجعة بتتسجل ككومنت على الـ PR فيه العلامة:
     <!-- review:PASS sha=<أول ٧ حروف من الكوميت> by=<اسم المراجع> -->
   البوابة بتتأكد إن فيه مراجعة مسجّلة على نفس الكوميت — مش مين كتبها: كل الكوميتات
   والكومنتات هنا بتتكتب من نفس حساب جيت هب، فمفيش طريقة آلية تثبت إن المراجع
   شخص تاني. القاعدة إن اللي يراجع غير اللي عمل الشغل مسؤولية الفريق، والعلامة
   بتسجل اسمه علشان يبان.
*/
const { PR_BODY = '', PR_NUMBER = '', REPO = '', GH_TOKEN = '', HEAD_SHA = '' } = process.env;

const REQUIRED = [
  ['preflight', 'node tools/preflight.mjs عدّى أخضر'],
  ['pages', 'كل عيلة صفحات اتفحصت، مش الرئيسية بس'],
  ['live', 'الموقع الحقيقي اتفتح واتأكد (لو التغيير باين للناس)'],
  ['evidence', 'دليل مرفق: سكرين شوت أو لينك'],
  ['arabic', 'العربي والإنجليزي في نفس الخطوة'],
];

const body = PR_BODY.replace(/\r/g, '');
const missing = [];
for (const [tag, label] of REQUIRED) {
  const line = body.split('\n').find((l) => l.toLowerCase().includes(`[${tag}]`));
  if (!line) missing.push(`مفيش سطر [${tag}] — ${label}`);
  else if (!/^\s*[-*]\s*\[[xX]\]/.test(line)) missing.push(`[${tag}] لسه مش متعلّم — ${label}`);
}

const short = String(HEAD_SHA).slice(0, 7);
let review = null;
let reviewError = null;
if (!PR_NUMBER || !REPO || !GH_TOKEN) {
  reviewError = 'مش قادر أقرأ كومنتات الـ PR (PR_NUMBER/REPO/GH_TOKEN ناقصين)';
} else {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/issues/${PR_NUMBER}/comments?per_page=100`, {
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'preflight' },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const comments = await res.json();
    for (const c of comments) {
      const m = String(c.body || '').match(/review:(PASS|FAIL)\s+sha=([0-9a-f]{7,40})\s+by=([^\s>]+)/i);
      if (!m) continue;
      if (!String(HEAD_SHA).startsWith(m[2].toLowerCase())) continue; // مراجعة قديمة على كوميت تاني
      if (m[1].toUpperCase() === 'PASS') review = { by: m[3], sha: m[2] };
    }
    if (!review) reviewError = `مفيش كومنت مراجعة مستقل على الكوميت ${short}`;
  } catch (e) {
    reviewError = `فشل قراءة كومنتات الـ PR: ${e.message}`;
  }
}

const problems = [...missing];
if (reviewError) problems.push(reviewError);

if (problems.length) {
  console.log('بوابة الـ PR: مرفوض');
  for (const p of problems) console.log('  ✗ ' + p);
  console.log('\nالوصف لازم يبقى فيه التشيك ليست كامل، والمراجع المستقل يحط كومنت فيه:');
  console.log('  <!-- review:PASS sha=' + short + ' by=<اسم المراجع> -->');
  process.exit(1);
}
console.log(`بوابة الـ PR: تمام — التشيك ليست كامل، وفيه مراجعة مسجّلة باسم ${review.by} على ${short}`);
console.log('ملاحظة: البوابة بتتأكد من وجود المراجعة على الكوميت، مش من مين كتبها — الحساب واحد في الريبو ده.');
