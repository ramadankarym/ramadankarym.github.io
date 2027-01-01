#!/usr/bin/env node
// بيطبع آخر بوستات الصفحة من ميتا — للتأكد إن سطر معيّن نزل فعلًا.
// التشغيل: PAGE_TOKEN=... node scripts/fb-recent-posts.mjs [limit]
const TOKEN = process.env.PAGE_TOKEN;
// نفس نسخة البايبلاين (schedule-posts.mjs:82) — v27.0
const VERSION = (process.env.GRAPH_VERSION || 'v27.0').trim();
const limit = Number(process.argv[2] || 10);

if (!TOKEN) {
  console.error('مفيش PAGE_TOKEN');
  process.exit(3);
}

const fields = 'id,created_time,message,permalink_url,status_type';
const pageId = process.env.PAGE_ID || '1466390256827471';

// PAGE_TOKEN في الأسرار توكن مستخدم، مش توكن صفحة (السكربتات بتبادله قبل أي
// نداء — شوف schedule-posts.mjs:333). فبنجيب توكن الصفحة الأول.
async function pageToken() {
  const url = `https://graph.facebook.com/${VERSION}/${pageId}?fields=access_token&access_token=${encodeURIComponent(TOKEN)}`;
  const j = await fetch(url).then((r) => r.json()).catch(() => ({}));
  if (j?.access_token) return j.access_token;
  console.log(`EXCHANGE: فشل — ${j?.error?.message || 'بدون رد'} (code ${j?.error?.code || '?'})`);
  return null;
}

const pt = await pageToken();
if (!pt) process.exit(1);
console.log('EXCHANGE: توكن الصفحة اتجاب');

const candidates = [`${pageId}/posts`, `${pageId}/published_posts`, `${pageId}/feed`];
for (const path of candidates) {
  const url = `https://graph.facebook.com/${VERSION}/${path}?limit=${limit}&fields=${fields}&access_token=${encodeURIComponent(pt)}`;
  const json = await fetch(url).then((r) => r.json()).catch(() => ({}));
  if (json.error) {
    console.log(`EDGE ${path}: error — ${json.error.message} (code ${json.error.code})`);
    continue;
  }
  const items = json.data || [];
  console.log(`EDGE ${path}: ${items.length} posts`);
  if (!items.length) continue;
  for (const p of items) {
    const msg = String(p.message || '').replace(/\s+/g, ' ').slice(0, 80);
    console.log(`- ${p.created_time} | ${p.id} | ${p.status_type || '?'} | ${p.permalink_url || ''} | ${msg}`);
  }
  break;
}
