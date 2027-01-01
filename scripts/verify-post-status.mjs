#!/usr/bin/env node
/* Read-back for the day's Facebook posts.
 *
 * The schedule file records a post id when it schedules a post, and nothing
 * ever updates it afterwards — so "did that post actually publish?" had no
 * answer from our side, and the only way to know was to open the page.
 *
 * How it asks: one call to the Page's `published_posts` edge, which lists what
 * the Page has actually published, newest first. Each of the day's entries is
 * then matched against that list. This is deliberate: the obvious route — a
 * direct GET on the recorded id — does not work. Meta rejects `is_published`
 * and `permalink_url` outright, `created_time` does not exist on a story, and
 * `message` does not exist on a reel or a photo; and a reel's recorded id is
 * the video id, not the Page post id. A direct GET therefore fails on every
 * post type with (#100) nonexisting field.
 *
 * Matching: the entry's id against the post id, against the `{page}_{post}`
 * form, or against the permalink (which carries the reel id). A match is the
 * proof it is out, and gives the publish time and the permalink.
 *
 * What it writes back to schedule/post_ids_state.json:
 *
 *   published  matched in the Page's published posts — with published_at, the
 *              permalink and the Page post id
 *   scheduled  the slot is still ahead
 *   failed     the slot has passed and it is not among the published posts
 *
 * Stories cannot be read this way: a story is not a Page post, and the
 * `stories` edge returns empty fields with this token. A story is therefore
 * left exactly as it is, with a line in the log — never written down as failed
 * on evidence we do not have.
 *
 * Nothing is written unless the answer is definite. A transient failure — a
 * 5xx, a timeout, a network blip, a rate limit, or an answer we cannot read as
 * a definite yes or no — leaves every entry exactly as it was and is retried
 * on the next run, because the scheduler treats anything but `pending` as no
 * longer schedulable: one blip recorded as a verdict would quietly close the
 * retry path for that post. An empty feed is treated the same way, since it
 * usually means PAGE_ID is wrong rather than that nothing was published. Both
 * exit 3 with nothing written; only a definite answer closes an entry
 * (exit 2 when a post did not publish).
 *
 * Instagram entries are skipped: they are media ids that need the Instagram
 * token, not the Page token.
 *
 * Read-only by design: GET requests only. It cannot publish, schedule, edit or
 * delete anything, so it can never double-post.
 *
 * Env:
 *   PAGE_TOKEN     required. The repo secret is a System User token: Meta accepts
 *                  it for publishing but answers #210 on this edge until it is
 *                  exchanged for the Page's own token, which the script does
 *                  itself (one extra call) and retries once. A Page token works
 *                  as-is. If neither can read the edge, nothing is written.
 *   PAGE_ID        required (the Page whose published posts are listed)
 *   GRAPH_VERSION  optional, default v27.0
 *   TZ_NAME        optional, default Africa/Cairo
 *   ONLY_DAY       optional YYYY-MM-DD, defaults to today in Cairo
 *   GRAPH_TIMEOUT_MS optional, default 20000
 *
 * Exit: 0 all clear · 1 token unusable · 2 a post did not publish ·
 *       3 a check could not be completed (nothing written for it)
 */
import fs from 'node:fs';
import { slotDate } from '../tools/lib/slot-date.mjs';

const FILE = 'schedule/post_ids_state.json';
const TOKEN = (process.env.PAGE_TOKEN || '').trim();
const PAGE_ID = (process.env.PAGE_ID || '').trim();
const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const TZ_NAME = process.env.TZ_NAME || 'Africa/Cairo';
const SLOT_HOUR = Number(process.env.SLOT_HOUR || 21); // ٩ م القاهرة — موعد نشر اليوم
const TIMEOUT_MS = Number(process.env.GRAPH_TIMEOUT_MS || 20000);

if (!TOKEN) {
  console.error('error: PAGE_TOKEN is empty');
  process.exit(1);
}
if (!PAGE_ID) {
  console.error('error: PAGE_ID is empty');
  process.exit(1);
}

/* التاريخ من «ليلة السلوت» مش من ساعة الرن: الكرون بيتأخر ساعات، ورن بعد
   نص الليل كان بيفحص يوم لسه ما بدأش (نفس عيب حارس يوتيوب، ١ يناير ٢٠٢٧). */
const today = process.env.ONLY_DAY
  || slotDate(new Date(), SLOT_HOUR); // YYYY-MM-DD
const now = Date.now();

if (!fs.existsSync(FILE)) {
  console.log(`${FILE} not found — nothing to check`);
  process.exit(0);
}

const state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
state.items = state.items || {};

const entries = Object.entries(state.items)
  .filter(([key, v]) => key.startsWith(today) && v && v.post_id);

if (!entries.length) {
  console.log(`nothing with a post id for ${today}`);
  process.exit(0);
}

/* Graph codes that mean "this object is not there", as opposed to "ask again
 * later": 100 unsupported get / invalid id, 803 no such alias, subcode 33
 * object does not exist. Everything else that is not a readable answer is
 * treated as transient, so an unknown error can never close an entry. */
const NOT_FOUND_CODES = new Set([100, 803]);
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);

function classify(res, body, thrown) {
  if (thrown) {
    return {
      kind: 'transient',
      failure: thrown.name === 'TimeoutError'
        ? `timeout after ${TIMEOUT_MS / 1000}s`
        : (thrown.message || String(thrown)),
    };
  }
  const err = body && body.error;
  if (err) {
    const failure = err.message || `Graph error ${err.code}`;
    if (err.code === 190) return { kind: 'auth', failure };
    if (NOT_FOUND_CODES.has(err.code) || err.error_subcode === 33) return { kind: 'missing', failure };
    if (TRANSIENT_CODES.has(err.code)) return { kind: 'transient', failure };
    return { kind: 'transient', failure }; // unreadable answer: retry, never close
  }
  if (res.status === 404) return { kind: 'missing', failure: 'HTTP 404' };
  if (!res.ok) return { kind: 'transient', failure: `HTTP ${res.status}` };
  if (!body) return { kind: 'transient', failure: 'unreadable response body' };
  return { kind: 'ok', failure: '' };
}

async function getJson(path, token) {
  const url = `https://graph.facebook.com/${VERSION}/${path}`
    + `${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { body = null; }
    return { res, body, thrown: null };
  } catch (e) {
    return { res: null, body: null, thrown: e };
  }
}

/* #190 invalid token, #210 "a page access token is required", #200 permissions:
 * all mean "this token cannot read the Page", not "the Page published nothing".
 * The repo secret is a System User token, which Meta accepts for publishing but
 * not for this edge until it is exchanged for the Page's own token. */
const tokenProblem = (res, body) => {
  const code = body && body.error && body.error.code;
  const msg = (body && body.error && body.error.message) || '';
  return code === 190 || code === 210 || code === 200 || /page access token is required/i.test(msg);
};

async function derivePageToken() {
  const r = await getJson(`${PAGE_ID}?fields=access_token`, TOKEN);
  if (r.thrown || !r.body || r.body.error) {
    console.error(`::error::could not get a Page token from PAGE_TOKEN — ${(r.body && r.body.error && r.body.error.message) || (r.thrown && r.thrown.message) || 'no answer'}`);
    return null;
  }
  return r.body.access_token || null;
}

/* One call: what the Page has actually published. */
const FEED = `${PAGE_ID}/published_posts?fields=id,created_time,permalink_url&limit=100`;
let feed = await getJson(FEED, TOKEN);
let feedResult = classify(feed.res, feed.body, feed.thrown);

if (tokenProblem(feed.res, feed.body)) {
  const pageToken = await derivePageToken();
  if (pageToken) {
    console.log('PAGE_TOKEN cannot read this edge on its own — using the Page token derived from it');
    feed = await getJson(FEED, pageToken);
    feedResult = classify(feed.res, feed.body, feed.thrown);
  }
}

if (tokenProblem(feed.res, feed.body)) {
  // A token we cannot fix is not a verdict about any post: write nothing.
  const why = (feed.body && feed.body.error && feed.body.error.message) || feedResult.failure;
  console.error(`::error::no usable Page token for PAGE_ID ${PAGE_ID} — ${why} (nothing written)`);
  process.exit(1);
}
if (feedResult.kind !== 'ok') {
  // No list, no verdicts: leave every entry exactly as it is.
  console.error(`::error::could not read the Page's published posts — ${feedResult.failure} (nothing written, retried next run)`);
  process.exit(3);
}

const published = (feed.body.data || []).map((p) => ({
  id: String(p.id || ''),
  createdTime: p.created_time || null,
  permalink: p.permalink_url || null,
}));

/* An empty feed is not a verdict. Either the Page has never published
 * anything, or PAGE_ID is the wrong Page — and treating that as "nothing
 * published" would mark every past-due entry failed, which reads as "the posts
 * did not go out". Refuse to write anything and say so. */
if (!published.length) {
  console.error(`::error::the published_posts feed for PAGE_ID ${PAGE_ID} came back empty — nothing written. Check PAGE_ID before trusting any status.`);
  process.exit(3);
}

const isoFromGraph = (t) => {
  if (!t) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/* The permalink carries the id for reels and videos, where the Page post id
 * does not. Match it exactly — a path segment equal to the id, or fbid=<id> —
 * never as a substring, so one id can never match another post's link. */
function permalinkHasId(url, id) {
  if (!url) return false;
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.searchParams.get('fbid') === id) return true;
  return u.pathname.split('/').filter(Boolean).includes(id);
}

function matchPublished(postId) {
  const id = String(postId);
  return published.find((p) => p.id === id || p.id.endsWith(`_${id}`) || permalinkHasId(p.permalink, id)) || null;
}

let changed = 0;
let checked = 0;
let skipped = 0;
let unverifiable = 0;

for (const [key, entry] of entries) {
  const kindOf = String(entry.kind || '').toLowerCase();
  if (kindOf.startsWith('ig')) {
    console.log(`${key} (${entry.post_id}): skipped — Instagram media, not readable with the Page token`);
    skipped += 1;
    continue;
  }

  checked += 1;
  const before = JSON.stringify(entry);
  const hit = matchPublished(entry.post_id);

  if (hit) {
    entry.status = 'published';
    delete entry.check;
    const publishedAt = isoFromGraph(hit.createdTime);
    if (publishedAt) entry.published_at = publishedAt;
    if (hit.permalink) entry.permalink = hit.permalink;
    if (hit.id && hit.id !== String(entry.post_id)) entry.page_post_id = hit.id;
    if (!entry.verified_at) entry.verified_at = new Date().toISOString();
    console.log(`${key} (${entry.post_id}): published`
      + `${entry.published_at ? ` · ${entry.published_at}` : ''}`
      + `${entry.permalink ? ` · ${entry.permalink}` : ''}`);
  } else if (kindOf === 'story') {
    // A story is not a Page post and the stories edge gives us nothing here, so
    // there is no evidence either way. Leave it alone and say so.
    unverifiable += 1;
    console.log(`${key} (${entry.post_id}): not verifiable — stories are not in published_posts; left untouched`);
    continue;
  } else {
    const slot = entry.scheduled_for_utc ? Date.parse(entry.scheduled_for_utc) : null;
    if (slot && slot > now) {
      entry.status = 'scheduled';
      delete entry.check;
      console.log(`${key} (${entry.post_id}): scheduled · ${entry.scheduled_for_utc}`);
    } else {
      entry.status = 'failed';
      entry.check = {
        at: new Date().toISOString(),
        reason: slot
          ? 'slot passed and the post is not among the Page\'s published posts'
          : 'not among the Page\'s published posts and carries no schedule',
      };
      console.log(`${key} (${entry.post_id}): failed — ${entry.check.reason}`);
    }
  }

  if (JSON.stringify(entry) !== before) changed += 1;
}

if (changed > 0) {
  state.updated_at = new Date().toISOString();
  fs.writeFileSync(FILE, JSON.stringify(state, null, 1) + '\n');
  console.log(`checked ${checked} · skipped ${skipped} · not verifiable ${unverifiable} · changed ${changed} (against ${published.length} published posts)`);
} else {
  console.log(`checked ${checked} · skipped ${skipped} · not verifiable ${unverifiable} · nothing changed, file untouched (against ${published.length} published posts)`);
}

const failed = entries.filter(([, v]) => v.status === 'failed');
if (failed.length) {
  // Loud on purpose: a slot that did not go out should fail the run, so the
  // machine notices instead of the person who owns the page.
  console.error(`::error::${failed.length} post(s) did not publish: ${failed.map(([k]) => k).join(', ')}`);
  process.exit(2);
}
