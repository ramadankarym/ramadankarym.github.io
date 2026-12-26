#!/usr/bin/env node
/* Read-back for the day's Facebook posts.
 *
 * The schedule file records a post id when it schedules a post, and nothing
 * ever updates it afterwards — so "did that post actually publish?" had no
 * answer from our side, and the only way to know was to open the page.
 *
 * This script asks Graph, once the slot has passed, for every entry of the day
 * that carries a post id, and writes the answer back to
 * schedule/post_ids_state.json:
 *
 *   published  Graph says it is out — with the slot it was published at, the
 *              permalink, and the moment we confirmed it
 *   scheduled  the slot is still ahead
 *   failed     the slot has passed and Meta still says it is not published
 *   missing    Graph gave a definite "no such object" — the post was deleted,
 *              or the token cannot see it; the error is kept under check
 *
 * A transient failure — a 5xx, a timeout, a network blip, a rate limit, or any
 * answer we cannot read as a definite yes or no — is NOT written down. It
 * leaves the entry exactly as it was and is retried on the next run, because
 * the scheduler treats anything but `pending` as no longer schedulable: one
 * blip recorded as `missing` would quietly close the retry path for that post
 * and nobody would notice until someone edited the file by hand. The run still
 * fails (exit 3) so the blip is visible; only a definite answer closes an
 * entry (exit 2 when a post did not publish).
 *
 * What Meta will not tell us: for a post that was scheduled, the exact second
 * it went live. scheduled_publish_time is the slot, created_time is when the
 * post was created, and neither is the publish moment. So a scheduled post
 * records its slot plus verified_at (when we confirmed it was out), and only a
 * post published directly — a story, which the API cannot schedule — records
 * published_at from created_time, which is then the real moment.
 *
 * Instagram entries are skipped: they are media ids that need the Instagram
 * token, not the Page token, and asking Graph for them with this token would
 * only produce a false "missing".
 *
 * Read-only by design: GET requests only. It cannot publish, schedule, edit or
 * delete anything, so it can never double-post.
 *
 * Env:
 *   PAGE_TOKEN     required (the repo secret the scheduling workflow already uses)
 *   GRAPH_VERSION  optional, default v27.0
 *   TZ_NAME        optional, default Africa/Cairo
 *   ONLY_DAY       optional YYYY-MM-DD, defaults to today in Cairo
 *
 * Exit: 0 all clear · 1 token unusable · 2 a post did not publish ·
 *       3 a check could not be completed (nothing written for it)
 */
import fs from 'node:fs';

const FILE = 'schedule/post_ids_state.json';
const TOKEN = (process.env.PAGE_TOKEN || '').trim();
const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const TZ_NAME = process.env.TZ_NAME || 'Africa/Cairo';
const TIMEOUT_MS = Number(process.env.GRAPH_TIMEOUT_MS || 20000);

if (!TOKEN) {
  console.error('error: PAGE_TOKEN is empty');
  process.exit(1);
}

const today = process.env.ONLY_DAY
  || new Date().toLocaleDateString('en-CA', { timeZone: TZ_NAME }); // YYYY-MM-DD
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

const FIELDS = 'is_published,scheduled_publish_time,created_time,permalink_url';
const iso = (secs) => new Date(secs * 1000).toISOString();

/* Graph codes that mean "this object is not there", as opposed to "ask again
 * later": 100 unsupported get / invalid id, 803 no such alias, subcode 33
 * object does not exist. Everything else that is not a readable answer is
 * treated as transient, so an unknown error can never close an entry. */
const NOT_FOUND_CODES = new Set([100, 803]);
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);

function classify(res, body, thrown) {
  if (thrown) return { kind: 'transient', failure: thrown.name === 'TimeoutError' ? `timeout after ${TIMEOUT_MS / 1000}s` : (thrown.message || String(thrown)) };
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

let changed = 0;
let checked = 0;
let skipped = 0;
let transient = 0;
let authFailed = false;

for (const [key, entry] of entries) {
  if (String(entry.kind || '').toLowerCase().startsWith('ig')) {
    console.log(`${key} (${entry.post_id}): skipped — Instagram media, not readable with the Page token`);
    skipped += 1;
    continue;
  }

  checked += 1;
  const url = `https://graph.facebook.com/${VERSION}/${encodeURIComponent(entry.post_id)}`
    + `?fields=${FIELDS}&access_token=${encodeURIComponent(TOKEN)}`;

  let res = null;
  let body = null;
  let thrown = null;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const text = await res.text();
    try { body = JSON.parse(text); } catch { body = null; }
  } catch (e) {
    thrown = e;
  }

  const { kind, failure } = classify(res, body, thrown);

  if (kind === 'auth') {
    // The token is unusable, so nothing this run says about any post is
    // trustworthy. Stop, keep the answers already gathered, and say so.
    console.error(`::error::Graph rejected PAGE_TOKEN — ${failure}`);
    authFailed = true;
    break;
  }

  if (kind === 'transient') {
    // Leave the entry exactly as it was: a blip must never look like a
    // verdict, because the scheduler reads `missing` as "stop retrying".
    transient += 1;
    console.log(`${key} (${entry.post_id}): not checked — ${failure} (entry left untouched, retried next run)`);
    continue;
  }

  const before = JSON.stringify(entry);

  if (kind === 'missing') {
    entry.status = 'missing';
    entry.check = { at: new Date().toISOString(), error: failure };
    console.log(`${key} (${entry.post_id}): missing — ${failure}`);
  } else if (body.is_published === true) {
    const slot = body.scheduled_publish_time;
    const alreadyPublished = entry.status === 'published';
    entry.status = 'published';
    delete entry.check;
    // A story cannot be scheduled through the API, so it is published live and
    // created_time is its real publish moment. A scheduled post only records
    // the slot it was published at.
    const live = String(entry.kind || '').toLowerCase() === 'story';
    if (slot) entry.scheduled_for_utc = iso(slot);
    if ((live || !slot) && body.created_time) entry.published_at = new Date(body.created_time).toISOString();
    // Only the run that saw it go out stamps verified_at; a later run must not
    // rewrite it, or every check would push a new commit for nothing.
    if (!alreadyPublished) entry.verified_at = new Date().toISOString();
    if (body.permalink_url) entry.permalink = body.permalink_url;
    console.log(`${key} (${entry.post_id}): published`
      + `${entry.published_at ? ` · ${entry.published_at}` : ''}`
      + `${entry.scheduled_for_utc ? ` · slot ${entry.scheduled_for_utc}` : ''}`
      + `${entry.permalink ? ` · ${entry.permalink}` : ''}`);
  } else if (body.scheduled_publish_time && body.scheduled_publish_time * 1000 > now) {
    entry.status = 'scheduled';
    entry.scheduled_for_utc = iso(body.scheduled_publish_time);
    delete entry.check;
    console.log(`${key} (${entry.post_id}): scheduled · ${entry.scheduled_for_utc}`);
  } else {
    // The slot has passed (or there is no schedule at all) and Meta still says
    // the post is not published. That is a definite answer.
    entry.status = 'failed';
    entry.check = {
      at: new Date().toISOString(),
      reason: body.scheduled_publish_time
        ? 'slot passed, post still unpublished'
        : 'post is not published and carries no schedule',
    };
    console.log(`${key} (${entry.post_id}): failed — ${entry.check.reason}`);
  }

  if (JSON.stringify(entry) !== before) changed += 1;
}

if (changed > 0) {
  state.updated_at = new Date().toISOString();
  fs.writeFileSync(FILE, JSON.stringify(state, null, 1) + '\n');
  console.log(`checked ${checked} · skipped ${skipped} · not checked ${transient} · changed ${changed}`);
} else {
  console.log(`checked ${checked} · skipped ${skipped} · not checked ${transient} · nothing changed, file untouched`);
}

const failed = entries.filter(([, v]) => v.status === 'failed' || v.status === 'missing');
if (authFailed) process.exit(1);
if (failed.length) {
  // Loud on purpose: a slot that did not go out should fail the run, so the
  // machine notices instead of the person who owns the page.
  console.error(`::error::${failed.length} post(s) did not publish: ${failed.map(([k]) => k).join(', ')}`);
  process.exit(2);
}
if (transient > 0) {
  // Non-zero on purpose, so a blip is visible in the run — but nothing was
  // written, so the next run simply asks again.
  console.error(`::error::${transient} check(s) could not be completed — entries left untouched, retried on the next run`);
  process.exit(3);
}
