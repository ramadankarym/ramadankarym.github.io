#!/usr/bin/env node
/* توقيع المراجع: من الكومنت، مش من الـstatus بس.
 *
 * الأصل: المراجع بيكتب كومنت فيه `review:PASS sha=<head> by=<name>`، وworkflow
 * `.github/workflows/review-check.yml` بيحوّله status اسمه `review` على نفس
 * الكوميت. الـstatus هو اللي قواعد main بتطلبه.
 *
 * اللي الملف ده بيمنعه (٣١ ديسمبر ٢٠٢٦):
 *  - توقيع يضيع لما الـAPI يتأخر أو يرفض → البوابة تقرا الكومنت كمان.
 *  - كومنت من حساب غريب (الريبو عام) → التوقيع بيقبل بس من الحسابات المعتمدة،
 *    نفس قايمة `review-check.yml` بالحرف.
 *  - توقيع على كود قديم → الـsha لازم يطابق هيد الـPR بالحرف، والكومنت بعد آخر كوميت.
 *  - المراجع يغيّر رأيه → بناخد **آخر** توقيع على الهيد، مش أول واحد.
 *
 *   node tools/review-signature.mjs --self-test
 */
import { readFileSync } from 'node:fs';

/* نفس القايمة اللي في .github/workflows/review-check.yml — لو اتغيّرت هناك،
   لازم تتغير هنا في نفس الـPR (وفي الاتجاهين). */
export const ALLOWED_LOGINS = ['HamadaZakaria'];

const RE = /review:(PASS|FAIL)\s+sha=([0-9a-f]{7,40})\s+by=([^\s*<>]+)/i;

export function parseSignature(body) {
  const m = String(body || '').match(RE);
  if (!m) return null;
  return { verdict: m[1].toUpperCase(), sha: m[2].toLowerCase(), by: m[3] };
}

/* comments: [{body, created_at, user:{login}}]
   بيرجع آخر توقيع معتمد على الهيد الحالي، أو سبب الرفض. */
export function findSignature({ comments, headSha, headCommittedAt, allowed = ALLOWED_LOGINS }) {
  const head = String(headSha || '').toLowerCase();
  const after = headCommittedAt ? Date.parse(headCommittedAt) : 0;
  const list = [];
  for (const c of comments || []) {
    const sig = parseSignature(c.body);
    if (!sig) continue;
    const login = (c.user && c.user.login) || '';
    if (!allowed.includes(login)) continue;                 // حساب مش معتمد
    if (sig.sha !== head) continue;                          // توقيع على كوميت تاني
    const at = Date.parse(c.created_at || '');
    if (Number.isFinite(after) && Number.isFinite(at) && at <= after) continue; // قبل آخر كوميت
    list.push({ ...sig, login, at: c.created_at, atMs: Number.isFinite(at) ? at : 0 });
  }
  if (!list.length) {
    const any = (comments || []).map((c) => parseSignature(c.body)).filter(Boolean);
    return { ok: false, reason: any.length ? 'في توقيع بس مش على الهيد الحالي أو مش من حساب معتمد' : 'مفيش توقيع مراجعة' };
  }
  list.sort((a, b) => a.atMs - b.atMs);
  const last = list[list.length - 1];                        // آخر رأي هو اللي يحكم
  return {
    ok: last.verdict === 'PASS',
    verdict: last.verdict,
    by: last.by,
    byLogin: last.login,
    sha: last.sha,
    at: last.at,
    count: list.length,
    reason: last.verdict === 'PASS' ? undefined : 'آخر توقيع على الهيد هو FAIL',
  };
}

function selfTest() {
  const head = 'a'.repeat(40);
  const committedAt = '2026-12-31T12:00:00Z';
  const after = '2026-12-31T13:00:00Z';
  const c = (body, at = after, login = 'HamadaZakaria') => ({ body, created_at: at, user: { login } });
  let fail = 0, n = 0;
  const ok = (cond, msg) => { n += 1; if (!cond) { fail += 1; console.error('FAIL: ' + msg); } };

  ok(findSignature({ comments: [c(`review:PASS sha=${head} by=rev`)], headSha: head, headCommittedAt: committedAt }).ok, 'توقيع سليم ماتقبلش');
  ok(!findSignature({ comments: [c(`review:PASS sha=${'b'.repeat(40)} by=rev`)], headSha: head, headCommittedAt: committedAt }).ok, 'توقيع على كوميت تاني اتقبل');
  ok(!findSignature({ comments: [c(`review:PASS sha=${head} by=rev`, '2026-12-31T11:00:00Z')], headSha: head, headCommittedAt: committedAt }).ok, 'توقيع قبل آخر كوميت اتقبل');
  ok(!findSignature({ comments: [c(`review:PASS sha=${head} by=rev`, after, 'stranger')], headSha: head, headCommittedAt: committedAt }).ok, 'كومنت من حساب غريب اتقبل');
  const changedMind = findSignature({ comments: [c(`review:PASS sha=${head} by=rev`, after), c(`review:FAIL sha=${head} by=rev`, '2026-12-31T14:00:00Z')], headSha: head, headCommittedAt: committedAt });
  ok(!changedMind.ok && changedMind.verdict === 'FAIL', 'المراجع غيّر رأيه لـFAIL والبوابة خدت PASS');
  const back = findSignature({ comments: [c(`review:FAIL sha=${head} by=rev`, after), c(`review:PASS sha=${head} by=rev`, '2026-12-31T15:00:00Z')], headSha: head, headCommittedAt: committedAt });
  ok(back.ok, 'آخر توقيع PASS بعد FAIL ماتقبلش');
  ok(parseSignature('كلام عادي') === null, 'كومنت عادي اتحسب توقيع');
  ok(findSignature({ comments: [], headSha: head, headCommittedAt: committedAt }).reason === 'مفيش توقيع مراجعة', 'حالة مفيش توقيع');

  if (fail) { console.error(`\n${fail} من ${n} حالة فشلت`); process.exit(1); }
  console.log(`توقيع المراجع: ${n} فحص عدّوا`);
}

if (process.argv[1] && process.argv[1].endsWith('review-signature.mjs')) {
  if (process.argv.includes('--self-test')) selfTest();
  else if (process.argv.includes('--from-json')) {
    const [file] = process.argv.slice(process.argv.indexOf('--from-json') + 1);
    const res = findSignature(JSON.parse(readFileSync(file, 'utf8')));
    console.log(JSON.stringify(res));
    process.exit(res.ok ? 0 : 1);
  } else console.log('استخدم --self-test أو --from-json <file>');
}
