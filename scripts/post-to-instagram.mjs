#!/usr/bin/env node
// Publishes the Instagram slots of the daily package through the Graph API.
//
// Why this exists: the Instagram Content Publishing API has no scheduling of
// its own — POST /<IG_ID>/media takes no scheduled_publish_time — so an
// Instagram slot only goes out if something runs at its time. Until this
// workflow, that something was a person running ig_publish.py by hand, and the
// 8:45 reel was missed on 19 and 28 December. This is the same shape the
// Facebook workflow already uses for the 19:00 story: the run that arrives
// before a slot waits for it and publishes it there.
//
// Reads schedule/posts.json. An entry opts in with an "instagram" object:
//
//   "instagram": {
//     "when": "2026-12-29T20:45",          // Cairo local time, like "when"
//     "kind": "reel" | "image",
//     "media": "schedule-videos/reel_39_2026-12-29.mp4",   // optional
//     "caption": "…"                        // optional; falls back to "text"
//   }
//
// Without "media" the entry's own "video" (reel) or "image" (image) is used.
// Without "caption" the entry's "text" is used. An entry with no "instagram"
// object is left alone.
//
// Env:
//   IG_SYSTEM_USER_TOKEN  System user token with instagram_basic +
//                         instagram_content_publish. Missing = nothing is
//                         published, and the run stays green so a queue push
//                         never goes red over a secret that has not landed yet.
//   DRY_RUN               "true" = print the plan, publish nothing (default).
//   ONLY_ID               Optional: handle only this entry id.
//   MAX_WAIT_S            Optional, default 18000 (5h): how long a run may hold
//                         for a slot. Longer than that and the run leaves the
//                         slot to a later fire.
//   MAX_LATE_S            Optional, default 21600 (6h): how late a slot may
//                         still go out. Older than that and it is skipped, so a
//                         forgotten entry is never resurrected days later.
//   CHECK_ONLY            "true" = resolve the Instagram account with the token
//                         and print it, publish nothing. This is how the token
//                         in the repo secret is proven to work.
//   GRAPH_VERSION         Optional, default v21.0.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'schedule/posts.json';
const STATE_FILE = 'schedule/post_ids_state.json';
const GRAPH = `https://graph.facebook.com/${process.env.GRAPH_VERSION || 'v21.0'}`;

// ---------------------------------------------------------------- time zones
export function tzOffsetMs(date, tz) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const hour = p.hour === '24' ? 0 : Number(p.hour);
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), hour, Number(p.minute), Number(p.second));
  return asUtc - date.getTime();
}

// "2026-12-29T20:45" in Cairo -> the UTC instant it names.
export function zonedToUtc(local, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(local || ''));
  if (!m) return null;
  const [, Y, M, D, h, mi] = m.map(Number);
  const wall = Date.UTC(Y, M - 1, D, h, mi, 0);
  let ts = wall;
  for (let i = 0; i < 3; i += 1) {
    const next = wall - tzOffsetMs(new Date(ts), tz);
    if (next === ts) break;
    ts = next;
  }
  return new Date(ts);
}

// ---------------------------------------------------------------- the plan
export function instagramEntries(doc) {
  const posts = Array.isArray(doc?.posts) ? doc.posts : [];
  return posts
    .filter((p) => p && p.instagram && typeof p.instagram === 'object')
    .map((p) => {
      const ig = p.instagram;
      const kind = ig.kind === 'image' ? 'image' : 'reel';
      const media = ig.media || (kind === 'reel' ? p.video : p.image) || '';
      const caption = typeof ig.caption === 'string' && ig.caption.trim()
        ? ig.caption
        : (p.text || '');
      return {
        id: String(p.id || ''),
        stateKey: `${p.id}-ig`,
        kind,
        when: ig.when || p.when,
        media,
        caption,
      };
    })
    .filter((e) => e.id && e.when && e.media);
}

export function mediaUrl(base, media) {
  return `${String(base || '').replace(/\/+$/, '')}/${String(media || '').replace(/^\/+/, '')}`;
}

export function dueAt(entry, tz) {
  return zonedToUtc(entry.when, tz);
}

// ---------------------------------------------------------------- graph calls
function makeClient(token) {
  const scrub = (s) => String(s || '').split(token).join('<token>');

  async function call(path, params = {}, method = 'GET') {
    const q = new URLSearchParams({ ...params, access_token: token });
    const url = method === 'GET' ? `${GRAPH}/${path}?${q}` : `${GRAPH}/${path}`;
    const res = await fetch(url, method === 'GET' ? {} : { method: 'POST', body: q });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = body?.error || {};
      return { ok: false, error: scrub(`HTTP ${res.status} code=${e.code ?? '-'} ${e.message || ''}`.trim()) };
    }
    return { ok: true, data: body };
  }
  return { call };
}

async function publishOne(client, entry, base, igUserId) {
  const url = mediaUrl(base, entry.media);
  const params = entry.kind === 'reel'
    ? { media_type: 'REELS', video_url: url, caption: entry.caption, share_to_feed: 'true' }
    : { image_url: url, caption: entry.caption };

  const made = await client.call(`${igUserId}/media`, params, 'POST');
  if (!made.ok) return { ok: false, step: 'container', error: made.error };
  const container = made.data.id;

  if (entry.kind === 'reel') {
    let finished = false;
    for (let i = 0; i < 40; i += 1) {
      const st = await client.call(container, { fields: 'status_code' });
      if (!st.ok) break;
      const code = st.data.status_code;
      if (code === 'FINISHED') { finished = true; break; }
      if (code === 'ERROR' || code === 'EXPIRED') {
        return { ok: false, step: 'processing', error: `${code} ${st.data.status || ''}`.trim() };
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
    if (!finished) return { ok: false, step: 'processing', error: 'container still processing after 200s' };
  }

  let pub = await client.call(`${igUserId}/media_publish`, { creation_id: container }, 'POST');
  // 9007: a finished container can still refuse the first publish attempt.
  for (let i = 0; i < 4 && !pub.ok && String(pub.error).includes('9007'); i += 1) {
    await new Promise((r) => setTimeout(r, 5000));
    pub = await client.call(`${igUserId}/media_publish`, { creation_id: container }, 'POST');
  }
  if (!pub.ok) return { ok: false, step: 'publish', error: pub.error, container };

  const id = pub.data.id;
  const info = await client.call(id, { fields: 'permalink,media_type,timestamp' });
  return {
    ok: true,
    media_id: id,
    container,
    permalink: info.ok ? info.data.permalink : '',
    media_type: info.ok ? info.data.media_type : '',
    published_at: info.ok ? info.data.timestamp : new Date().toISOString(),
  };
}

// ---------------------------------------------------------------- runner
function loadState() {
  try { return JSON.parse(readFileSync(STATE_FILE, 'utf8')) || {}; } catch { return {}; }
}

function saveState(state) {
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

async function main() {
  const doc = JSON.parse(readFileSync(FILE, 'utf8'));
  const tz = doc.timezone || 'Africa/Cairo';
  const base = doc.site_base_url || 'https://ramadankarym.github.io';
  const pageId = process.env.PAGE_ID || doc.page_id;
  const token = (process.env.IG_SYSTEM_USER_TOKEN || '').trim();
  const dry = String(process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
  const only = (process.env.ONLY_ID || '').trim();
  const maxWaitS = Number(process.env.MAX_WAIT_S || 18000);
  const checkOnly = String(process.env.CHECK_ONLY || '').toLowerCase() === 'true';
  const maxLateS = Number(process.env.MAX_LATE_S || 21600);

  if (checkOnly) {
    if (!token) {
      console.error('FAIL: IG_SYSTEM_USER_TOKEN is not set — the repo secret is missing.');
      return 1;
    }
    const client = makeClient(token);
    let igUserId = (process.env.IG_USER_ID || '').trim();
    if (!igUserId && pageId) {
      const page = await client.call(pageId, { fields: 'name,instagram_business_account' });
      if (!page.ok) { console.error(`FAIL page read: ${page.error}`); return 1; }
      igUserId = page.data?.instagram_business_account?.id || '';
      console.log(`page: ${page.data?.name || '?'} | instagram_business_account: ${igUserId || 'NONE'}`);
    }
    if (!igUserId) { console.error('FAIL: no Instagram business account resolved.'); return 1; }
    const me = await client.call(igUserId, { fields: 'username,followers_count,media_count' });
    if (!me.ok) { console.error(`FAIL account read: ${me.error}`); return 1; }
    console.log(`OK token works — instagram: ${me.data.username} | followers ${me.data.followers_count} | media ${me.data.media_count}`);
    return 0;
  }

  const state = loadState();
  state.items = state.items || {};

  let entries = instagramEntries(doc).filter((e) => !state.items[e.stateKey]?.post_id);
  if (only) entries = entries.filter((e) => e.id === only);

  const now = Date.now();
  const plan = [];
  for (const e of entries) {
    const due = dueAt(e, tz);
    if (!due) { console.log(`skip ${e.id}: "when" is not a date I can read (${e.when})`); continue; }
    const waitS = Math.round((due.getTime() - now) / 1000);
    if (waitS > maxWaitS) { console.log(`skip ${e.id}: due in ${Math.round(waitS / 60)} min, beyond MAX_WAIT_S`); continue; }
    if (-waitS > maxLateS && !only) { console.log(`skip ${e.id}: ${Math.round(-waitS / 3600)}h late, beyond MAX_LATE_S`); continue; }
    plan.push({ ...e, due, waitS });
  }

  if (plan.length === 0) {
    console.log('instagram: nothing due in this run.');
    return 0;
  }
  for (const e of plan) {
    console.log(`plan ${e.id} ${e.kind} at ${e.when} (${e.waitS <= 0 ? 'due now' : `${e.waitS}s away`}) ${mediaUrl(base, e.media)}`);
  }

  if (dry) {
    console.log(`DRY_RUN: ${plan.length} slot(s) would publish. Nothing was posted.`);
    return 0;
  }
  if (!token) {
    console.log('::warning title=Instagram token missing::IG_SYSTEM_USER_TOKEN is not set, so nothing was published. Add it as a repo secret and the next run will publish the due slots.');
    console.log('instagram: no token — nothing published.');
    return 0;
  }

  const client = makeClient(token);
  let igUserId = (process.env.IG_USER_ID || '').trim();
  if (!igUserId && pageId) {
    const page = await client.call(pageId, { fields: 'instagram_business_account' });
    if (page.ok) igUserId = page.data?.instagram_business_account?.id || '';
  }
  if (!igUserId) {
    console.error('FAIL: could not resolve the Instagram business account (set IG_USER_ID or check the token).');
    return 1;
  }

  let failures = 0;
  for (const e of plan) {
    const wait = e.due.getTime() - Date.now();
    if (wait > 0) {
      console.log(`holding ${Math.round(wait / 1000)}s for ${e.id}`);
      await new Promise((r) => setTimeout(r, wait));
    }
    const out = await publishOne(client, e, base, igUserId);
    if (!out.ok) {
      failures += 1;
      console.error(`FAIL ${e.id} at ${out.step}: ${out.error}`);
      continue;
    }
    state.items[e.stateKey] = {
      post_id: out.media_id,
      kind: e.kind,
      status: 'published',
      published_at: out.published_at,
      permalink: out.permalink,
      media_type: out.media_type,
      container_id: out.container,
    };
    saveState(state);
    console.log(`OK ${e.id} -> ${out.media_id} ${out.permalink}`);
  }
  return failures ? 1 : 0;
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().then((code) => process.exit(code)).catch((e) => {
    console.error('FAIL', e && e.message ? e.message : e);
    process.exit(1);
  });
}
