#!/usr/bin/env node
/* توقيع المراجع: من الكومنت، مش من الـstatus بس.
 *
 * الأصل: المراجع بيكتب كومنت فيه `review:PASS sha=<head> by=<name>`، وworkflow
 * `.github/workflows/review-check.yml` بيحوّله status اسمه `review` على نفس
 * الكوميت. الـstatus هو اللي قواعد main بتطلبه.
 *
 * المشكلة اللي الملف ده بيغطيها (٣١ ديسمبر ٢٠٢٦): لو الـAPI رفض أو الـworkflow
 * اتأخر، التوقيع موجود في الكومنت وضاع من البوابة — والبوابة ماكانتش بتشوفه.
 * وفي نفس الوقت لازم ما نسمحش بتوقيع على كود قديم: الـsha في الكومنت لازم
 * يطابق هيد الـPR بالحرف، والكومنت لازم يكون بعد آخر كوميت.
 *
 *   node tools/review-signature.mjs --self-test
 */
import { readFileSync } from 'node:fs';

const RE = /review:(PASS|FAIL)\s+sha=([0-9a-f]{7,40})\s+by=([^\s*<>]+)/i;

export function parseSignature(body) {
  const m = String(body || '').match(RE);
  if (!m) return null;
  return { verdict: m[1].toUpperCase(), sha: m[2].toLowerCase(), by: m[3] };
}

/* comments: [{body, created_at, user:{login}}]
   headSha: sha الكوميت الحالي
   headCommittedAt: تاريخ آخر كوميت (ISO) — الكومنت لازم يكون بعده
   بيرجع آخر توقيع سليم على الهيد الحالي، أو سبب الرفض. */
export function findSignature({ comments, headSha, headCommittedAt }) {
  const head = String(headSha || '').toLowerCase();
  const after = headCommittedAt ? Date.parse(headCommittedAt) : 0;
  const seen = [];
  for (const c of comments || []) {
    const sig = parseSignature(c.body);
    if (!sig) continue;
    const at = Date.parse(c.created_at || '');
    seen.push({ ...sig, at: c.created_at, byLogin: (c.user && c.user.login) || '' });
    if (sig.sha !== head) continue;              // توقيع على كوميت تاني
    if (Number.isFinite(after) && Number.isFinite(at) && at <= after) continue; // قبل آخر كوميت
    return { ok: sig.verdict === 'PASS', verdict: sig.verdict, by: sig.by, byLogin: (c.user && c.user.login) || '', sha: sig.sha, at: c.created_at };
  }
  const stale = seen.filter((s) => s.sha !== head);
  return { ok: false, reason: seen.length ? `في توقيع على ${stale[0] ? stale[0].sha.slice(0, 7) : '—'} مش على الهيد ${head.slice(0, 7)}` : 'مفيش توقيع مراجعة', seen };
}

/* ---------- الاختبار الذاتي ---------- */
function selfTest() {
  const head = 'a'.repeat(40);
  const at = '2026-12-31T12:00:00Z';
  const after = '2026-12-31T13:00:00Z';
  let fail = 0, n = 0;
  const ok = (cond, msg) => { n += 1; if (!cond) { fail += 1; console.error('FAIL: ' + msg); } };

  const good = { body: `<!-- review:PASS sha=${head} by=instinct-independent-reviewer -->`, created_at: after, user: { login: 'HamadaZakaria' } };
  ok(findSignature({ comments: [good], headSha: head, headCommittedAt: at }).ok, 'توقيع سليم على الهيد ماتقبلش');

  const wrongSha = { body: `review:PASS sha=${'b'.repeat(40)} by=x`, created_at: after };
  const r1 = findSignature({ comments: [wrongSha], headSha: head, headCommittedAt: at });
  ok(!r1.ok && /مش على الهيد/.test(r1.reason || ''), 'توقيع على كوميت تاني اتقبل');

  const tooEarly = { body: `review:PASS sha=${head} by=x`, created_at: '2026-12-31T11:00:00Z' };
  ok(!findSignature({ comments: [tooEarly], headSha: head, headCommittedAt: at }).ok, 'توقيع قبل آخر كوميت اتقبل');

  const failing = { body: `review:FAIL sha=${head} by=x`, created_at: after };
  ok(!findSignature({ comments: [failing], headSha: head, headCommittedAt: at }).ok, 'review:FAIL اتحسب توقيع');

  ok(parseSignature('كلام عادي') === null, 'كومنت عادي اتحسب توقيع');
  ok(findSignature({ comments: [], headSha: head, headCommittedAt: at }).reason === 'مفيش توقيع مراجعة', 'حالة مفيش توقيع');

  if (fail) { console.error(`\n${fail} من ${n} حالة فشلت`); process.exit(1); }
  console.log(`توقيع المراجع: ${n} فحص عدّوا`);
}

if (process.argv[1] && process.argv[1].endsWith('review-signature.mjs')) {
  if (process.argv.includes('--self-test')) selfTest();
  else if (process.argv.includes('--from-json')) {
    const [file] = process.argv.slice(process.argv.indexOf('--from-json') + 1);
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const res = findSignature(data);
    console.log(JSON.stringify(res));
    process.exit(res.ok ? 0 : 1);
  } else console.log('استخدم --self-test أو --from-json <file>');
}
