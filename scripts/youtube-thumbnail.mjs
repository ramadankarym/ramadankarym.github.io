#!/usr/bin/env node
// يرفع الغلاف المعتمد على فيديو يوتيوب عبر YouTube Data API (thumbnails.set).
//
// التشغيل:
//   YOUTUBE_ACCESS_TOKEN=... node scripts/youtube-thumbnail.mjs \
//     --video sCt9LZjmYNo --cover schedule-images/cover_2026-12-31_1280x720.png
//
// من غير توكن، السكربت بيقف بكود ٣ ورسالة واضحة — لأن الرفع على يوتيوب
// محتاج OAuth (scope: https://www.googleapis.com/auth/youtube.force-ssl)
// ومفيش توكن في الريبو. لحد ما يتوفر، الغلاف على يوتيوب بيتحط يدوي من الاستوديو.

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const video = arg('video') || process.env.YOUTUBE_VIDEO_ID;
const cover = arg('cover') || process.env.YOUTUBE_COVER;
const token = process.env.YOUTUBE_ACCESS_TOKEN;

if (!video || !cover) {
  console.error('ناقص --video أو --cover (أو YOUTUBE_VIDEO_ID / YOUTUBE_COVER)');
  process.exit(2);
}
if (!token) {
  console.error('مفيش YOUTUBE_ACCESS_TOKEN — رفع الغلاف على يوتيوب محتاج OAuth (youtube.force-ssl). '
    + 'الملف جاهز والغلاف موجود، بس مفيش توكن. لحد ما يتوفر، الغلاف بيتحط من استوديو يوتيوب.');
  process.exit(3);
}

const bytes = readFileSync(cover);
const type = cover.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
if (bytes.length > 2 * 1024 * 1024) {
  console.error(`الغلاف ${basename(cover)} أكبر من 2MB (${bytes.length} بايت) — يوتيوب بيرفضه`);
  process.exit(4);
}

const boundary = '----rkthumb' + Date.now();
const head = Buffer.from(
  `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${basename(cover)}"\r\n`
  + `Content-Type: ${type}\r\n\r\n`,
);
const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
const body = Buffer.concat([head, bytes, tail]);

const res = await fetch(
  `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(video)}&uploadType=multipart`,
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
  },
);
const json = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`thumbnails.set فشل: HTTP ${res.status} ${json?.error?.message || ''}`);
  process.exit(1);
}
console.log(`COVER_OK ${video} <- ${cover} (${bytes.length} بايت)`);
