#!/usr/bin/env node
// حارس السلوت — نسخة ٢ (قرار Main ٣١ ديسمبر ٢٠٢٦ ٧:٠٨ م).
//
// النسخة ١ كانت بتنذّر قبل السلوت بـ٢٠ دقيقة وخلاص. النهاردة اتأكد إن ده مش كفاية:
// كرون جيت هَب وصّل ٢ من ٢٨٨ تشغيل للحارس، والستوري ٧م كان هيفوت لولا dispatch يدوي.
//
// النسخة دي بتعمل تلات حاجات:
//   ١. قبل السلوت بـ٢٠ دقيقة: ALERT لو السطر لسه مش مجدول ولا منشور (زي الأول).
//   ٢. بعد السلوت بـ٥ دقايق ولسه مش منشور: **بتعمل dispatch** للـworkflow الصح
//      بـ`only=<id>` و`dry_run=false` — إنقاذ تلقائي بدل ما السلوت يضيع.
//   ٣. بعد ٣ دقايق: بتقرا سجل الحالة من فرع `state/post-ids` تاني، ولو لسه مش منشور
//      بتفتح Issue بالنتيجة. يعني البلاغ بيقول «اتصرف ولا لأ»، مش «خد بالك».
//
// الأنواع: facebook (story/reel/photo/feed/link) · instagram (ig_reel/ig_post/ig_card).
// تيك توك مش قابل للdispatch (بينشر من Buffer) — بيتسجل في البلاغ بس.
//
// التشغيل: node scripts/slot-guard.mjs [--issue] [--self-test]
// اختبارات: --self-test (من غير شبكة ولا dispatch)
import { readFileSync, existsSync, appendFileSync } from 'node:fs';

const WINDOW_MIN = Number(process.env.SLOT_WINDOW_MIN || 20);
const GRACE_MIN = Number(process.env.SLOT_GRACE_MIN || 5);
const RECHECK_SEC = Number(process.env.SLOT_RECHECK_SEC || 180);
const FILE = process.env.SLOT_FILE || 'schedule/posts.json';
const STATE = process.env.SLOT_STATE || 'schedule/post_ids_state.json';
const STATE_BRANCH = process.env.SLOT_STATE_BRANCH || 'state/post-ids';
const STATE_PATH = 'schedule/post_ids_state.json';
// مرجع الـdispatch — main في التشغيل الحقيقي، وفرع للتجربة
const DISPATCH_REF = process.env.SLOT_DISPATCH_REF || 'main';

// الحالات اللي معناها «مش محتاج إنقاذ»
const READY = new Set(['scheduled', 'published', 'canceled', 'example']);
// الحالات اللي معناها «خلص خلاص»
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

// الـworkflow المسؤول عن النوع، أو null لو مش قابل للdispatch
export function workflowFor(kind) {
  const k = String(kind || '').toLowerCase();
  if (k === 'ig_reel' || k === 'ig_post' || k === 'ig_card') return 'instagram-posts.yml';
  if (k === 'story' || k === 'reel' || k === 'photo' || k === 'feed' || k === 'link') {
    return 'schedule-facebook-posts.yml';
  }
  return null;
}

// بيفرز السطور لـ: alerts (قبل السلوت) و overdue (فات وقته ولسه مش منشور)
export function classify(posts, state, now, tz, opts = {}) {
  const windowMin = opts.windowMin ?? WINDOW_MIN;
  const graceMin = opts.graceMin ?? GRACE_MIN;
  const alerts = [];
  const overdue = [];
  for (const p of posts) {
    const epoch = localToEpochSeconds(p.when, tz);
    if (!Number.isFinite(epoch)) continue;
    const rec = state[p.id] || {};
    const status = String(rec.status || p.status || 'pending');
    const postId = rec.post_id || p.post_id;
    const ahead = epoch - now;
    const late = -ahead; // ثواني بعد السلوت

    // ١) قبل السلوت: إنذار زي النسخة الأولى
    if (ahead > 0 && ahead <= windowMin * 60) {
      const ready = READY.has(status) || Boolean(postId) || p.publish_now === true;
      if (!ready) {
        alerts.push({ id: p.id, when: p.when, kind: p.kind || '?', status,
          note: `بعد ${Math.round(ahead / 60)} دقيقة`, workflow: workflowFor(p.kind) });
      }
      continue;
    }

    // ٢) بعد السلوت: فات وقته ولسه مش منشور
    if (ahead < 0 && late >= graceMin * 60) {
      if (DONE.has(status) || p.publish_now === true) continue;
      // «scheduled» على فيسبوك = ميتا هينشره في وقته، مش محتاج إنقاذ
      if (status === 'scheduled') continue;
      overdue.push({ id: p.id, when: p.when, kind: p.kind || '?', status,
        note: `فات من ${Math.round(late / 60)} دقيقة`, workflow: workflowFor(p.kind) });
    }
  }
  return { alerts, overdue };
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
  const inputs = { dry_run: 'false' };
  if (workflow === 'schedule-facebook-posts.yml') inputs.only = id;
  if (workflow === 'instagram-posts.yml') inputs.only = id;
  await api(`/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: DISPATCH_REF, inputs }),
  });
  return { workflow, inputs };
}

// بيقرا سجل الحالة من فرع الحالة نفسه (اللي الـworkflows بيكتبوا عليه)
export async function readStateFromBranch() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) return null;
  try {
    const j = await api(`/contents/${STATE_PATH}?ref=${encodeURIComponent(STATE_BRANCH)}`);
    const text = Buffer.from(j.content, 'base64').toString('utf8');
    const parsed = JSON.parse(text);
    return parsed.items || parsed.ids || parsed || {};
  } catch (e) {
    console.log(`مش قادر أقرا سجل الحالة من ${STATE_BRANCH}: ${e.message}`);
    return null;
  }
}

async function openIssue(title, body) {
  try {
    const issue = await api('/issues', {
      method: 'POST',
      body: JSON.stringify({ title, body }),
    });
    if (issue?.html_url) console.log(`ISSUE ${issue.html_url}`);
  } catch (e) {
    console.log(`فتح الـIssue فشل: ${e.message} — البلاغ في اللوج بس`);
  }
}

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function main() {
  const data = JSON.parse(readFileSync(FILE, 'utf8'));
  const posts = Array.isArray(data) ? data : data.posts || [];
  const tz = (Array.isArray(data) ? null : data.timezone) || 'Africa/Cairo';
  let state = {};
  if (existsSync(STATE)) {
    try {
      const j = JSON.parse(readFileSync(STATE, 'utf8'));
      state = j.items || j.ids || j || {};
    } catch { state = {}; }
  }

  const now = process.env.SLOT_NOW
    ? Math.floor(new Date(process.env.SLOT_NOW).getTime() / 1000)
    : Math.floor(Date.now() / 1000);

  const { alerts, overdue } = classify(posts, state, now, tz);
  const wantIssue = process.argv.includes('--issue');
  const lines = [];
  let exitCode = 0;

  if (alerts.length) {
    console.log(`ALERT ${alerts.length} سلوت في الخطر خلال ${WINDOW_MIN} دقيقة:`);
    for (const a of alerts) {
      const line = `${a.id} | ${a.when} | ${a.kind} | الحالة: ${a.status} | ${a.note}`;
      console.log('  ' + line);
      lines.push(line);
    }
    exitCode = 2;
  }

  const dispatchable = overdue.filter((o) => o.workflow);
  const manual = overdue.filter((o) => !o.workflow);

  if (dispatchable.length) {
    console.log(`LATE ${dispatchable.length} سلوت فات وقته ولسه مش منشور — بنبعت dispatch:`);
    const dispatched = [];
    for (const o of dispatchable) {
      const line = `${o.id} | ${o.when} | ${o.kind} | الحالة: ${o.status} | ${o.note}`;
      try {
        const d = await dispatchWorkflow(o.workflow, o.id);
        console.log(`  DISPATCH ${o.id} -> ${d.workflow} ${JSON.stringify(d.inputs)}`);
        dispatched.push({ ...o, ok: true });
      } catch (e) {
        console.log(`  DISPATCH_FAIL ${o.id} -> ${o.workflow}: ${e.message}`);
        dispatched.push({ ...o, ok: false, error: e.message });
      }
      lines.push(`فات: ${line}`);
    }

    if (dispatched.some((d) => d.ok)) {
      console.log(`بستنى ${RECHECK_SEC} ثانية وأعيد القراءة من ${STATE_BRANCH}...`);
      await sleep(RECHECK_SEC);
      const fresh = await readStateFromBranch();
      if (fresh) {
        const still = dispatched.filter((d) => {
          const rec = fresh[d.id] || {};
          const st = String(rec.status || 'pending');
          return d.ok && !DONE.has(st);
        });
        for (const d of dispatched) {
          const rec = fresh[d.id] || {};
          const st = String(rec.status || 'pending');
          console.log(`  RECHECK ${d.id}: ${st}${rec.post_id ? ' · ' + rec.post_id : ''}`);
          lines.push(`إعادة فحص ${d.id}: ${st}${rec.post_id ? ' · ' + rec.post_id : ''}`);
        }
        if (still.length) {
          exitCode = 3;
          const msg = `الحارس شغّل dispatch لـ${still.length} سلوت ولسه مش منشور بعد ${Math.round(RECHECK_SEC / 60)} دقايق: ` +
            still.map((s) => s.id).join('، ');
          console.log(`FAIL ${msg}`);
          lines.push(msg);
        } else {
          console.log('RESCUED: كل السلوتات اللي اتبعتلها dispatch اتسجلت published/scheduled');
        }
      } else {
        exitCode = 3;
        lines.push('مش قادر أتحقق من نتيجة الـdispatch (سجل الحالة مش مقروء)');
      }
    } else {
      exitCode = 3;
    }
  }

  if (manual.length) {
    console.log(`MANUAL ${manual.length} سلوت فات وقته ومش قابل للdispatch:`);
    for (const o of manual) {
      const line = `${o.id} | ${o.when} | ${o.kind} | الحالة: ${o.status} | ${o.note} — محتاج تدخل بشري`;
      console.log('  ' + line);
      lines.push(line);
    }
    if (!exitCode) exitCode = 2;
  }

  const out = process.env.GITHUB_OUTPUT;
  if (out) appendFileSync(out, `alerts<<EOF\n${lines.join('\n')}\nEOF\n`);

  if (lines.length && wantIssue) {
    await openIssue(
      `حارس السلوت: ${dispatchable.length ? 'dispatch تلقائي' : 'سلوت في الخطر'} — ${new Date(now * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      [
        'الحارس لقى سطور محتاجة تصرف:',
        '',
        '```',
        ...lines,
        '```',
        '',
        dispatchable.length
          ? 'اتبعث dispatch للـworkflow المسؤول، والنتيجة فوق في سطر RECHECK.'
          : 'مفيش dispatch ممكن له النوع ده — محتاج تدخل بشري.',
      ].join('\n'),
    );
  }

  if (!lines.length) console.log(`OK: مفيش سلوت في الخطر ولا سلوت فات وقته`);
  process.exit(exitCode);
}

// ------------------------------------------------------------------ اختبارات

function selfTest() {
  const tz = 'Africa/Cairo';
  const cases = [];
  const t = (name, ok) => cases.push([name, ok]);

  t('facebook: story/reel/photo/feed', ['story', 'reel', 'photo', 'feed'].every(
    (k) => workflowFor(k) === 'schedule-facebook-posts.yml'));
  t('instagram: ig_reel/ig_post/ig_card', ['ig_reel', 'ig_post', 'ig_card'].every(
    (k) => workflowFor(k) === 'instagram-posts.yml'));
  t('tiktok مش قابل للdispatch', workflowFor('tiktok') === null);
  t('نوع مجهول مش قابل للdispatch', workflowFor('podcast') === null);

  // سلوت فات من ٧ دقايق ولسه pending → لازم يتلقط كـoverdue مع الـworkflow الصح
  const now = Math.floor(Date.UTC(2026, 11, 31, 18, 0, 0) / 1000); // 20:00 القاهرة
  const posts = [
    { id: 'ig', when: '2026-12-31T19:45', kind: 'ig_reel', status: 'pending' },
    { id: 'fb', when: '2026-12-31T19:20', kind: 'photo', status: 'pending' },
    { id: 'done', when: '2026-12-31T19:00', kind: 'story', status: 'published' },
    { id: 'sched', when: '2026-12-31T19:00', kind: 'reel', status: 'scheduled' },
    { id: 'fresh', when: '2026-12-31T19:57', kind: 'reel', status: 'pending' },
    { id: 'tt', when: '2026-12-31T19:30', kind: 'tiktok', status: 'pending' },
  ];
  const r = classify(posts, {}, now, tz);
  const ids = r.overdue.map((o) => o.id).sort().join(',');
  t('السلوتات الفايتة: ig,fb,tt (والمجدول/المنشور/اللي لسه وقته لأ)', ids === 'fb,ig,tt');
  t('ig_reel → instagram-posts', r.overdue.find((o) => o.id === 'ig')?.workflow === 'instagram-posts.yml');
  t('photo → schedule-facebook-posts', r.overdue.find((o) => o.id === 'fb')?.workflow === 'schedule-facebook-posts.yml');
  t('tiktok من غير workflow (تدخل بشري)', r.overdue.find((o) => o.id === 'tt')?.workflow === null);
  t('مفيش alert لسلوت فات (الـalert للقبل بس)', r.alerts.length === 0);

  // إنذار قبل السلوت: سلوت بعد ١٠ دقايق ولسه pending
  const r2 = classify([{ id: 'soon', when: '2026-12-31T20:10', kind: 'reel', status: 'pending' }], {}, now, tz);
  t('قبل السلوت بـ١٠ دقايق → alert', r2.alerts.length === 1 && r2.alerts[0].id === 'soon');
  t('ومش overdue', r2.overdue.length === 0);

  // سلوت فات من دقيقتين بس (جوّه الـgrace) → مش overdue
  const r3 = classify([{ id: 'g', when: '2026-12-31T19:58', kind: 'reel', status: 'pending' }], {}, now, tz);
  t('فات دقيقتين (جوّه ٥ دقايق سماح) → مش overdue', r3.overdue.length === 0);

  // حالة scheduled في السجل بتوقف الإنقاذ حتى لو فات الوقت
  const r4 = classify([{ id: 's', when: '2026-12-31T19:00', kind: 'reel', status: 'pending' }],
    { s: { status: 'scheduled', post_id: '1' } }, now, tz);
  t('سجل الحالة scheduled → مش overdue', r4.overdue.length === 0);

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
