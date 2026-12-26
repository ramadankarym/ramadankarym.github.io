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
 *   missing    Graph does not know the id (deleted, or not visible to the
 *              token); the error is kept under check
 *
 * A run that finds anything failed or missing exits 2 with an ::error:: line,
 * so the failure lands in the Actions run instead of on the person who owns
 * the page.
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
 */
import fs from 'node:fs';

const FILE = 'schedule/post_ids_state.json';
const TOKEN = (process.env.PAGE_TOKEN || '').trim();
const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const TZ_NAME = process.env.TZ_NAME || 'Africa/Cairo';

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

let changed = 0;
let checked = 0;
let skipped = 0;
for (const [key, entry] of entries) {
  if (String(entry.kind || '').toLowerCase().startsWith('ig')) {
    console.log(`${key} (${entry.post_id}): skipped — Instagram media, not readable with the Page token`);
    skipped += 1;
    continue;
  }

  checked += 1;
  const url = `https://graph.facebook.com/${VERSION}/${encodeURIComponent(entry.post_id)}`
    + `?fields=${FIELDS}&access_token=${encodeURIComponent(TOKEN)}`;

  let body = null;
  let failure = '';
  let authFailure = false;
  try {
    const res = await fetch(url);
    body = await res.json();
    if (!res.ok || body.error) {
      failure = body?.error?.message || `HTTP ${res.status}`;
      // 190 = the token itself is unusable. That says nothing about the post,
      // so it must never be written down as a post status.
      authFailure = body?.error?.code === 190 || /access token/i.test(failure);
    }
  } catch (e) {
    failure = e.message;
  }

  if (authFailure) {
    console.error(`::error::Graph rejected PAGE_TOKEN — ${failure}`);
    process.exit(1);
  }

  const before = JSON.stringify(entry);

  if (failure) {
    // An id Graph cannot read is a real answer, not a crash: the post was
    // deleted, or the token cannot see it. Say so and keep going.
    entry.status = 'missing';
    entry.check = { at: new Date().toISOString(), error: failure };
    console.log(`${key} (${entry.post_id}): missing — ${failure}`);
  } else if (body.is_published === true) {
    const slot = body.scheduled_publish_time;
    entry.status = 'published';
    delete entry.check;
    // A story cannot be scheduled through the API, so it is published live and
    // created_time is its real publish moment. A scheduled post only records
    // the slot it was published at.
    const live = String(entry.kind || '').toLowerCase() === 'story';
    if (slot) entry.scheduled_for_utc = iso(slot);
    if ((live || !slot) && body.created_time) entry.published_at = new Date(body.created_time).toISOString();
    entry.verified_at = new Date().toISOString();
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
    // the post is not published.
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

state.updated_at = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(state, null, 1) + '\n');
console.log(`checked ${checked} · skipped ${skipped} · changed ${changed}`);

const failed = entries.filter(([, v]) => v.status === 'failed' || v.status === 'missing');
if (failed.length) {
  // Loud on purpose: a slot that did not go out should fail the run, so the
  // machine notices instead of the person who owns the page.
  console.error(`::error::${failed.length} post(s) did not publish: ${failed.map(([k]) => k).join(', ')}`);
  process.exit(2);
}
