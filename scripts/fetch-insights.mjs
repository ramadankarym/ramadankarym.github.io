#!/usr/bin/env node
// Read-only snapshot of Page and post performance from the Meta Graph API.
// It never posts, edits, deletes or schedules anything: GET requests only.
// Writes stats/page-insights.json, which the workflow commits.
//
// Env:
//   PAGE_TOKEN     Page access token (repo secret). Needs read_insights.
//   PAGE_ID        Optional; defaults to page_id in schedule/posts.json.
//   GRAPH_VERSION  Optional, default v27.0.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const TOKEN = (process.env.PAGE_TOKEN || '').trim();
const OUT = 'stats/page-insights.json';
const MAX_POSTS = 40;
const MAX_HISTORY = 60;

if (!TOKEN) {
  console.error('PAGE_TOKEN is missing.');
  process.exit(1);
}

function readPageId() {
  try {
    const j = JSON.parse(readFileSync('schedule/posts.json', 'utf8'));
    return String(j.page_id || '');
  } catch {
    return '';
  }
}

const pageId = (process.env.PAGE_ID || readPageId()).trim();
if (!pageId) {
  console.error('No page id: set PAGE_ID or keep page_id in schedule/posts.json.');
  process.exit(1);
}

async function g(path, params = {}) {
  const url = new URL(`https://graph.facebook.com/${VERSION}/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  url.searchParams.set('access_token', TOKEN);
  const res = await fetch(url);
  const json = await res.json().catch(() => ({ error: { message: 'non-JSON response' } }));
  if (!res.ok || json.error) {
    const e = json.error || {};
    throw new Error(`${path}: ${e.message || res.status} (code ${e.code ?? '?'}${e.error_subcode ? `/${e.error_subcode}` : ''})`);
  }
  return json;
}

async function soft(path, params) {
  try {
    return { ok: true, data: await g(path, params) };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}

function ymd(d) {
  return d.toISOString().slice(0, 10);
}

async function main() {
  const now = new Date();

  // 1) What the token can actually do. Recorded so a missing read_insights
  //    shows up as a fact in the file instead of a mystery on report day.
  const tokenInfo = await soft('debug_token', { input_token: TOKEN });
  const token = tokenInfo.ok
    ? {
        valid: Boolean(tokenInfo.data.data?.is_valid),
        scopes: tokenInfo.data.data?.scopes || [],
        expires_at: tokenInfo.data.data?.expires_at ?? null,
        app_id: tokenInfo.data.data?.app_id ?? null,
      }
    : { valid: null, scopes: [], error: tokenInfo.error };

  // 2) Page basics.
  const pageRes = await soft(pageId, { fields: 'name,followers_count,fan_count,link' });
  const page = pageRes.ok
    ? {
        id: pageRes.data.id || pageId,
        name: pageRes.data.name || null,
        followers: pageRes.data.followers_count ?? null,
        fans: pageRes.data.fan_count ?? null,
        link: pageRes.data.link || null,
      }
    : { id: pageId, error: pageRes.error };

  // 3) Page-level daily series for the last 30 days. Metric names moved in
  //    2025-26: page_media_view replaced page_impressions.
  const since = Math.floor(new Date(now.getTime() - 30 * 864e5).getTime() / 1000);
  const until = Math.floor(now.getTime() / 1000);
  const pageInsights = await soft(`${pageId}/insights`, {
    metric: 'page_media_view,page_post_engagements',
    period: 'day',
    since,
    until,
  });

  // 4) Recent posts with their public engagement counters.
  const postsRes = await soft(`${pageId}/posts`, {
    fields:
      'id,created_time,permalink_url,message,shares,' +
      'comments.summary(true).limit(0),reactions.summary(true).limit(0)',
    limit: MAX_POSTS,
  });

  const posts = [];
  if (postsRes.ok) {
    for (const p of postsRes.data.data || []) {
      // 5) Insights per post. Kept separate so one metric the token cannot
      //    read does not throw away the rest of the post's numbers.
      const ins = await soft(`${p.id}/insights`, {
        metric: 'post_media_view,post_total_media_view_unique,post_video_views',
        period: 'lifetime',
      });
      const metrics = {};
      if (ins.ok) {
        for (const m of ins.data.data || []) {
          metrics[m.name] = m.values?.[0]?.value ?? null;
        }
      }
      posts.push({
        id: p.id,
        created_time: p.created_time || null,
        permalink_url: p.permalink_url || null,
        message: p.message || '',
        shares: p.shares?.count ?? 0,
        reactions: p.reactions?.summary?.total_count ?? null,
        comments: p.comments?.summary?.total_count ?? null,
        metrics,
        metrics_error: ins.ok ? null : ins.error,
      });
    }
  }

  // 6) Carry a short daily history so week-over-week movement is readable.
  let history = [];
  if (existsSync(OUT)) {
    try {
      const prev = JSON.parse(readFileSync(OUT, 'utf8'));
      if (Array.isArray(prev.history)) history = prev.history;
    } catch {
      history = [];
    }
  }
  const byPost = {};
  for (const p of posts) {
    byPost[p.id] = {
      v: p.metrics.post_media_view ?? null,
      u: p.metrics.post_total_media_view_unique ?? null,
      vid: p.metrics.post_video_views ?? null,
      r: p.reactions,
      c: p.comments,
      s: p.shares,
    };
  }
  const day = ymd(now);
  history = history.filter((h) => h && h.date !== day);
  history.push({ date: day, at: now.toISOString(), by_post: byPost });
  history = history.slice(-MAX_HISTORY);

  const out = {
    updated_at: now.toISOString(),
    graph_version: VERSION,
    token,
    page,
    page_insights: pageInsights.ok
      ? { series: pageInsights.data.data || [] }
      : { error: pageInsights.error },
    posts,
    posts_error: postsRes.ok ? null : postsRes.error,
    history,
  };

  mkdirSync('stats', { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(
    `Wrote ${OUT}: ${posts.length} posts, scopes=${(token.scopes || []).join(',') || 'unknown'}` +
      (postsRes.ok ? '' : `, posts_error=${postsRes.error}`)
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
