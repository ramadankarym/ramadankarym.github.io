#!/usr/bin/env node
// حارس السلوت — نسخة ٣ (مراجعة ٣١ ديسمبر ٢٠٢٦: cap + marker + PUBLISH_NOW + قراءة الحالة الأول).
//
// النسخة ١ كانت بتنذّر قبل السلوت بس. النسخة ٢ بقت تعمل dispatch، بس المراجع لقى
// تلات عيوب حقيقية: الإنقاذ بيبعت dispatch من غير PUBLISH_NOW (فأي سطر فيسبوك متأخر
// أكتر من ١١ دقيقة بيترفض)، مفيش سقف تأخير ولا منع تكرار (كرون كل ٥ دقايق = ٢٦
// dispatch و٢٦ Issue)، والحالة كانت بتتقرا من ملف محلي بايت (آخر كتابة ٢٠ ديسمبر).
//
// النسخة دي:
//   ١. بتقرا `state/post-ids` من الـAPI **قبل** أي تصنيف. لو مش قادرة تقرا → بتقع
//      بصوت عالي (exit 4) بدل ما تصنّف على العمياني.
//   ٢. بتصنّف: alert (قبل السلوت) · rescue (فات ≤ السقف وله workflow) ·
//      manual (فات أكتر من السقف، أو نوع مش قابل للdispatch، أو اتبعتله dispatch قبل كده).
//   ٣. الـdispatch بيبعت `dry_run=false` + `only=<id>` + `publish_now=true`.
//   ٤. بعد الـdispatch بيكتب علامة في `schedule/slot_guard_state.json` على فرع
//      `state/post-ids` — نفس السطر ما بيتبعتله dispatch تاني (مرة واحدة بس).
//   ٥. بعد ٣ دقايق بيعيد القراءة ويبلّغ بالنتيجة.
//
// التشغيل: node scripts/slot-guard.mjs [--issue] [--self-test]
import { readFileSync, existsSync, appendFileSync } from 'node:fs';

const WINDOW_MIN = Number(process.env.SLOT_WINDOW_MIN || 20);
const GRACE_MIN = Number(process.env.SLOT_GRACE_MIN || 5);
const MAX_LATE_MIN = Number(process.env.SLOT_MAX_LATE_MIN || 45);
const RECHECK_SEC = Number(process.env.SLOT_RECHECK_SEC || 180);
const FILE = process.env.SLOT_FILE || 'schedule/posts.json';
const STATE = process.env.SLOT_STATE || 'schedule/post_ids_state.json';
const STATE_BRANCH = process.env.SLOT_STATE_BRANCH || 'state/post-ids';
const STATE_PATH = 'schedule/post_ids_state.json';
const GUARD_PATH = 'schedule/slot_guard_state.json';
const DISPATCH_REF = process.env.SLOT_DISPATCH_REF || 'main';
// SLOT_DRY=true: يقول هيعمل إيه من غير dispatch ومن غير كتابة علامة (للقياس والمراجعة)
const DRY = process.env.SLOT_DRY === 'true';

const READY = new Set(['scheduled', 'published', 'canceled', 'example']);
const DONE = new Set(['published', 'canceled', 'example']);

export function localToEpochSeconds(local, tz) {
  const m = String(local).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return NaN;
  const [, Y, M, D, h, mi, s = '00'] = m;
  const asUTC = Date.UTC(+Y, +M - 1, +D, +h, +mi, +s);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(asUTC)).map((x) => [x.type, x.value]));
  const seen = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.floor((asUTC - (seen - asUTC)) / 1000);
}

export function workflowFor(kind) {
  const k = String(kind || '').toLowerCase();
  if (k === 'ig_reel' || k === 'ig_post' || k === 'ig_card') return 'instagram-posts.yml';
  if (k === 'story' || k === 'reel' || k === 'photo' || k === 'feed' || k === 'link') {
    return 'schedule-facebook-posts.yml';
  }
  return null;
}

// بيرجّع {alerts, rescue, manual}
//   alerts  = سلوت جاي خلال النافذة ولسه مش جاهز
//   rescue  = فات ≤ السقف وله workflow → ينفع dispatch
//   manual  = فات أكتر من السقف، أو نوع مش قابل للdispatch، أو اتبعتله dispatch قبل كده
export function classify(posts, state, now, tz, opts = {}) {
  const windowMin = opts.windowMin ?? WINDOW_MIN;
  const graceMin = opts.graceMin ?? GRACE_MIN;
  const maxLateMin = opts.maxLateMin ?? MAX_LATE_MIN;
  const dispatched = opts.dispatched || {};
  const alerts = [];
  const rescue = [];
  const manual = [];

  for (const p of posts) {
    const epoch = localToEpochSeconds(p.when, tz);
    if (!Number.isFinite(epoch)) continue;
    const rec = state[p.id] || {};
    const status = String(rec.status || p.status || 'pending');
    const postId = rec.post_id || p.post_id;
    const ahead = epoch - now;
    const late = -ahead;

    if (ahead > 0 && ahead <= windowMin * 60) {
      const ready = READY.has(status) || Boolean(postId) || p.publish_now === true;
      if (!ready) {
        alerts.push({ id: p.id, when: p.when, kind: p.kind || '?', status,
          note: `بعد ${Math.round(ahead / 60)} دقيقة`, workflow: workflowFor(p.kind) });
      }
      continue;
    }

    // فات وقته ولسه مش منشور/مجدول → تنبيه واضح فورًا (حتى جوّه الـgrace)،
    // عشان الحارس ما يقولش «OK» وسلوت ناقص. الـdispatch لسه بيستنى الـgrace.
    if (ahead < 0 && !DONE.has(status) && status !== 'scheduled' && late < graceMin * 60) {
      alerts.push({ id: p.id, when: p.when, kind: p.kind || '?', status,
        note: `فات ${Math.max(1, Math.round(late / 60))} دقيقة ولسه مش منشور`,
        workflow: workflowFor(p.kind) });
      continue;
    }

    if (ahead < 0 && late >= graceMin * 60) {
      if (DONE.has(status) || p.publish_now === true) continue;
      if (status === 'scheduled') continue;
      // الإنقاذ للسطور اللي حالتها pending بس. draft/cancelled/cancelled مش بننشرها
      // حتى لو فات وقتها: dispatch بـpublish_now كان بينشر مسودة إنستجرام فعلًا.
      if (status !== 'pending') {
        console.log(`SKIP ${p.id}: حالته ${status} مش pending — مش بننقذه`);
        continue;
      }
      const lateMin = Math.round(late / 60);
      const wf = workflowFor(p.kind);
      const base = { id: p.id, when: p.when, kind: p.kind || '?', status, lateMin, workflow: wf,
        note: `فات من ${lateMin} دقيقة` };
      if (dispatched[p.id]) {
        manual.push({ ...base, reason: `اتبعتله dispatch قبل كده (${dispatched[p.id].at || '?'}) — مش بنكررها` });
        continue;
      }
      if (lateMin > maxLateMin) {
        manual.push({ ...base, reason: `فات أكتر من ${maxLateMin} دقيقة — مش بننشر متأخر كده تلقائيًا` });
        continue;
      }
      if (!wf) {
        manual.push({ ...base, reason: 'النوع مش قابل للdispatch (بينشر من بره GitHub)' });
        continue;
      }
      rescue.push(base);
    }
  }
  return { alerts, rescue, manual };
}

// اليدوي اللي لسه ما اتبلغش — البلاغ مرة واحدة لكل سلوت
function newManual(manual, reported) {
  return (manual || []).filter((m) => !(reported || {})[m.id]);
}

export function dispatchInputs(workflow, id) {
  const inputs = { dry_run: 'false', publish_now: 'true' };
  if (workflow === 'schedule-facebook-posts.yml' || workflow === 'instagram-posts.yml') inputs.only = id;
  return inputs;
}

async function api(path, opts = {}) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) throw new Error('مفيش GITHUB_TOKEN أو GITHUB_REPOSITORY');
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...opts,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  if (!res.ok && res.status !== 204) {
    const body = await res.text().catch(() => '');
    throw new Error(`${path}: ${res.status} ${body.slice(0, 200)}`);
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}

export async function dispatchWorkflow(workflow, id) {
  const inputs = dispatchInputs(workflow, id);
  await api(`/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: DISPATCH_REF, inputs }),
  });
  return { workflow, inputs };
}

async function readBranchFile(path) {
  try {
    const j = await api(`/contents/${path}?ref=${encodeURIComponent(STATE_BRANCH)}`);
    if (!j || !j.content) return { json: null, sha: null };
    return { json: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
  } catch (e) {
    if (String(e.message).includes('404')) return { json: null, sha: null };
    throw e;
  }
}

export async function readStateFromBranch() {
  const f = await readBranchFile(STATE_PATH);
  const parsed = f.json;
  if (!parsed) return null;
  return parsed.items || parsed.ids || parsed || {};
}

async function readGuardState() {
  const f = await readBranchFile(GUARD_PATH);
  const j = f.json || {};
  return { dispatched: j.dispatched || {}, manual: j.manual || {}, sha: f.sha };
}

async function writeGuardState(state, sha) {
  const body = JSON.stringify(state, null, 1) + '\n';
  const payload = {
    message: `slot-guard: علامة dispatch (${Object.keys(state.dispatched || {}).length} سطر، ${Object.keys(state.manual || {}).length} يدوي)`,
    content: Buffer.from(body, 'utf8').toString('base64'),
    branch: STATE_BRANCH,
  };
  if (sha) payload.sha = sha;
  await api(`/contents/${GUARD_PATH}`, { method: 'PUT', body: JSON.stringify(payload) });
}

// عنوان ثابت + كومنت على الـissue المفتوح بدل فتح واحد جديد كل ٥ دقايق
async function reportIssue(title, body) {
  try {
    const open = await api('/issues?state=open&per_page=100');
    const found = Array.isArray(open) ? open.find((i) => String(i.title || '').startsWith(title)) : null;
    if (found) {
      await api(`/issues/${found.number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      console.log(`ISSUE-COMMENT ${found.html_url}`);
    } else {
      const issue = await api('/issues', { method: 'POST', body: JSON.stringify({ title, body }) });
      if (issue?.html_url) console.log(`ISSUE ${issue.html_url}`);
    }
  } catch (e) {
    console.log(`البلاغ على الـIssue فشل: ${e.message} — البلاغ في اللوج بس`);
  }
}

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function main() {
  const data = JSON.parse(readFileSync(FILE, 'utf8'));
  const posts = Array.isArray(data) ? data : data.posts || [];
  const tz = (Array.isArray(data) ? null : data.timezone) || 'Africa/Cairo';
  const now = process.env.SLOT_NOW
    ? Math.floor(new Date(process.env.SLOT_NOW).getTime() / 1000)
    : Math.floor(Date.now() / 1000);

  // ١) الحالة من فرع الحالة قبل أي تصنيف — ملف محلي بايت = تصنيف غلط
  const state = await readStateFromBranch();
  if (!state) {
    console.log(`FAIL مش قادر أقرا ${STATE_PATH} من ${STATE_BRANCH} — مش هصنّف على العمياني`);
    process.exit(4);
  }
  console.log(`STATE ${Object.keys(state).length} سطر من ${STATE_BRANCH}`);

  let guard = { dispatched: {}, sha: null };
  try { guard = await readGuardState(); } catch (e) { console.log(`تحذير: علامة الحارس مش مقروءة (${e.message})`); }

  const { alerts, rescue, manual } = classify(posts, state, now, tz, { dispatched: guard.dispatched });
  const wantIssue = process.argv.includes('--issue');
  const lines = [];
  let exitCode = 0;

  for (const a of alerts) {
    const line = `${a.id} | ${a.when} | ${a.kind} | الحالة: ${a.status} | ${a.note}`;
    lines.push(`إنذار: ${line}`);
  }
  if (alerts.length) {
    console.log(`ALERT ${alerts.length} سلوت في الخطر خلال ${WINDOW_MIN} دقيقة`);
    exitCode = 2;
  }

  // اليدوي بيتبلغ مرة واحدة لكل سلوت — مش كل ٥ دقايق للأبد
  const manualNew = newManual(manual, guard.manual);
  for (const m of manual) {
    const line = `${m.id} | ${m.when} | ${m.kind} | ${m.note} — ${m.reason}`;
    const seen = guard.manual[m.id] ? ` (اتبلغ قبل كده: ${guard.manual[m.id].at || '?'})` : '';
    console.log(`MANUAL ${line}${seen}`);
    if (!guard.manual[m.id]) {
      lines.push(`يدوي: ${line}`);
      if (!exitCode) exitCode = 2;
    }
  }
  if (manual.length && !manualNew.length) console.log(`MANUAL ${manual.length} سطر — كلهم اتبلغوا قبل كده، مش هكرر البلاغ`);

  if (rescue.length) {
    console.log(`LATE ${rescue.length} سلوت فات وقته ولسه مش منشور — بنبعت dispatch:`);
    const done = [];
    for (const r of rescue) {
      if (DRY) {
        console.log(`  DRY-DISPATCH ${r.id} -> ${r.workflow} ${JSON.stringify(dispatchInputs(r.workflow, r.id))}`);
        lines.push(`DRY فات: ${r.id} | ${r.when} | ${r.kind} | ${r.note}`);
        continue;
      }
      try {
        const d = await dispatchWorkflow(r.workflow, r.id);
        console.log(`  DISPATCH ${r.id} -> ${d.workflow} ${JSON.stringify(d.inputs)}`);
        done.push({ ...r, ok: true });
        guard.dispatched[r.id] = {
          at: new Date(now * 1000).toISOString(),
          workflow: r.workflow,
          late_min: r.lateMin,
        };
        lines.push(`فات: ${r.id} | ${r.when} | ${r.kind} | ${r.note} — اتبعت dispatch`);
      } catch (e) {
        console.log(`  DISPATCH_FAIL ${r.id} -> ${r.workflow}: ${e.message}`);
        done.push({ ...r, ok: false, error: e.message });
        lines.push(`فات: ${r.id} — dispatch فشل: ${e.message}`);
        exitCode = 3;
      }
    }

    if (!DRY && done.some((d) => d.ok)) {
      console.log(`بستنى ${RECHECK_SEC} ثانية وأعيد القراءة من ${STATE_BRANCH}...`);
      await sleep(RECHECK_SEC);
      const fresh = await readStateFromBranch();
      if (fresh) {
        const still = [];
        for (const d of done) {
          const rec = fresh[d.id] || {};
          const st = String(rec.status || 'pending');
          console.log(`  RECHECK ${d.id}: ${st}${rec.post_id ? ' · ' + rec.post_id : ''}`);
          lines.push(`إعادة فحص ${d.id}: ${st}${rec.post_id ? ' · ' + rec.post_id : ''}`);
          if (d.ok && !DONE.has(st)) still.push(d.id);
        }
        if (still.length) {
          exitCode = 3;
          const msg = `dispatch اتبعت لـ${still.length} سلوت ولسه مش منشور: ${still.join('، ')}`;
          console.log(`FAIL ${msg}`);
          lines.push(msg);
        } else {
          console.log('RESCUED: كل السلوتات اللي اتبعتلها dispatch اتسجلت published/scheduled');
        }
      } else {
        exitCode = 3;
        lines.push('مش قادر أتحقق من نتيجة الـdispatch (سجل الحالة مش مقروء)');
      }
    }
  }

  // العلامة تتكتب قبل الانتظار — لو التشغيل اتقطع، السطر مش هيتكرر
  if (DRY) {
    if (rescue.length || manualNew.length) console.log('DRY: مفيش كتابة علامة ومفيش انتظار');
  } else if (rescue.length || manualNew.length) {
    try {
      for (const m of manualNew) {
        guard.manual[m.id] = { at: new Date(now * 1000).toISOString(), reason: m.reason };
      }
      await writeGuardState(
        { dispatched: guard.dispatched, manual: guard.manual, updated_at: new Date(now * 1000).toISOString() },
        guard.sha,
      );
      console.log(`MARK ${Object.keys(guard.dispatched).length} dispatch · ${Object.keys(guard.manual).length} يدوي في ${GUARD_PATH}`);
    } catch (e) {
      console.log(`تحذير: كتابة علامة الحارس فشلت (${e.message}) — ممكن يتكرر البلاغ`);
    }
  }

  const out = process.env.GITHUB_OUTPUT;
  if (out) appendFileSync(out, `alerts<<EOF\n${lines.join('\n')}\nEOF\n`);

  if (lines.length && wantIssue && !DRY) {
    await reportIssue(
      'حارس السلوت: سلوت محتاج تدخل أو dispatch',
      [
        'الحارس لقى سطور محتاجة تصرف:',
        '',
        '```',
        ...lines,
        '```',
        '',
        rescue.length
          ? 'اتبعث dispatch (publish_now=true) للـworkflow المسؤول، والنتيجة فوق في سطر RECHECK.'
          : 'مفيش dispatch اتبعت — السطور دي محتاجة تدخل بشري.',
      ].join('\n'),
    );
  }

  if (!lines.length) console.log('OK: مفيش سلوت في الخطر ولا سلوت فات وقته');
  process.exit(exitCode);
}

// ------------------------------------------------------------------ اختبارات

function selfTest() {
  const tz = 'Africa/Cairo';
  const cases = [];
  const t = (name, ok) => cases.push([name, ok]);
  const now = Math.floor(Date.UTC(2026, 11, 31, 18, 0, 0) / 1000); // 20:00 القاهرة

  t('facebook: story/reel/photo/feed', ['story', 'reel', 'photo', 'feed'].every(
    (k) => workflowFor(k) === 'schedule-facebook-posts.yml'));
  t('instagram: ig_reel/ig_post/ig_card', ['ig_reel', 'ig_post', 'ig_card'].every(
    (k) => workflowFor(k) === 'instagram-posts.yml'));
  t('tiktok مش قابل للdispatch', workflowFor('tiktok') === null);
  t('نوع مجهول مش قابل للdispatch', workflowFor('podcast') === null);

  // الـdispatch بيبعت publish_now=true (كان ناقص = السطر المتأخر بيترفض)
  t('dispatch بيبعت publish_now=true', dispatchInputs('schedule-facebook-posts.yml', 'x').publish_now === 'true');
  t('dispatch بيبعت only', dispatchInputs('schedule-facebook-posts.yml', 'x').only === 'x');

  const posts = [
    { id: 'ig', when: '2026-12-31T19:45', kind: 'ig_reel', status: 'pending' },   // فات ١٥ د
    { id: 'fb', when: '2026-12-31T19:20', kind: 'photo', status: 'pending' },     // فات ٤٠ د
    { id: 'old', when: '2026-12-31T18:30', kind: 'reel', status: 'pending' },     // فات ٩٠ د → فوق السقف
    { id: 'done', when: '2026-12-31T19:00', kind: 'story', status: 'published' },
    { id: 'sched', when: '2026-12-31T19:00', kind: 'reel', status: 'scheduled' },
    { id: 'fresh', when: '2026-12-31T19:57', kind: 'reel', status: 'pending' },
    { id: 'tt', when: '2026-12-31T19:30', kind: 'tiktok', status: 'pending' },
  ];
  const r = classify(posts, {}, now, tz);
  const ids = r.rescue.map((o) => o.id).sort().join(',');
  t('الإنقاذ: ig,fb بس (old فوق السقف، tt مش قابل، done/sched/fresh لأ)', ids === 'fb,ig');
  t('old في manual بسبب السقف', r.manual.some((m) => m.id === 'old' && /أكتر من/.test(m.reason)));
  t('tt في manual (مش قابل للdispatch)', r.manual.some((m) => m.id === 'tt' && /بره GitHub/.test(m.reason)));
  t('ig_reel → instagram-posts', r.rescue.find((o) => o.id === 'ig')?.workflow === 'instagram-posts.yml');

  // سطر اتبعتله dispatch قبل كده → manual، مش rescue
  const r2 = classify(posts, {}, now, tz, { dispatched: { fb: { at: '2026-12-31T17:55:00Z' } } });
  t('علامة dispatch قديمة = manual (منع التكرار)', r2.manual.some((m) => m.id === 'fb' && /اتبعتله/.test(m.reason))
    && !r2.rescue.some((o) => o.id === 'fb'));

  // قبل السلوت بـ١٠ دقايق → alert بس
  const r3 = classify([{ id: 'soon', when: '2026-12-31T20:10', kind: 'reel', status: 'pending' }], {}, now, tz);
  t('قبل السلوت → alert', r3.alerts.length === 1 && r3.rescue.length === 0);

  // جوّه الـgrace (فات دقيقتين) → ولا حاجة
  const r4 = classify([{ id: 'g', when: '2026-12-31T19:58', kind: 'reel', status: 'pending' }], {}, now, tz);
  t('فات دقيقتين (جوّه ٥) → مش rescue', r4.rescue.length === 0);
  t('فات دقيقتين ولسه pending → تنبيه واضح', r4.alerts.length === 1 && /لسه مش منشور/.test(r4.alerts[0].note));
  const r4b = classify([{ id: 'g2', when: '2026-12-31T19:58', kind: 'reel', status: 'pending' }],
    { g2: { status: 'published', post_id: '9' } }, now, tz);
  t('فات دقيقتين بس منشور في السجل → مش تنبيه', r4b.alerts.length === 0);

  // scheduled في السجل → مش بيتلمس
  const r5 = classify([{ id: 's', when: '2026-12-31T19:00', kind: 'reel', status: 'pending' }],
    { s: { status: 'scheduled', post_id: '1' } }, now, tz);
  t('سجل scheduled → مش rescue', r5.rescue.length === 0);

  // draft و cancelled مش بيتنقذوا أبدًا
  // ١٩:٥٠ = فات ١٠ دقايق (جوّه السقف) — المكان اللي الإنقاذ بيحصل فيه
  for (const dead of ['draft', 'cancelled', 'canceled']) {
    const rd = classify([{ id: 'd', when: '2026-12-31T19:50', kind: 'ig_reel', status: dead }], {}, now, tz);
    t(`حالة ${dead} → مش rescue`, rd.rescue.length === 0 && rd.manual.length === 0);
  }
  // pending لسه بيتنقذ
  const rp = classify([{ id: 'p', when: '2026-12-31T19:50', kind: 'ig_reel', status: 'pending' }], {}, now, tz);
  t('حالة pending → rescue', rp.rescue.length === 1);

  // البلاغ اليدوي مرة واحدة لكل سلوت
  const man = [{ id: 'a' }, { id: 'b' }];
  t('يدوي جديد كله = ٢ بلاغ', newManual(man, {}).length === 2);
  t('يدوي مبلغ قبل كده = صفر بلاغ', newManual(man, { a: { at: 'x' }, b: { at: 'x' } }).length === 0);
  t('يدوي نصه مبلغ = ١ بلاغ', newManual(man, { a: { at: 'x' } }).map((m) => m.id).join() === 'b');

  let failed = 0;
  for (const [name, ok] of cases) {
    if (!ok) failed++;
    console.log(`${ok ? '✓' : '✗'} ${name}`);
  }
  console.log(failed ? `✗ ${failed} من ${cases.length} وقعوا` : `كل الحالات (${cases.length}) زي المتوقع`);
  process.exit(failed ? 1 : 0);
}

if (process.argv.includes('--self-test')) {
  selfTest();
} else {
  await main();
}
