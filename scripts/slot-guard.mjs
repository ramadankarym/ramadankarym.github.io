#!/usr/bin/env node
// حارس السلوت: قبل كل سلوت بـ٢٠ دقيقة، لو السطر لسه مش مجدول ولا منشور → إنذار.
// القرار: Main ٢٩ ديسمبر ٢٠٢٦ ٨:٠٦ م — «السلوت ميفوتش من غير ما أعرف قبلها».
// بيقرا schedule/posts.json + حالة الـids من schedule/post_ids_state.json (اللي
// بيتم دمجها من فرع state/post-ids قبل التشغيل).
// مخرجات: سطر ALERT لكل سلوت في الخطر، وexit 2 لو فيه إنذار، 0 لو كله تمام.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';

const WINDOW_MIN = Number(process.env.SLOT_WINDOW_MIN || 20);
const FILE = 'schedule/posts.json';
const STATE = 'schedule/post_ids_state.json';
const OK = new Set(['scheduled', 'published', 'canceled', 'example']);

function localToEpochSeconds(local, tz) {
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

const now = process.env.SLOT_NOW ? Math.floor(new Date(process.env.SLOT_NOW).getTime() / 1000) : Math.floor(Date.now() / 1000);
const alerts = [];
for (const p of posts) {
  const epoch = localToEpochSeconds(p.when, tz);
  if (!Number.isFinite(epoch)) continue;
  const ahead = epoch - now;
  if (ahead <= 0 || ahead > WINDOW_MIN * 60) continue;
  const rec = state[p.id] || {};
  const status = String(rec.status || p.status || 'pending');
  const postId = rec.post_id || p.post_id;
  const ready = OK.has(status) || Boolean(postId) || p.publish_now === true;
  if (!ready) {
    alerts.push(`${p.id} | ${p.when} | ${p.kind || '?'} | الحالة: ${status} | بعد ${Math.round(ahead / 60)} دقيقة`);
  }
}
const out = process.env.GITHUB_OUTPUT;
if (out) appendFileSync(out, `alerts<<EOF\n${alerts.join('\n')}\nEOF\n`);
if (alerts.length) {
  console.log(`ALERT ${alerts.length} سلوت في الخطر:`);
  for (const a of alerts) console.log('  ' + a);
  if (process.argv.includes('--issue')) await openIssue(alerts);
  process.exit(2);
}
console.log(`OK: مفيش سلوت في الخطر خلال ${WINDOW_MIN} دقيقة`);

async function openIssue(list) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) { console.log('مفيش توكن/ريبو — الإنذار طبع في اللوج بس'); return; }
  const body = [
    'الحارس لقى سلوت على بُعد ٢٠ دقيقة أو أقل ولسه مش مجدول ولا منشور:',
    '',
    '```',
    ...list,
    '```',
    '',
    'الخطوة: افتح schedule/posts.json على main، تأكد من السطر، وشغّل schedule-facebook-posts بـ dry_run=false.',
    'ولو السطر عليه publish_now: true هينشر فورًا مهما كان التأخير.',
  ].join('\n');
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: `سلوت في الخطر — ${new Date().toISOString().slice(0, 16)}Z`,
      body,
    }),
  });
  if (res.ok) {
    const j = await res.json();
    console.log('ISSUE ' + j.html_url);
  } else {
    console.log('تعذر فتح Issue: HTTP ' + res.status + ' ' + (await res.text()).slice(0, 200));
  }
}
