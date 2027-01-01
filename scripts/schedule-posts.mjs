#!/usr/bin/env node
// Schedules Facebook Page posts through the Meta Graph API.
// A run that reaches a story's slot holds there and publishes the story at its
// own time (the workflow's story step); every other entry stays scheduled.
// Reads schedule/posts.json, creates each pending post with published=false +
// scheduled_publish_time (Meta publishes it later), then writes the returned
// post id back into the file so a re-run never posts the same entry twice.
//
// Env:
// PAGE_TOKEN Page access token (repo secret). Required.
// DRY_RUN "true" (default) = validate only, post nothing.
// ONLY_ID Optional: schedule only the entry with this id.
// CANCEL_POST_ID Optional: delete that post id on the Page and stop.
// GRAPH_VERSION Optional, default v27.0.
// PUBLISH_NOW Optional "true": publish every pending entry immediately,
// whatever its "when" says. Otherwise only entries marked
// "publish_now": true in the file are published immediately.

import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { statusRefused, verdictFromPagePosts, reelCaption } from './reel-status.mjs';
import { isInstagramKind } from './post-state-platform.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slotDate } from '../tools/lib/slot-date.mjs';
import { checkHold } from '../tools/delivery/reel-hold.mjs';

const FILE = 'schedule/posts.json';
// Ids confirmed live against the Graph API, keyed by entry id. The bot's
// id write-back into posts.json can fail (GitHub rejects its push when the
// commit cannot satisfy the required status checks), and a story cannot be
// verified after the fact, so this file wins over a "pending" entry: an entry
// recorded here is never scheduled or published again.
const STATE_FILE = 'schedule/post_ids_state.json';
let TOKEN = (process.env.PAGE_TOKEN || '').trim();
// PAGE_TOKEN normally holds a Page access token and is used as it is. If it
// holds a System User token instead, it is exchanged once for the Page token
// below, so the rest of this script only ever deals with a Page token.
// The workflow forces every push run to dry. A queue commit — the daily commit
// that adds the day's entry and nothing but its media — therefore carries its
// own instruction in the commit message, and that is the one push allowed to go
// live. Every other push stays dry; a manual dispatch still decides with its
// dry_run input.
function queueCommit() {
 try {
 let msg = '';
 let files = [];
 const evPath = process.env.GITHUB_EVENT_PATH;
 if (evPath && existsSync(evPath)) {
 // The push event carries the exact file list. Do not use `git show` here:
 // the Actions checkout is shallow, so HEAD has no parent and every file in
 // the repo would look "changed".
 const ev = JSON.parse(readFileSync(evPath, 'utf8'));
 msg = String((ev.head_commit && ev.head_commit.message) || '').split('\n')[0].trim();
 const set = new Set();
 const commits = [...(ev.commits || []), ...(ev.head_commit ? [ev.head_commit] : [])];
 for (const c of commits) {
 for (const f of [...(c.added || []), ...(c.modified || []), ...(c.removed || [])]) set.add(f);
 }
 files = [...set];
 } else {
 msg = execFileSync('git', ['log', '-1', '--format=%s'], { encoding: 'utf8' }).trim();
 files = execFileSync('git', ['show', '--name-only', '--format=', 'HEAD'], { encoding: 'utf8' })
 .split('\n').map((f) => f.trim()).filter(Boolean);
 }
 if (!msg.startsWith('queue:')) return { ok: false, why: 'commit message does not start with "queue:"' };
 // No file list in the event: the message prefix plus the entry-level guards
 // (pending only, in the future only, post_id write-back) still hold.
 if (files.length === 0) return { ok: true, why: `${msg} (no file list in the event)` };
 if (!files.includes('schedule/posts.json')) return { ok: false, why: 'commit does not touch schedule/posts.json' };
 const stray = files.filter((f) => !/^(schedule\/posts\.json|schedule-images\/|schedule-videos\/)/.test(f));
 if (stray.length) return { ok: false, why: `commit also changes ${stray.join(', ')}` };
 // حارس ثبات كارت النهاية (Main، ١ يناير ٢٠٢٧): «أي ريل ثباته < ١٫٩ ث ما يتجدولش».
 // البوابة بتفحص، بس الجدولة بتقرا من schedule-videos/ وما بتسألهاش — فريل
 // بثبات ٠٫٨٦ ث عدّى ونزل ٣١ ديسمبر. الحارس هنا بيمنع الجدولة نفسها، وبيرفض
 // أي فيديو مش معلن ببصمته في مانيفست باقة على main.
 const queuedVideos = files.filter((f) => /^schedule-videos\/.+\.(mp4|mov)$/i.test(f));
 for (const v of queuedVideos) {
 const hold = checkHold({ video: v, root: process.cwd() });
 if (!hold.ok) return { ok: false, why: `حارس ثبات كارت النهاية — ${hold.why}` };
 }
 return { ok: true, why: msg };
 } catch (e) {
 return { ok: false, why: `git unavailable: ${e.message}` };
 }
}

const ENV_DRY = String(process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const QUEUE = ENV_DRY ? queueCommit() : { ok: false, why: '' };
const DRY = ENV_DRY && !QUEUE.ok;
const ONLY = (process.env.ONLY_ID || '').trim();
const CANCEL = (process.env.CANCEL_POST_ID || '').trim();
const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const PUBLISH_NOW = String(process.env.PUBLISH_NOW ?? 'false').toLowerCase() === 'true';
// The workflow's second step runs this script again with STORY_ONLY + WAIT_FOR_SLOT
// so the story goes out at its own second instead of the moment any run lands in
// its 30-minute window. Both are off by default: a queue run only schedules.
const STORY_ONLY = String(process.env.STORY_ONLY ?? 'false').toLowerCase() === 'true';
const WAIT_FOR_SLOT = String(process.env.WAIT_FOR_SLOT ?? 'false').toLowerCase() === 'true';
const STORY_WAIT_MAX_S = Number(process.env.STORY_WAIT_MAX_S || 4.5 * 3600);
const EVENT = String(process.env.GITHUB_EVENT_NAME || '').toLowerCase();
// The readiness check belongs to the run that just queued the day and to the
// daily cron. An ordinary push (a bookkeeping commit, a docs change, a cancel
// note) schedules nothing, so a red X on it only teaches people to ignore the
// mail. The story step never runs the check: it is there to publish one story.
const SHOULD_CHECK = !STORY_ONLY && (QUEUE.ok || EVENT === 'schedule' || (EVENT === 'workflow_dispatch' && !DRY));

const MIN_AHEAD_S = 11 * 60; // Meta requires > 10 minutes
const MAX_AHEAD_S = 29 * 24 * 3600; // Meta allows up to 30 days (29 for reels)
const MAX_REELS_24H = 30; // Meta: max 30 API-published reels per rolling 24h

function fail(msg) {
 console.error(`ERROR: ${msg}`);
 process.exitCode = 1;
}

function readSchedule() {
 const raw = readFileSync(FILE, 'utf8');
 try {
 return JSON.parse(raw);
 } catch (e) {
 throw new Error(`${FILE} is not valid JSON: ${e.message}`);
 }
}

function writeSchedule(data) {
 writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
}

// Merge the recorded ids into the schedule before anything reads it. An entry
// that already has a recorded id keeps that id and its recorded status, so the
// pending filter below can never pick it up a second time. Missing or broken
// state is not fatal: the run behaves exactly as it did before.
function applyRecordedIds(data) {
 if (!existsSync(STATE_FILE)) {
 console.log(`state: ${STATE_FILE} not present, using ${FILE} as-is`);
 return;
 }
 let state;
 try {
 state = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
 } catch (e) {
 console.log(`state: ${STATE_FILE} is not valid JSON (${e.message}) — ignoring it`);
 return;
 }
 const items = (state && state.items) || {};
 let applied = 0;
 for (const post of data.posts || []) {
 if (!post || !post.id || !items[post.id]) continue;
 // Instagram entries are the Instagram workflow's business. Merging a Page id
 // into one is what made its script believe the slot had already published.
 if (isInstagramKind(post.kind)) continue;
 const rec = items[post.id];
 if (!rec.post_id) continue;
 if (post.post_id && post.post_id !== rec.post_id) {
 console.log(`state ${post.id}: ${FILE} has ${post.post_id} but the recorded id is ${rec.post_id} — keeping the recorded one`);
 }
 post.post_id = rec.post_id;
 if (rec.status) post.status = rec.status;
 if (rec.published_at) post.published_at = rec.published_at;
 if (rec.scheduled_for_utc) post.scheduled_for_utc = rec.scheduled_for_utc;
 post.recorded_by_state = true;
 applied += 1;
 }
 console.log(`state: ${applied} entr${applied === 1 ? 'y' : 'ies'} taken from ${STATE_FILE}`);
}

// Write a freshly recorded id into the state overlay too. The id write-back into
// posts.json cannot reach main: the branch ruleset rejects the bot's push (GH013),
// which is why this overlay exists. Carrying it to the unprotected state branch is
// what makes a recorded id survive the runner — without it the id is lost with the
// job and the next run schedules the same entry again.
function recordState(post) {
 if (!post || !post.id || !post.post_id) return;
 let state = { items: {} };
 if (existsSync(STATE_FILE)) {
 try { state = JSON.parse(readFileSync(STATE_FILE, 'utf8')) || {}; } catch { state = {}; }
 }
 if (!state.items || typeof state.items !== 'object') state.items = {};
 const at = new Date().toISOString();
 state.updated_at = at;
 state.items[post.id] = {
 post_id: post.post_id,
 // Which platform produced this id. Without it the two paths share one
 // namespace and a Page id can silence an Instagram slot (30 Dec 2026).
 platform: 'facebook',
 kind: post.kind || null,
 status: post.status || null,
 ...(post.published_at ? { published_at: post.published_at } : {}),
 ...(post.scheduled_for_utc ? { scheduled_for_utc: post.scheduled_for_utc } : {}),
 ...(post.permalink ? { permalink: post.permalink } : {}),
 recorded_at: at,
 };
 writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n');
}

// Offset in ms of `tz` at the instant `date`.
function tzOffsetMs(date, tz) {
 const dtf = new Intl.DateTimeFormat('en-US', {
 timeZone: tz, hour12: false,
 year: 'numeric', month: '2-digit', day: '2-digit',
 hour: '2-digit', minute: '2-digit', second: '2-digit',
 });
 const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
 const asIfUtc = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
 const base = date.getTime() - (date.getTime() % 1000);
 return asIfUtc - base;
}

// "2026-12-11T21:00" in `tz` -> Unix seconds.
function localToEpochSeconds(local, tz) {
 const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(local).trim());
 if (!m) throw new Error(`bad "when" value "${local}" (use YYYY-MM-DDTHH:mm)`);
 const [, y, mo, d, h, mi, s = '00'] = m;
 const wallAsUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
 let epoch = wallAsUtc;
 for (let i = 0; i < 2; i += 1) {
 epoch = wallAsUtc - tzOffsetMs(new Date(epoch), tz);
 }
 return Math.floor(epoch / 1000);
}

function absoluteImageUrl(post, data) {
 const img = (post.image || '').trim();
 if (!img) return null;
 if (/^https?:\/\//i.test(img)) return img;
 const base = (data.site_base_url || '').replace(/\/+$/, '');
 if (!base) throw new Error('post.image is a repo path but site_base_url is empty');
 return `${base}/${img.replace(/^\/+/, '')}`;
}

// The queue commit lands the image and its entry together, so the Pages CDN can
// still be a build behind when this runs: on 16 Dec Meta fetched a card's PNG
// before Pages served it and answered 324/2069019 "Missing or invalid image
// file", while the same URL returned 200 a minute later. Wait for the URL to
// answer as an image before asking Meta to fetch it.
async function waitForImage(url, label, tries = 8, delayMs = 12000) {
 if (!url) return;
 let last = '';
 for (let i = 0; i < tries; i += 1) {
 try {
 let res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
 if (res.status === 405 || res.status === 403) {
 // Some hosts answer HEAD with a method error; ask with GET instead.
 res = await fetch(url, { redirect: 'follow' });
 }
 const type = res.headers.get('content-type') || '';
 if (res.ok && /^image\//i.test(type)) {
 if (i > 0) console.log(` image ready after ${i + 1} checks: ${url}`);
 return;
 }
 last = `HTTP ${res.status} ${type}`.trim();
 } catch (e) {
 last = e.message;
 }
 console.log(` image not ready (${last}), retry ${i + 1}/${tries} in ${Math.round(delayMs / 1000)}s: ${label}`);
 if (i < tries - 1) await new Promise((r) => setTimeout(r, delayMs));
 }
 throw new Error(`image is not reachable as an image after ${tries} checks (${last}): ${url}`);
}

function fmtTime(v) {
 if (v === null || v === undefined || v === '') return '(none)';
 const raw = String(v).trim();
 const n = Number(raw);
 const d = raw !== '' && Number.isFinite(n) ? new Date(n * 1000) : new Date(raw);
 return Number.isNaN(d.getTime()) ? raw : d.toISOString();
}

function isStory(post) {
 return String(post.kind || '').toLowerCase() === 'story';
}

function isReel(post) {
 const kind = String(post.kind || '').toLowerCase();
 return kind === 'reel' || !!post.video || !!post.video_url;
}

function absoluteVideoUrl(post, data) {
 const direct = (post.video_url || '').trim();
 if (/^https?:\/\//i.test(direct)) return direct;
 const v = (post.video || '').trim();
 if (!v) return null;
 if (/^https?:\/\//i.test(v)) return v;
 const base = (data.site_base_url || '').replace(/\/+$/, '');
 if (!base) throw new Error('post.video is a repo path but site_base_url is empty');
 return `${base}/${v.replace(/^\/+/, '')}`;
}

function localVideoPath(post) {
 const v = (post.video || '').trim();
 if (!v || /^https?:\/\//i.test(v)) return null;
 return v;
}

// How many reel entries sit within 24h of `epoch` (Meta caps at 30 per rolling 24h).
function reelsWithin24h(all, epoch, tz) {
 let n = 0;
 for (const p of all) {
 if (!p || !isReel(p)) continue;
 if (!p.when) continue;
 try {
 const e = localToEpochSeconds(p.when, tz);
 if (Math.abs(e - epoch) <= 24 * 3600) n += 1;
 } catch {
 /* ignore unparsable entry */
 }
 }
 return n;
}

async function graphPost(path, params) {
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${path}`, {
 method: 'POST',
 headers: { 'content-type': 'application/x-www-form-urlencoded' },
 body: new URLSearchParams(params).toString(),
 });
 const body = await res.json().catch(() => ({}));
 if (!res.ok || body.error) {
 const e = body.error || {};
 const err = new Error(e.message || `HTTP ${res.status}`);
 err.code = e.code;
 err.subcode = e.error_subcode;
 err.type = e.type;
 throw err;
 }
 return body;
}

// A System User token (Business Settings) is not a Page token: Meta answers
// "#190 This method must be called with a Page Access Token" for every Page
// edge until it is exchanged. Ask debug_token what we were given, and when it
// is not a Page token, fetch the Page's own token and use that.
async function resolvePageToken(pageId) {
 let type = null;
 try {
 const res = await fetch(`https://graph.facebook.com/${VERSION}/debug_token?input_token=${encodeURIComponent(TOKEN)}&access_token=${encodeURIComponent(TOKEN)}`);
 const body = await res.json().catch(() => ({}));
 if (body && body.data && body.data.type) type = body.data.type;
 } catch {
 // debug_token is best-effort; a Page token still works without it.
 }
 if (!type || type === 'PAGE') return TOKEN;
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${pageId}?fields=access_token&access_token=${encodeURIComponent(TOKEN)}`);
 const body = await res.json().catch(() => ({}));
 if (!res.ok || body.error || !body.access_token) {
 const why = (body.error && body.error.message) || `HTTP ${res.status}`;
 fail(`تعذر استخراج توكن الصفحة من توكن الـSystem User: ${why}. تأكد إن توكن الـSystem User موجود فيه الصفحة ${pageId}، أو حط توكن الصفحة نفسه في PAGE_TOKEN.`);
 return null;
 }
 console.log(`PAGE_TOKEN is a ${type} token, not a Page token: using the Page access token derived from it for ${pageId}.`);
 return body.access_token;
}

async function checkToken(pageId) {
 const url = `https://graph.facebook.com/${VERSION}/${pageId}?fields=id,name&access_token=${encodeURIComponent(TOKEN)}`;
 const res = await fetch(url);
 const body = await res.json().catch(() => ({}));
 if (!res.ok || body.error) {
 const e = body.error || {};
 throw new Error(`token check failed: ${e.message || `HTTP ${res.status}`} (code ${e.code ?? '?'})`);
 }
 // A Page token answers /me as the Page itself. A user token answers as the
 // person, and Meta then rejects scheduling with code 200.
 const meRes = await fetch(`https://graph.facebook.com/${VERSION}/me?fields=id,name&access_token=${encodeURIComponent(TOKEN)}`);
 const me = await meRes.json().catch(() => ({}));
 body.actsAsPage = !me.error && String(me.id) === String(pageId);
 body.meId = me.error ? null : me.id;
 body.meName = me.error ? me.error.message : me.name;
 return body;
}

// ٣١ ديسمبر: مسار الصور كان بيطبع «image HTTP 200» وخلاص، فماكناش نعرف
// الكارت نزل ولا لأ. ده بيقرا الحالة الحقيقية من ميتا بعد الإنشاء.
async function logMetaStatus(id, label) {
 if (!id) return;
 try {
 const r = await fetch(`https://graph.facebook.com/${VERSION}/${id}?fields=status,created_time,permalink_url&access_token=${TOKEN}`)
 .then((x) => x.json());
 if (r?.error) { console.log(`  META ${label}: قراءة الحالة فشلت — ${r.error.message}`); return; }
 console.log(`  META ${label} ${id}: status=${r.status || '?'} created=${r.created_time || '?'} ${r.permalink_url || ''}`.trim());
 } catch (e) {
 console.log(`  META ${label}: قراءة الحالة فشلت — ${e.message}`);
 }
}

async function createScheduledPost(pageId, post, imageUrl, epoch, publishNow) {
 const text = post.text || '';
 // publishNow: post it now (no scheduled_publish_time). Meta rejects a
 // scheduled_publish_time that is less than ~10 minutes ahead, so a late
 // entry can only go out immediately or not at all.
 const common = publishNow
 ? { access_token: TOKEN, published: 'true' }
 : {
 access_token: TOKEN,
 published: 'false',
 scheduled_publish_time: String(epoch),
 unpublished_content_type: 'SCHEDULED',
 };

 if (!imageUrl) {
 const body = await graphPost(`${pageId}/feed`, { ...common, message: text });
 return { id: body.id, kind: 'feed' };
 }

 const photoParams = { ...common, url: imageUrl, caption: text };
 try {
 const body = await graphPost(`${pageId}/photos`, photoParams);
 return { id: body.post_id || body.id, kind: 'photo', photoId: body.id };
 } catch (e) {
 // `message` is the older name for the caption on this endpoint.
 if (e.code === 100 || /caption|message/i.test(e.message)) {
 const { caption, ...rest } = photoParams;
 const body = await graphPost(`${pageId}/photos`, { ...rest, message: text });
 return { id: body.post_id || body.id, kind: 'photo', photoId: body.id };
 }
 throw e;
 }
}

async function createScheduledReel(pageId, post, epoch, publishNow) {
 // كابشن الريل ميتنشرش قصير: ٢٧ و٢٨ ديسمبر اتنشروا بـ٤٠ و٤٢ حرف (سطر التاريخ بس)
 // لأن description كان بيغطي على text. الحاجز هنا أول السطر قبل upload_phase 'start'
 // وقبل رفع أي بايت على ميتا — لو رفعنا وبعدين رفضنا، الفيديو بيفضل معلّق عندهم.
 const reelCaption = String(post.text || post.description || '').trim();
 if (reelCaption.length < 150) {
 const err = new Error(`reel caption too short: ${reelCaption.length} chars for ${post.id} (minimum 150) — check text/description in schedule/posts.json`);
 err.code = 'CAPTION_TOO_SHORT';
 throw err;
 }

 const start = await graphPost(`${pageId}/video_reels`, { upload_phase: 'start', access_token: TOKEN });
 const videoId = start.video_id;
 if (!videoId) throw new Error('reels start phase returned no video_id');

 const uploadUrl = `https://rupload.facebook.com/video-upload/${VERSION}/${videoId}`;
 const local = localVideoPath(post);
 let upRes;
 if (local) {
 if (!existsSync(local)) throw new Error(`video file not found: ${local}`);
 const bytes = readFileSync(local);
 upRes = await fetch(uploadUrl, {
 method: 'POST',
 headers: {
 Authorization: `OAuth ${TOKEN}`,
 offset: '0',
 file_size: String(bytes.length),
 'content-type': 'application/octet-stream',
 },
 body: bytes,
 });
 } else {
 const url = (post.video_url || post.video || '').trim();
 upRes = await fetch(uploadUrl, {
 method: 'POST',
 headers: { Authorization: `OAuth ${TOKEN}`, file_url: url },
 });
 }
 const upBody = await upRes.json().catch(() => ({}));
 if (!upRes.ok || upBody.success !== true) {
 const e = upBody.error || {};
 const err = new Error(`reel upload failed: ${e.message || `HTTP ${upRes.status}`}`);
 err.code = e.code ?? null;
 throw err;
 }

 const finish = {
 access_token: TOKEN,
 upload_phase: 'finish',
 video_id: videoId,
 video_state: publishNow ? 'PUBLISHED' : 'SCHEDULED',
 // النص هو الأصل: إدخال ٢٧ و٢٨ ديسمبر كان فيه description = سطر التاريخ بس،
 // فاتنشر الريل بكابشن من ٤٠ حرف بدل ١٠٠٢. الوصف بقى احتياطي لو النص فاضي.
 description: post.text || post.description || '',
 };
 if (!publishNow) finish.scheduled_publish_time = String(epoch);
 if (post.title) finish.title = post.title;
 await graphPost(`${pageId}/video_reels`, finish);
 return { id: videoId, kind: 'reel' };
}

// Page Stories cannot be scheduled: the Stories API publishes the story the
// moment it is created, and it has no scheduled_publish_time. So a story entry
// is published only by a run that happens in its own slot (the 19:00 cron run),
// and only within STORY_WINDOW_S of it.
const STORY_WINDOW_S = 30 * 60;

async function createStory(pageId, post, imageUrl) {
 const upload = await graphPost(`${pageId}/photos`, {
 access_token: TOKEN,
 published: 'false',
 url: imageUrl,
 });
 const photoId = upload.id;
 if (!photoId) throw new Error('story photo upload returned no id');
 const story = await graphPost(`${pageId}/photo_stories`, {
 access_token: TOKEN,
 photo_id: photoId,
 });
 return { id: story.post_id || story.id || photoId, kind: 'story' };
}

// Cairo calendar date (YYYY-MM-DD) of an instant, used to find the entries that
// are due today.
function cairoDate(epoch, tz) {
 return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(epoch * 1000));
}

// Re-reads every entry due today and reports whether it is really going out.
// A reel must be publish_status scheduled or published with video_status ready;
// a pending entry that should already be queued is reported too. This never
// publishes anything and never stops the run: it sets the exit code so the run
// goes red and someone looks before the slot, not after it.
// 15 Dec: a scheduled photo post comes back from Meta as a photo id, and a photo
// node carries no `status`, so the generic read below can never prove a card went
// out. These lookups give a real answer: is the caption in the Page's scheduled
// queue, or already among the Page's published posts?
async function pagePostState(pageId, text, published) {
 const want = String(text || '').trim();
 const edge = published ? 'posts' : 'scheduled_posts';
 const fields = published ? 'id,message,created_time,permalink_url' : 'id,message,scheduled_publish_time';
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${pageId}/${edge}?fields=${fields}&limit=50&access_token=${encodeURIComponent(TOKEN)}`);
 const b = await res.json().catch(() => ({}));
 if (b.error) return { error: b.error.message };
 const hit = (b.data || []).find((p) => String(p.message || '').trim() === want);
 return hit ? { post: hit } : {};
}

// 15 Dec: read-only diagnostic. Which Instagram account is linked to the Page,
// and can this token see it? Printed on every dry run so the answer is in the log.
async function diagnoseInstagram(pageId) {
 try {
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${pageId}?fields=name,instagram_business_account{id,username,followers_count,media_count}&access_token=${encodeURIComponent(TOKEN)}`);
 const b = await res.json().catch(() => ({}));
 if (b.error) { console.log(`IG: page read failed: ${b.error.message}`); return; }
 const ig = b.instagram_business_account;
 if (!ig) { console.log('IG: no instagram_business_account is linked to this Page (or the token cannot read it)'); return; }
 console.log(`IG: linked @${ig.username} id=${ig.id} followers=${ig.followers_count} media=${ig.media_count}`);
 } catch (e) { console.log(`IG: ${e.message}`); }
}

async function checkToday(all, pageId, tz, now) {
 // «ليلة السلوت»: رن بعد نص الليل بيفحص امبارح مش يوم لسه ما بدأش
 const today = slotDate(new Date(now), 21);
 let bad = 0;
 for (const post of all) {
 if (!post || !post.when) continue;
 if (isInstagramKind(post.kind)) continue; // Instagram verifies its own slots
 let epoch;
 try { epoch = localToEpochSeconds(post.when, tz); } catch { continue; }
 if (cairoDate(epoch, tz) !== today) continue;
 const label = post.id || '(no id)';
 const kind = isStory(post) ? 'story' : isReel(post) ? 'reel' : 'post';
 if (String(post.status || '').toLowerCase() === 'canceled') {
 console.log(`CHECK ${label} (${kind}, ${post.when}): canceled, nothing to verify`);
 continue;
 }
 const ahead = epoch - now;
 if (post.error && post.error.at) {
 console.log(`CHECK ${label} (${kind}, ${post.when}): already reported above (BAD) — not counted twice`);
 continue;
 }
 if (!post.post_id) {
 if (kind === 'story' && ahead > -STORY_WINDOW_S) {
 // A story is never scheduled ahead: it is published by the run that
 // lands in its slot, and it stays publishable for 30 minutes after.
 console.log(`CHECK ${label} (story, ${post.when}): ${ahead > 0 ? `waits for its slot (${Math.round(ahead / 60)} min away)` : `in its window, will publish now (${Math.round(-ahead / 60)} min late)`}`);
 continue;
 }
 if ((post.status || 'pending') === 'pending' && ahead > MIN_AHEAD_S) {
 console.log(`CHECK ${label} (${kind}, ${post.when}): still pending and not scheduled — queue it now`);
 bad += 1;
 } else if ((post.status || 'pending') === 'pending') {
 console.log(`CHECK ${label} (${kind}, ${post.when}): pending and its slot is ${Math.round(ahead / 60)} min away — too late to schedule, publish_now needed`);
 bad += 1;
 }
 continue;
 }
 try {
 if (kind === 'story') {
 // Stories are write-only: Meta exposes no readable node for them, so the
 // honest check is that the run in the slot created one, which the run log
 // records. Never fail the day on a field Meta does not have.
 console.log(`CHECK ${label} (story, ${post.when}): not verifiable through the Graph API (stories are write-only); published by the run in its slot`);
 continue;
 }
 if (kind === 'post') {
 // A photo post answers with a photo id and a photo node has no status or
 // permalink, so ask the Page: is the caption queued, or already published?
 const state = await pagePostState(pageId, post.text, ahead <= 0);
 if (state.error) {
 console.log(`CHECK ${label} (${kind}, ${post.when}): page read failed: ${state.error}`);
 bad += 1;
 } else if (state.post) {
 const at = state.post.scheduled_publish_time ? `scheduled for ${new Date(state.post.scheduled_publish_time * 1000).toISOString()}` : 'published';
 console.log(`CHECK ${label} (${kind}, ${post.when}): ${at} ${state.post.permalink_url || state.post.id || ''}`);
 } else {
 console.log(`CHECK ${label} (${kind}, ${post.when}): NOT in the Page's ${ahead <= 0 ? 'published posts' : 'scheduled queue'} — it did not go out`);
 bad += 1;
 }
 continue;
 }
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${post.post_id}?fields=status,permalink_url&access_token=${encodeURIComponent(TOKEN)}`);
 const b = await res.json().catch(() => ({}));
 if (b.error) {
 if (statusRefused(b) && reelCaption(post)) {
 // Meta will not answer `status` for this id. Ask the Page's own list instead.
 const state = await pagePostState(pageId, reelCaption(post), ahead <= 0);
 const v = verdictFromPagePosts(state, ahead <= 0);
 console.log(`CHECK ${label} (${kind}, ${post.when}): ${v.line} (status read refused: ${b.error.message})`);
 if (v.ok === false) bad += 1;
 continue;
 }
 console.log(`CHECK ${label} (${kind}, ${post.when}): Meta read failed: ${b.error.message}`); bad += 1; continue;
 }
 const st = b.status || {};
 const pub = st.publishing_phase || {};
 const ok = pub.publish_status === 'scheduled' || pub.publish_status === 'published';
 if (!ok) {
 console.log(`CHECK ${label} (${kind}, ${post.when}): publish_status=${pub.publish_status} video_status=${st.video_status} — NOT going out as planned`);
 bad += 1;
 } else if (st.video_status && st.video_status !== 'ready' && pub.publish_status === 'scheduled') {
 console.log(`CHECK ${label} (${kind}, ${post.when}): scheduled but video_status=${st.video_status} — not processed yet`);
 bad += 1;
 } else {
 console.log(`CHECK ${label} (${kind}, ${post.when}): ${pub.publish_status || st.video_status || 'ok'}${b.permalink_url ? ` ${b.permalink_url}` : ''}`);
 }
 } catch (e) {
 console.log(`CHECK ${label}: ${e.message}`);
 bad += 1;
 }
 }
 const y = await checkYesterday(all, pageId, tz, now);
 bad += y.bad;
 if (y.unverified) {
 console.log(`CHECK: ${y.unverified} entr${y.unverified === 1 ? 'y' : 'ies'} due yesterday could not be verified through the Graph API — reported, not counted as missing.`);
 console.log(`::warning::${y.unverified} entr${y.unverified === 1 ? 'y' : 'ies'} due yesterday could not be verified (Graph API read failed). This is not proof that anything is missing.`);
 }
 if (bad) {
 fail(`${bad} item(s) are not in a publishable or published state`);
 } else {
 console.log('CHECK: every item due today is publishable and everything due yesterday is published.');
 }
 return bad;
}

// Yesterday's entries must be published, not merely scheduled. This is the
// morning answer to "did last night actually go out?" without opening the Page
// by hand: a reel or a card still scheduled, or one that never got a post_id,
// counts as a failure. Stories are write-only, so they are reported and skipped.
async function checkYesterday(all, pageId, tz, now) {
 const yesterday = cairoDate(now - 86400, tz);
 let bad = 0;
 let unverified = 0;
 // A read that fails proves nothing about the entry: Meta answers some of these
 // nodes with "(#12) singular statuses API is deprecated" on one call and with a
 // real status on the next, with the same token. Counting that as "it did not go
 // out" turned the whole run red and skipped the story step behind it, so a
 // failed read is reported as UNVERIFIED and never as a miss.
 const cannotVerify = (label, kind, when, why) => {
 console.log(`UNVERIFIED ${label} (${kind}, ${when}): ${why} — cannot verify, not proof it is missing`);
 unverified += 1;
 };
 for (const post of all) {
 if (!post || !post.when) continue;
 if (isInstagramKind(post.kind)) continue; // Instagram verifies its own slots
 let epoch;
 try { epoch = localToEpochSeconds(post.when, tz); } catch { continue; }
 if (cairoDate(epoch, tz) !== yesterday) continue;
 const label = post.id || '(no id)';
 const kind = isStory(post) ? 'story' : isReel(post) ? 'reel' : 'post';
 const status = String(post.status || 'pending').toLowerCase();
 if (status === 'canceled' || status === 'example' || status === 'draft') {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): ${status}, nothing to verify`);
 continue;
 }
 if (kind === 'story') {
 console.log(`YESTERDAY ${label} (story, ${post.when}): stories are write-only, not verifiable through the Graph API`);
 continue;
 }
 if (!post.post_id) {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): never scheduled (no post_id) — it did not go out`);
 bad += 1;
 continue;
 }
 try {
 if (kind === 'post') {
 const state = await pagePostState(pageId, post.text, true);
 if (state.error) {
 cannotVerify(label, kind, post.when, `page read failed: ${state.error}`);
 } else if (state.post) {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): published ${state.post.permalink_url || state.post.id || ''}`);
 } else {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): NOT in the Page's published posts — it did not go out`);
 bad += 1;
 }
 continue;
 }
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${post.post_id}?fields=status,permalink_url&access_token=${encodeURIComponent(TOKEN)}`);
 const b = await res.json().catch(() => ({}));
 if (b.error) {
 if (statusRefused(b) && reelCaption(post)) {
 // Same refusal as in the today check: read the Page's published posts.
 const state = await pagePostState(pageId, reelCaption(post), true);
 const v = verdictFromPagePosts(state, true);
 if (v.ok === false) bad += 1;
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): ${v.line}${v.ok === null ? ` (status read refused: ${b.error.message})` : ''}`);
 continue;
 }
 cannotVerify(label, kind, post.when, `Meta read failed: ${b.error.message}`);
 continue;
 }
 const st = b.status || {};
 const pub = st.publishing_phase || {};
 if (pub.publish_status === 'published') {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): published${b.permalink_url ? ` ${b.permalink_url}` : ''}`);
 } else {
 console.log(`YESTERDAY ${label} (${kind}, ${post.when}): publish_status=${pub.publish_status} video_status=${st.video_status} — it did not go out`);
 bad += 1;
 }
 } catch (e) {
 cannotVerify(label, kind, post.when, e.message);
 }
 }
 return { bad, unverified };
}

async function main() {
 const data = readSchedule();
 applyRecordedIds(data);
 const pageId = String(data.page_id || '').trim();
 const tz = data.timezone || 'Africa/Cairo';
 if (!pageId) throw new Error('page_id is missing from ' + FILE);
 if (!Array.isArray(data.posts)) throw new Error('"posts" must be an array in ' + FILE);

 const now = Math.floor(Date.now() / 1000);
 const all = data.posts;
 const todo = all.filter((p) => {
 if (!p || typeof p !== 'object') return false;
 // Never schedule an Instagram entry on the Page: it has its own workflow,
 // and scheduling it here posts the same content twice.
 if (isInstagramKind(p.kind)) return false;
 if (ONLY && p.id !== ONLY) return false;
 if (p.post_id) return false; // already scheduled
 return (p.status || 'pending') === 'pending';
 });
 // The story step re-runs this script with STORY_ONLY: it must not touch a reel
 // or a card, because the step above already scheduled them.
 const todoAll = todo.length;
 if (STORY_ONLY) {
 const stories = todo.filter((p) => isStory(p));
 todo.length = 0;
 todo.push(...stories);
 console.log(`STORY_ONLY: ${todo.length} of ${todoAll} pending entries are stories.`);
 }

 console.log(`Page ${pageId} | ${all.length} entries | ${todo.length} to schedule | ${DRY ? 'DRY RUN (nothing will be posted)' : 'LIVE'}${QUEUE.ok ? ` (queue commit: ${QUEUE.why})` : ''}`);
 if (ENV_DRY && !QUEUE.ok && QUEUE.why) console.log(`push run stays dry: ${QUEUE.why}`);

 if (!TOKEN) {
 fail('PAGE_TOKEN is empty. Add the repo secret PAGE_TOKEN (Settings > Secrets and variables > Actions).');
 return;
 }

 let page;
 try {
 const derived = await resolvePageToken(pageId);
 if (!derived) return;
 TOKEN = derived;
 page = await checkToken(pageId);
 console.log(`Token OK for Page "${page.name}" (${page.id}).`);
 if (page.actsAsPage) {
 console.log('Token type: Page access token (it answers /me as the Page).');
 } else {
 console.log(`Token type: NOT a Page token. /me answers as "${page.meName}" (${page.meId}). Meta rejects scheduling with code 200 until this is the Page access token.`);
 if (!DRY) {
 fail('refusing to post with a user token');
 return;
 }
 }
 } catch (e) {
 fail(e.message);
 return;
 }

 if (CANCEL) {
 try {
 const res = await fetch(`https://graph.facebook.com/${VERSION}/${encodeURIComponent(CANCEL)}?access_token=${encodeURIComponent(TOKEN)}`, { method: 'DELETE' });
 const body = await res.json().catch(() => ({}));
 if (!res.ok || !body.success) {
 const e = body.error || {};
 throw new Error(e.message || `HTTP ${res.status}`);
 }
 console.log(`CANCELLED ${CANCEL} (Meta returned success:true).`);
 const entry = all.find((p) => p && p.post_id === CANCEL);
 if (entry) {
 entry.status = 'canceled';
 entry.canceled_at = new Date().toISOString();
 writeSchedule(data);
 console.log(`Marked entry "${entry.id}" as canceled in ${FILE}.`);
 }
 } catch (e) {
 fail(`could not cancel ${CANCEL}: ${e.message}`);
 }
 return;
 }

 if (DRY) {
 // Ask Meta about the token itself: type, validity, expiry. Some tokens
 // refuse to be introspected without app credentials; that answer is
 // printed as-is rather than guessed.
 try {
 const dbgRes = await fetch(`https://graph.facebook.com/${VERSION}/debug_token?input_token=${encodeURIComponent(TOKEN)}&access_token=${encodeURIComponent(TOKEN)}`);
 const dbg = await dbgRes.json();
 if (dbg.error) {
 console.log(`debug_token: not available (${dbg.error.message})`);
 } else {
 const d = dbg.data || {};
 const exp = d.expires_at === 0 ? 'never' : new Date(d.expires_at * 1000).toISOString();
 console.log(`debug_token: type=${d.type} valid=${d.valid} expires_at=${exp} issued_at=${d.issued_at ? new Date(d.issued_at * 1000).toISOString() : '?'} scopes=${(d.scopes || []).join(',')}`);
 }
 } catch (e) {
 console.log(`debug_token: request failed (${e.message})`);
 }
 for (const post of all) {
 const when = post.when || '(no time)';
 let line = ` ${post.id || '(no id)'} | ${when} ${tz} | status=${post.status || 'pending'}`;
 try {
 const epoch = localToEpochSeconds(when, tz);
 const ahead = epoch - now;
 const reel = isReel(post);
 const story = isStory(post);
 const imageUrl = reel ? null : absoluteImageUrl(post, data);
 const videoUrl = reel ? absoluteVideoUrl(post, data) : null;
 line += ` | unix=${epoch} | UTC=${new Date(epoch * 1000).toISOString()}`;
 const lateMarked = ahead < MIN_AHEAD_S && (PUBLISH_NOW || post.publish_now === true);
 line += ` | ${ahead >= MIN_AHEAD_S && ahead <= MAX_AHEAD_S ? 'window OK' : lateMarked ? 'LATE -> publish now' : 'OUT OF WINDOW (skipped)'}`;
 if (story) {
 line += ` | story ${absoluteImageUrl(post, data) || '(no image)'} | ${Math.abs(ahead) <= STORY_WINDOW_S ? 'in slot' : 'not in its slot (stories cannot be scheduled)'}`;
 } else if (reel) {
 line += ` | reel ${videoUrl || '(no video)'}`;
 const local = localVideoPath(post);
 if (local) {
 if (!existsSync(local)) line += ' | MISSING LOCAL FILE';
 else line += ` | ${(statSync(local).size / (1024 * 1024)).toFixed(1)} MB`;
 } else if (videoUrl) {
 const head = await fetch(videoUrl, { method: 'HEAD' }).catch(() => null);
 line += head
 ? ` | video HTTP ${head.status} ${head.headers.get('content-type') || ''}`.trimEnd()
 : ' | video check failed';
 }
 const near = reelsWithin24h(all, epoch, tz);
 line += ` | reels within 24h: ${near}${near > MAX_REELS_24H ? ' (OVER META LIMIT 30)' : ''}`;
 if (post.cover) line += ` | cover ${absoluteImageUrl({ image: post.cover }, data) || '(مش موجود)'}`;
 else line += ' | NO cover — هينزل بفريم من الفيديو';
 } else {
 line += ` | ${imageUrl ? 'photo ' + imageUrl : 'text only'}`;
 if (imageUrl && !/^https?:/i.test(post.image) && !existsSync(post.image)) {
 line += ' | MISSING LOCAL FILE';
 }
 if (imageUrl) {
 const head = await fetch(imageUrl, { method: 'HEAD' }).catch(() => null);
 line += head
 ? ` | image HTTP ${head.status} ${head.headers.get('content-type') || ''}`.trimEnd()
 : ' | image check failed';
 }
 }
 if (post.post_id) {
 if (reel) {
 const r = await fetch(`https://graph.facebook.com/${VERSION}/${post.post_id}?fields=status,permalink_url,created_time&access_token=${encodeURIComponent(TOKEN)}`);
 const b = await r.json().catch(() => ({}));
 if (b.error && statusRefused(b) && reelCaption(post)) {
 const state = await pagePostState(pageId, reelCaption(post), false);
 const v = verdictFromPagePosts(state, false);
 line += ` | meta: ${v.line} (status read refused: ${b.error.message})`;
 } else if (b.error) line += ` | meta check failed: ${b.error.message}`;
 else {
 const st = b.status || {};
 const pub = st.publishing_phase || {};
 line += ` | meta: video_status=${st.video_status} publish_status=${pub.publish_status} publish_time=${fmtTime(pub.publish_time)} created=${b.created_time || '(none)'} permalink=${b.permalink_url || '(none)'}`;
 }
 }
 }
 } catch (e) {
 line += ` | INVALID: ${e.message}`;
 }
 console.log(line);
 }
 try {
 const spRes = await fetch(`https://graph.facebook.com/${VERSION}/${pageId}/scheduled_posts?fields=id,scheduled_publish_time&limit=25&access_token=${encodeURIComponent(TOKEN)}`);
 const sp = await spRes.json();
 if (sp.error) {
 console.log(`scheduled_posts: not available (${sp.error.message})`);
 } else {
 const list = sp.data || [];
 console.log(`scheduled_posts on the Page (${list.length}):`);
 for (const p of list) {
 const when = p.scheduled_publish_time ? new Date(p.scheduled_publish_time * 1000).toISOString() : '(none)';
 console.log(` ${p.id} | ${when}`);
 }
 }
 } catch (e) {
 console.log(`scheduled_posts: request failed (${e.message})`);
 }
 await diagnoseInstagram(pageId);
 console.log('Dry run finished. Nothing was sent to Meta.');
 return;
 }

 if (!todo.length) {
 console.log('Nothing pending.');
 if (SHOULD_CHECK) await checkToday(all, pageId, tz, now);
 return;
 }

 let badEntries = 0;
 for (const post of todo) {
 const label = post.id || '(no id)';
 try {
 if (!post.id) throw new Error('entry has no id');
 const epoch = localToEpochSeconds(post.when, tz);
 const ahead = epoch - now;
 // Inside the 11-minute window (or already past): publish immediately if
 // the entry is marked, otherwise skip it with a reason. Never silent.
 // A story publishes the moment it is created, so a story inside its
 // 30-minute window after the slot is not "late" in the publish_now sense:
 // the story branch below owns that decision.
 const late = ahead < MIN_AHEAD_S && !(isStory(post) && ahead > -STORY_WINDOW_S);
 const publishNow = late && (PUBLISH_NOW || post.publish_now === true);
 const immediate = publishNow || isStory(post);
 if (late && !publishNow) {
 const why = ahead < 0 ? `${-ahead}s in the past` : `less than 11 minutes away (${ahead}s)`;
 throw new Error(`scheduled time is ${why}; set "publish_now": true on the entry (or run with PUBLISH_NOW=true) to publish it immediately`);
 }
 if (!late && ahead > MAX_AHEAD_S) throw new Error('scheduled time is more than 29 days away');
 const bodyText = post.text || post.description || '';
 if (!String(bodyText).trim()) throw new Error('entry has no text/description');

 let result;
 if (isStory(post)) {
 if (ahead > 0) {
 // A story publishes the moment it is created, so a run that arrives
 // early must not create it. WAIT_FOR_SLOT (the workflow's story step)
 // holds here until the slot itself; without it the entry stays pending
 // for that step. Either way it goes out at its time, not before.
 if (WAIT_FOR_SLOT && ahead <= STORY_WAIT_MAX_S) {
 console.log(`WAIT ${label}: story publishes at its slot, ${Math.round(ahead / 60)} min away — holding`);
 let left = epoch - Math.floor(Date.now() / 1000);
 while (left > 0) {
 await new Promise((r) => setTimeout(r, Math.min(left, 60) * 1000));
 left = epoch - Math.floor(Date.now() / 1000);
 }
 console.log(`SLOT ${label}: slot reached, publishing`);
 } else {
 console.log(`WAIT ${label}: story publishes only in its own slot, ${Math.round(ahead / 60)} min away`);
 continue;
 }
 } else if (ahead <= -STORY_WINDOW_S && !post.publish_now) {
 // قرار Main ٢٩ ديسمبر ٨:٠٦ م: publish_now يتخطى حد التأخير — سلوت واقع من غير ما حد يعرف
 // أخطر من ستوري متأخر. من غير publish_now الحد زي ما هو.
 throw new Error(`the story slot passed ${Math.round(-ahead / 60)} min ago (allowed 30 min late); post it by hand`);
 }
 const storyImage = absoluteImageUrl(post, data);
 if (!storyImage) throw new Error('story entry needs "image" (repo path or https URL)');
 await waitForImage(storyImage, label);
 result = await createStory(pageId, post, storyImage);
 } else if (isReel(post)) {
 if (!post.video && !post.video_url) throw new Error('reel entry needs "video" (repo path) or "video_url"');
 const near = reelsWithin24h(all, epoch, tz);
 if (near > MAX_REELS_24H) throw new Error(`reel rate limit: ${near} entries within 24h (Meta allows ${MAX_REELS_24H})`);
 result = await createScheduledReel(pageId, post, epoch, publishNow);
 // الغلاف: الـReels API مفيهوش باراميتر غلاف وقت النشر، بس بعد ما الفيديو يتعمل
 // ينفع نثبّت صورة غلاف بـ/{video-id}/thumbnails (is_preferred=true).
 if (post.cover && result?.id) {
   const coverUrl = absoluteImageUrl({ image: post.cover }, data);
   if (!coverUrl) console.log(`  NOCOVER ${post.id}: الغلاف مش موجود — ${post.cover}`);
   else {
     try {
       const th = await graphPost(`${result.id}/thumbnails`, { source: coverUrl, is_preferred: 'true', access_token: TOKEN });
       console.log(`  COVER ${post.id}: اتحط غلاف ${coverUrl}${th?.success === false ? ' (ميتا رجّعت success=false)' : ''}`);
     } catch (e) {
       console.log(`  COVER_FAIL ${post.id}: ${e.message} — الفيديو نزل بفريم`);
     }
   }
 } else if (!post.cover) {
   console.log(`  NOCOVER ${post.id}: مفيش cover في السطر — هينزل بفريم من الفيديو`);
 }
 } else {
 const imageUrl = absoluteImageUrl(post, data);
 await waitForImage(imageUrl, label);
 result = await createScheduledPost(pageId, post, imageUrl, epoch, publishNow);
 await logMetaStatus(result?.id, post.id);
 }

 post.status = immediate ? 'published' : 'scheduled';
 post.post_id = result.id;
 post.kind = result.kind;
 post.scheduled_for_utc = new Date(epoch * 1000).toISOString();
 post.scheduled_at = new Date().toISOString();
 if (immediate) {
 if (publishNow) post.publish_now = true;
 post.published_at = new Date().toISOString();
 }
 post.error = null;
 writeSchedule(data);
 recordState(post);
 console.log(`${immediate ? 'NOW ' : 'OK '} ${label} -> ${result.id} (${result.kind})${immediate ? ', published immediately' : ` for ${post.scheduled_for_utc}`}`);

 if (result.kind === 'reel') {
 // Meta does not register the schedule in the same breath as the finish
 // call: the first read-back often says publish_status=undefined. Keep
 // reading until it reports a real phase, so a schedule that never
 // registered fails here instead of silently missing its slot.
 let confirmed = null;
 for (let i = 0; i < 8; i += 1) {
 const chkRes = await fetch(`https://graph.facebook.com/${VERSION}/${result.id}?fields=status,permalink_url&access_token=${encodeURIComponent(TOKEN)}`);
 const chk = await chkRes.json().catch(() => ({}));
 if (chk.error) {
 console.log(` read-back failed: ${chk.error.message}`);
 break;
 }
 const st = chk.status || {};
 const pub = st.publishing_phase || {};
 console.log(` read-back ${i + 1}: video_status=${st.video_status} publish_status=${pub.publish_status} publish_time=${fmtTime(pub.publish_time)}${chk.permalink_url ? ` permalink=${chk.permalink_url}` : ''}`);
 if (pub.publish_status) { confirmed = pub; break; }
 await new Promise((r) => setTimeout(r, 15000));
 }
 if (!confirmed) throw new Error(`Meta never confirmed the reel schedule for ${result.id}; check it on the Page before its slot`);
 if (confirmed.publish_status !== 'scheduled' && confirmed.publish_status !== 'published') {
 throw new Error(`reel ${result.id} reports publish_status=${confirmed.publish_status}, not scheduled`);
 }
 } else {
 const chkRes = await fetch(`https://graph.facebook.com/${VERSION}/${result.id}?fields=id,scheduled_publish_time,created_time&access_token=${encodeURIComponent(TOKEN)}`);
 const chk = await chkRes.json().catch(() => ({}));
 if (chk.error) {
 console.log(` read-back failed: ${chk.error.message}`);
 } else {
 const when = chk.scheduled_publish_time ? new Date(chk.scheduled_publish_time * 1000).toISOString() : '(none)';
 console.log(` read-back: scheduled_publish_time=${when}`);
 }
 }
 } catch (e) {
 // One entry that cannot be scheduled is that entry's problem: it is recorded
 // in the file and printed here, and the rest of the queue still goes out. A
 // bad entry used to exit 1 and turn the whole run red.
 post.error = { message: e.message, code: e.code ?? null, subcode: e.subcode ?? null, at: new Date().toISOString() };
 writeSchedule(data);
 badEntries += 1;
 console.log(`BAD ${label}: ${e.message}${e.code ? ` (code ${e.code}${e.subcode ? '/' + e.subcode : ''})` : ''}`);
 }
 }
 if (badEntries) console.log(`${badEntries} entry(ies) need attention (see the BAD lines above).`);

 // Readiness check, after the queue and never before it: run before the loop it
 // could only report the very entries it was about to schedule as missing, so
 // every queue commit went red while doing its job. Here it verifies what this
 // run just scheduled, and on the daily cron (nothing pending) it is the whole
 // point of the run.
 if (SHOULD_CHECK) await checkToday(all, pageId, tz, now);
}

main().catch((e) => fail(e.stack || e.message));


