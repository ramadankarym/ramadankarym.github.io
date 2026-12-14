#!/usr/bin/env node
// Schedules Facebook Page posts through the Meta Graph API.
// Reads schedule/posts.json, creates each pending post with published=false +
// scheduled_publish_time (Meta publishes it later), then writes the returned
// post id back into the file so a re-run never posts the same entry twice.
//
// Env:
//   PAGE_TOKEN  Page access token (repo secret). Required.
//   DRY_RUN     "true" (default) = validate only, post nothing.
//   ONLY_ID     Optional: schedule only the entry with this id.
//   CANCEL_POST_ID  Optional: delete that post id on the Page and stop.
//   GRAPH_VERSION  Optional, default v27.0.
//   PUBLISH_NOW     Optional "true": publish every pending entry immediately,
//                   whatever its "when" says. Otherwise only entries marked
//                   "publish_now": true in the file are published immediately.

import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = 'schedule/posts.json';
const TOKEN = (process.env.PAGE_TOKEN || '').trim();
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
// Story-slot step (see the workflow): process only story entries, and let a run
// that lands before the slot hold until the slot instead of doing nothing.
const STORY_ONLY = String(process.env.STORY_ONLY ?? 'false').toLowerCase() === 'true';
const WAIT_FOR_SLOT = String(process.env.WAIT_FOR_SLOT ?? 'false').toLowerCase() === 'true';
const STORY_WAIT_MAX_S = Number(process.env.STORY_WAIT_MAX_S || 4.5 * 3600);

const MIN_AHEAD_S = 11 * 60;          // Meta requires > 10 minutes
const MAX_AHEAD_S = 29 * 24 * 3600;   // Meta allows up to 30 days (29 for reels)
const MAX_REELS_24H = 30;              // Meta: max 30 API-published reels per rolling 24h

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
    description: post.description || post.text || '',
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
async function checkToday(all, pageId, tz, now) {
  const today = cairoDate(now, tz);
  let bad = 0;
  for (const post of all) {
    if (!post || !post.when) continue;
    let epoch;
    try { epoch = localToEpochSeconds(post.when, tz); } catch { continue; }
    if (cairoDate(epoch, tz) !== today) continue;
    const label = post.id || '(no id)';
    const status = String(post.status || 'pending');
    // Canceled, example and draft entries are not part of the queue: a canceled
    // story that never went out is a decision, not a fault to report every day.
    if (status === 'canceled' || status === 'example' || status === 'draft') continue;
    const kind = isStory(post) ? 'story' : isReel(post) ? 'reel' : 'post';
    const ahead = epoch - now;
    if (!post.post_id) {
      if (kind === 'story') {
        // A story is never scheduled ahead: it is published by the run that
        // lands in its slot, so pending before the slot is its normal state,
        // not a fault. It is a fault only once the slot has gone by unpublished.
        if (ahead > -STORY_WINDOW_S) {
          console.log(`CHECK ${label} (story, ${post.when}): ${ahead > 0 ? `waits for its slot (${Math.round(ahead / 60)} min away)` : `in its window, will publish now (${Math.round(-ahead / 60)} min late)`}`);
          continue;
        }
        console.log(`CHECK ${label} (story, ${post.when}): its slot passed ${Math.round(-ahead / 60)} min ago and it never went out — publish it by hand`);
        bad += 1;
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
    if (kind === 'story') {
      // A story's post id answers no status/permalink fields; it is published
      // the moment it is created, so its id being here is the whole check.
      console.log(`CHECK ${label} (story, ${post.when}): published as ${post.post_id}`);
      continue;
    }
    // Ask each object only for fields it answers. A reel is a Video and reports
    // status/publishing_phase; a photo post has neither status nor
    // scheduled_publish_time, and Meta rejects the whole request with #100 when
    // one field does not belong to the node — which used to mark every photo
    // entry as a failure. Try the kind's fields, then fall back to the smallest
    // set every node answers.
    // A reel is a Video: status,permalink_url. A scheduled photo comes back as a
    // Photo node, which answers neither status nor scheduled_publish_time nor
    // permalink_url — it answers link. Ask in that order and keep id as the last
    // resort, because Meta rejects the whole request when one field is invalid.
    const fieldSets = kind === 'reel'
      ? ['status,permalink_url', 'id,link']
      : ['id,scheduled_publish_time,permalink_url', 'id,link,created_time', 'id'];
    try {
      let b = null;
      let lastError = null;
      for (const fields of fieldSets) {
        const res = await fetch(`https://graph.facebook.com/${VERSION}/${post.post_id}?fields=${fields}&access_token=${encodeURIComponent(TOKEN)}`);
        const body = await res.json().catch(() => ({}));
        if (!body.error) { b = body; break; }
        lastError = body.error;
      }
      if (!b) { console.log(`CHECK ${label} (${kind}, ${post.when}): Meta read failed: ${lastError.message}`); bad += 1; continue; }
      const st = b.status || {};
      const pub = st.publishing_phase || {};
      const ok = pub.publish_status === 'scheduled' || pub.publish_status === 'published';
      if (kind === 'reel' && !ok) {
        console.log(`CHECK ${label} (${kind}, ${post.when}): publish_status=${pub.publish_status} video_status=${st.video_status} — NOT going out as planned`);
        bad += 1;
      } else if (kind === 'reel' && st.video_status && st.video_status !== 'ready' && pub.publish_status === 'scheduled') {
        console.log(`CHECK ${label} (${kind}, ${post.when}): scheduled but video_status=${st.video_status} — not processed yet`);
        bad += 1;
      } else if (kind === 'reel') {
        console.log(`CHECK ${label} (${kind}, ${post.when}): ${pub.publish_status || st.video_status || 'ok'}${b.permalink_url ? ` ${b.permalink_url}` : ''}`);
      } else if (b.scheduled_publish_time) {
        console.log(`CHECK ${label} (${kind}, ${post.when}): scheduled ${new Date(b.scheduled_publish_time * 1000).toISOString()}`);
      } else if (b.permalink_url || b.link) {
        console.log(`CHECK ${label} (${kind}, ${post.when}): published ${b.permalink_url || b.link}`);
      } else if (ahead > 0) {
        // The post exists on the Page and its slot has not come yet: it is queued.
        console.log(`CHECK ${label} (${kind}, ${post.when}): queued, ${Math.round(ahead / 60)} min before its slot`);
      } else {
        // Meta answered the object but exposes no state for this node type. The
        // id still resolves, so the post was not deleted; nothing to fail on.
        console.log(`CHECK ${label} (${kind}, ${post.when}): exists, Meta reports no state for this node — check the Page`);
      }
    } catch (e) {
      console.log(`CHECK ${label}: ${e.message}`);
      bad += 1;
    }
  }
  if (bad) {
    fail(`${bad} item(s) due today are not in a publishable state`);
  } else {
    console.log('CHECK: every item due today is in a publishable state.');
  }
  return bad;
}

async function main() {
  const data = readSchedule();
  const pageId = String(data.page_id || '').trim();
  const tz = data.timezone || 'Africa/Cairo';
  if (!pageId) throw new Error('page_id is missing from ' + FILE);
  if (!Array.isArray(data.posts)) throw new Error('"posts" must be an array in ' + FILE);

  const now = Math.floor(Date.now() / 1000);
  const all = data.posts;
  const todo = all.filter((p) => {
    if (!p || typeof p !== 'object') return false;
    if (ONLY && p.id !== ONLY) return false;
    if (STORY_ONLY && !isStory(p)) return false;
    if (p.post_id) return false;                 // already scheduled
    return (p.status || 'pending') === 'pending';
  });

  console.log(`Page ${pageId} | ${all.length} entries | ${todo.length} to schedule | ${DRY ? 'DRY RUN (nothing will be posted)' : 'LIVE'}${QUEUE.ok ? ` (queue commit: ${QUEUE.why})` : ''}`);
  if (ENV_DRY && !QUEUE.ok && QUEUE.why) console.log(`push run stays dry: ${QUEUE.why}`);

  if (!TOKEN) {
    fail('PAGE_TOKEN is empty. Add the repo secret PAGE_TOKEN (Settings > Secrets and variables > Actions).');
    return;
  }

  let page;
  try {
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
      let line = `  ${post.id || '(no id)'} | ${when} ${tz} | status=${post.status || 'pending'}`;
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
          if (post.cover) line += ' | cover ignored (Reels API has no cover parameter)';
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
            if (b.error) line += ` | meta check failed: ${b.error.message}`;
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
          console.log(`  ${p.id} | ${when}`);
        }
      }
    } catch (e) {
      console.log(`scheduled_posts: request failed (${e.message})`);
    }
    console.log('Dry run finished. Nothing was sent to Meta.');
    return;
  }

  if (!todo.length) {
    if (!DRY) await checkToday(all, pageId, tz, now);
    console.log('Nothing pending. Exiting.');
    return;
  }

  for (const post of todo) {
    const label = post.id || '(no id)';
    try {
      if (!post.id) throw new Error('entry has no id');
      const epoch = localToEpochSeconds(post.when, tz);
      let ahead = epoch - now;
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
        // A story cannot be scheduled through the API: something has to be
        // running at its slot. This repo's scheduled events do not arrive at
        // their cron time, so a run that lands early — the daily queue commit,
        // ~3.5h ahead — holds here until the slot and publishes the story.
        if (ahead > 0 && WAIT_FOR_SLOT && ahead <= STORY_WAIT_MAX_S) {
          console.log(`WAIT ${label}: story slot is ${Math.round(ahead / 60)} min away; holding this run until ${post.when} ${tz}`);
          while (ahead > 0) {
            await new Promise((r) => setTimeout(r, Math.min(60000, Math.max(1000, ahead * 1000))));
            ahead = epoch - Math.floor(Date.now() / 1000);
          }
          console.log(`SLOT ${label}: ${post.when} ${tz} is due now, publishing the story`);
        } else if (ahead > 0 && WAIT_FOR_SLOT && ahead > STORY_WAIT_MAX_S) {
          console.log(`WAIT ${label}: story slot is ${(ahead / 3600).toFixed(1)}h away, past the ${(STORY_WAIT_MAX_S / 3600).toFixed(1)}h wait cap — leaving it pending`);
        }
        if (Math.abs(ahead) > STORY_WINDOW_S) {
          if (ahead > 0) {
            // Not its slot yet: leave it pending for the run that lands in the
            // slot (the 19:00 cron). Not an error, and nothing is published.
            console.log(`WAIT ${label}: story publishes only in its own slot, ${Math.round(ahead / 60)} min away`);
            continue;
          }
          throw new Error(`the story slot passed ${Math.round(-ahead / 60)} min ago (allowed 30 min late); post it by hand`);
        }
        const storyImage = absoluteImageUrl(post, data);
        if (!storyImage) throw new Error('story entry needs "image" (repo path or https URL)');
        result = await createStory(pageId, post, storyImage);
      } else if (isReel(post)) {
        if (!post.video && !post.video_url) throw new Error('reel entry needs "video" (repo path) or "video_url"');
        const near = reelsWithin24h(all, epoch, tz);
        if (near > MAX_REELS_24H) throw new Error(`reel rate limit: ${near} entries within 24h (Meta allows ${MAX_REELS_24H})`);
        if (post.cover) console.log('     note: cover ignored, the Reels publishing API has no cover parameter');
        result = await createScheduledReel(pageId, post, epoch, publishNow);
      } else {
        const imageUrl = absoluteImageUrl(post, data);
        result = await createScheduledPost(pageId, post, imageUrl, epoch, publishNow);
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
      console.log(`${immediate ? 'NOW ' : 'OK  '} ${label} -> ${result.id} (${result.kind})${immediate ? ', published immediately' : ` for ${post.scheduled_for_utc}`}`);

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
            console.log(`     read-back failed: ${chk.error.message}`);
            break;
          }
          const st = chk.status || {};
          const pub = st.publishing_phase || {};
          console.log(`     read-back ${i + 1}: video_status=${st.video_status} publish_status=${pub.publish_status} publish_time=${fmtTime(pub.publish_time)}${chk.permalink_url ? ` permalink=${chk.permalink_url}` : ''}`);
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
          console.log(`     read-back failed: ${chk.error.message}`);
        } else {
          const when = chk.scheduled_publish_time ? new Date(chk.scheduled_publish_time * 1000).toISOString() : '(none)';
          console.log(`     read-back: scheduled_publish_time=${when}`);
        }
      }
    } catch (e) {
      post.error = { message: e.message, code: e.code ?? null, subcode: e.subcode ?? null, at: new Date().toISOString() };
      writeSchedule(data);
      fail(`${label}: ${e.message}${e.code ? ` (code ${e.code}${e.subcode ? '/' + e.subcode : ''})` : ''}`);
    }
  }
  if (!DRY) await checkToday(all, pageId, tz, now);
}

main().catch((e) => fail(e.stack || e.message));
