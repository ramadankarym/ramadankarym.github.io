#!/usr/bin/env node
// Queues one day's approved item into the repo, with no human in the loop.
//
// It commits the media file (if any) and then the schedule entry, in that
// order. The entry commit touches schedule/posts.json only, which is what makes
// the "Schedule Facebook Page posts" workflow run LIVE: the post is created on
// the Page straight away, scheduled for its "when", and its post_id is written
// back into schedule/posts.json by the workflow.
//
// Env:
//   GITHUB_TOKEN   fine-grained token with Contents: read/write on the repo
//   REPO           optional "owner/name", default ramadankarym/ramadankarym.github.io
//
// Usage:
//   node scripts/queue-post.mjs --id 2026-12-13-1600-page --when 2026-12-13T16:00 \
//     --caption-file /tmp/page_caption.txt --image /tmp/Page_card_1213.png
//   node scripts/queue-post.mjs --id 2026-12-13-2045-page-reel --when 2026-12-13T20:45 \
//     --caption-file /tmp/reel_caption.txt --video /tmp/reel.mp4 --kind reel
//
// Add --publish-now to publish immediately instead of scheduling (late item).
// Running it twice is harmless: an id already in the file is left alone.

import { readFileSync, existsSync } from 'node:fs';
import {compare} from '../tools/caption/approved.mjs';
import { basename, extname } from 'node:path';

const REPO = (process.env.REPO || 'ramadankarym/ramadankarym.github.io').trim();
const TOKEN = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();
const API = 'https://api.github.com';
const SCHEDULE = 'schedule/posts.json';
const IMAGE_DIR = 'schedule-images';
const VIDEO_DIR = 'schedule-videos';
const MAX_BYTES = 90 * 1024 * 1024;

function arg(name, fallback = '') {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : 'true';
}
const flag = (name) => process.argv.includes(`--${name}`);

const id = arg('id');
const when = arg('when');
const captionFile = arg('caption-file');
const image = arg('image');
const video = arg('video');
const kind = arg('kind', video ? 'reel' : 'photo');
const publishNow = flag('publish-now');

if (!TOKEN) fail('GITHUB_TOKEN is empty. Set it from the vault before running.');
if (!id) fail('--id is required');
if (!when) fail('--when is required (Cairo local time, YYYY-MM-DDTHH:mm)');
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) fail(`--when "${when}" must look like 2026-12-13T16:00`);
if (!captionFile || !existsSync(captionFile)) fail(`--caption-file not found: ${captionFile || '(missing)'}`);
if (!image && !video) fail('give --image (photo post) or --video (reel)');

const caption = readFileSync(captionFile, 'utf8').trim();
if (!caption) fail(`caption file is empty: ${captionFile}`);

/* بوابة قبل الجدولة (بند ٥٦): النص اللي بيتجدول لازم يطابق النص اللي اتراجع
   واتعتمد — بالبصمة (sha256)، مش بالشكل. «صلّي» و«اللهم صلّ» بيعدّوا لأنهم معتمدين
   كده؛ وأي فرق بعد الاعتماد (تشكيل أو كلمة أو ترتيب) بيوقف الطابور هنا، قبل أي API. */
const approvedSha = arg('approved-sha');
const manifestPath = arg('manifest');
let approvedText = '';
let approved = approvedSha;
if (!approved && manifestPath && existsSync(manifestPath)) {
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
  approved = m.caption_sha256 || (m.signoffs && m.signoffs.proofreader && m.signoffs.proofreader.caption_sha256) || '';
  const cf = m.caption_file;
  if (cf && existsSync(cf)) approvedText = readFileSync(cf, 'utf8').trim();
}
const gate = compare(caption, approved, approvedText);
if (!gate.ok) {
  fail(`الكابشن مش مطابق للنص المعتمد: ${gate.reason}` +
    (gate.diff ? `\n    ${gate.diff}` : '') +
    `\n    المعتمد: ${approved ? approved.slice(0, 16) + '…' : '(مفيش)'} · المجدول: ${gate.actual.slice(0, 16)}…` +
    '\n    مرّر --manifest بمانيفست الباقة المعتمد أو --approved-sha ببصمة النص المراجَع.');
}

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

async function api(path, init = {}) {
  const res = await fetch(`${API}/repos/${REPO}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!res.ok) {
    const e = body.message || `HTTP ${res.status}`;
    const hint = /workflow/i.test(e) ? ' (the token needs Workflows: read/write for .github/workflows/ changes)' : '';
    const err = new Error(`${init.method || 'GET'} ${path}: ${e}${hint}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

async function getFile(path, ref = 'main') {
  try {
    return await api(`/contents/${encodeURI(path)}?ref=${ref}`);
  } catch (e) {
    if (e.status === 404 || /HTTP 404|Not Found/.test(e.message)) return null;
    throw e;
  }
}

async function putFile(path, bytes, message) {
  const body = {
    message,
    content: Buffer.from(bytes).toString('base64'),
    branch: 'main',
  };
  const existing = await getFile(path);
  if (existing && existing.sha) body.sha = existing.sha;
  return api(`/contents/${encodeURI(path)}`, { method: 'PUT', body: JSON.stringify(body) });
}

async function main() {
  const sched = await getFile(SCHEDULE);
  if (!sched) fail(`${SCHEDULE} not found on main`);
  const data = JSON.parse(Buffer.from(sched.content, 'base64').toString('utf8'));
  const posts = Array.isArray(data.posts) ? data.posts : [];

  if (posts.some((p) => p && p.id === id)) {
    console.log(`Entry "${id}" is already in ${SCHEDULE}. Nothing to do.`);
    return;
  }

  let imagePath = null;
  let videoPath = null;

  if (image) {
    if (!existsSync(image)) fail(`image not found: ${image}`);
    const name = basename(image);
    imagePath = `${IMAGE_DIR}/${name}`;
    const bytes = readFileSync(image);
    await putFile(imagePath, bytes, `queue: ${id} image`);
    console.log(`committed ${imagePath} (${bytes.length} bytes)`);
  }

  if (video) {
    if (!existsSync(video)) fail(`video not found: ${video}`);
    const bytes = readFileSync(video);
    if (bytes.length > MAX_BYTES) fail(`video is ${(bytes.length / 1048576).toFixed(1)} MB, over the ${MAX_BYTES / 1048576} MB guard`);
    const name = basename(video);
    videoPath = `${VIDEO_DIR}/${name}`;
    await putFile(videoPath, bytes, `queue: ${id} video`);
    console.log(`committed ${videoPath} (${bytes.length} bytes)`);
  }

  const entry = { id, when, kind, status: 'pending', post_id: null };
  if (kind === 'reel') {
    entry.description = caption;
    entry.video = videoPath;
  } else {
    entry.text = caption;
    if (imagePath) entry.image = imagePath;
  }
  if (publishNow) entry.publish_now = true;
  // The channel sends only entries marked `telegram`; a card without it is dropped in
  // silence (five days went by that way). Every card the queue builds carries the flag,
  // so the warning in post-to-telegram.mjs stays a safety net, not the cure.
  if (kind === 'photo' && /-card/.test(id)) entry.telegram = true;
  posts.push(entry);

  const next = JSON.stringify({ ...data, posts }, null, 1) + '\n';
  const res = await putFile(SCHEDULE, Buffer.from(next, 'utf8'), `queue: ${id}`);
  const url = res?.commit?.html_url || `https://github.com/${REPO}/commits/main`;
  console.log(`queued ${id} for ${when} (${kind}${publishNow ? ', publish now' : ''})`);
  console.log(`entry commit: ${url}`);
  console.log('The schedule workflow starts on this push and runs LIVE.');
}

main().catch((e) => fail(e.message));
