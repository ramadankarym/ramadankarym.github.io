#!/usr/bin/env node
// Record how far each published post actually travelled: shares first, then
// comments and reactions. Shares are the number that matters (Hamada, 18 Dec
// 2026: «عايزين نفوق لتطوير المشروع»).
//
// Reads schedule/posts.json, asks the Graph API for every entry that carries a
// post_id, and writes schedule/shares.json:
//   { "generated_at": "...", "posts": [ {id, when, kind, post_id, shares, comments, reactions, permalink} ] }
//
// Runs inside the Schedule Facebook Page posts workflow, where PAGE_TOKEN is
// already available. Never prints the token; never logs a raw API response that
// contains one.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const TOKEN = process.env.PAGE_TOKEN;
const OUT = 'schedule/shares.json';
const POSTS = 'schedule/posts.json';

if (!TOKEN) {
  console.error('PAGE_TOKEN is not set; nothing recorded.');
  process.exit(0);
}

const posts = JSON.parse(readFileSync(POSTS, 'utf8')).posts || [];
const targets = posts.filter((p) => p.post_id && ['published', 'scheduled'].includes(p.status));

async function api(path) {
  const sep = path.includes('?') ? '&' : '?';
  const url = `https://graph.facebook.com/v21.0/${path}${sep}access_token=${TOKEN}`;
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok || body.error) {
    return { error: (body.error && body.error.message) || `HTTP ${res.status}` };
  }
  return body;
}

const rows = [];
for (const p of targets) {
  const id = p.post_id;
  const data = await api(
    `${id}?fields=shares,comments.summary(true).limit(0),reactions.summary(true).limit(0),permalink_url`
  );
  if (data.error) {
    rows.push({ id: p.id, when: p.when, kind: p.kind, post_id: id, error: data.error });
    continue;
  }
  rows.push({
    id: p.id,
    when: p.when,
    kind: p.kind,
    post_id: id,
    shares: (data.shares && data.shares.count) || 0,
    comments: (data.comments && data.comments.summary && data.comments.summary.total_count) || 0,
    reactions: (data.reactions && data.reactions.summary && data.reactions.summary.total_count) || 0,
    permalink: data.permalink_url || null,
  });
  console.log(
    `${p.when} ${p.id}: shares=${rows[rows.length - 1].shares} comments=${rows[rows.length - 1].comments} reactions=${rows[rows.length - 1].reactions}`
  );
}

const out = { generated_at: new Date().toISOString(), posts: rows };
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
const total = rows.reduce((n, r) => n + (r.shares || 0), 0);
console.log(`recorded ${rows.length} posts, ${total} shares in total -> ${OUT}`);
