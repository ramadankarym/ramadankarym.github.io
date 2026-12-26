#!/usr/bin/env node
/* Read-back for the day's Facebook posts.
 *
 * The schedule file records a post id when it schedules a post, and nothing
 * ever updates it afterwards — so "did that post actually publish?" had no
 * answer from our side, and the only way to know was to open the page.
 *
 * This script asks Graph, once the slot has passed, for every entry of today
 * that carries a post id, and writes the truth back to
 * schedule/post_ids_state.json: published (with the real publish time and the
 * permalink), scheduled (slot still ahead), failed (slot passed and the post
 * is still not published), or missing (Graph no longer knows the id).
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

const entries = Object.entries(state.items).filter(([key, v]) => key.startsWith(today) && v && v.post_id);
if (!entries.length) {
  console.log(`nothing with a post id for ${today}`);
  process.exit(0);
}

const FIELDS = 'is_published,scheduled_publish_time,created_time,permalink_url';

let changed = 0;
for (const [key, entry] of entries) {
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

  const before = JSON.stringify(entry);

  if (authFailure) {
    console.error(`::error::Graph rejected PAGE_TOKEN — ${failure}`);
    process.exit(1);
  }

  if (failure) {
    // An id Graph cannot read is a real answer, not a crash: the post was
    // deleted, or the token cannot see it. Say so and keep going.
    entry.status = 'missing';
    entry.check = { at: new Date().toISOString(), error: failure };
    console.log(`${key} (${entry.post_id}): missing — ${failure}`);
  } else {
    const scheduledMs = body.scheduled_publish_time ? body.scheduled_publish_time * 1000 : null;
    if (body.is_published === true) {
      entry.status = 'published';
      entry.published_at = scheduledMs ? new Date(scheduledMs).toISOString() : (body.created_time || null);
      if (body.permalink_url) entry.permalink = body.permalink_url;
    } else if (scheduledMs && scheduledMs > now) {
      entry.status = 'scheduled';
      entry.scheduled_for_utc = new Date(scheduledMs).toISOString();
    } else {
      // Slot passed (or no time at all) and Meta still says it is not published.
      entry.status = 'failed';
      entry.check = {
        at: new Date().toISOString(),
        reason: scheduledMs ? 'slot passed, post still unpublished' : 'post is not published and carries no schedule',
      };
    }
    console.log(`${key} (${entry.post_id}): ${entry.status}`
      + `${entry.published_at ? ` · ${entry.published_at}` : ''}`
      + `${entry.permalink ? ` · ${entry.permalink}` : ''}`);
  }

  if (JSON.stringify(entry) !== before) changed += 1;
}

state.updated_at = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(state, null, 1) + '\n');
console.log(`checked ${entries.length} · changed ${changed}`);

const failed = entries.filter(([, v]) => v.status === 'failed' || v.status === 'missing');
if (failed.length) {
  // Loud on purpose: a slot that did not go out should fail the run, so the
  // machine notices instead of the person who owns the page.
  console.error(`::error::${failed.length} post(s) did not publish: ${failed.map(([k]) => k).join(', ')}`);
  process.exit(2);
}
