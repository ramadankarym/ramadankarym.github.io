#!/usr/bin/env node
// Post the day's reel to TikTok through Buffer's GraphQL API.
//
// Why Buffer: TikTok's own Content Posting API only publishes publicly for an
// audited app, and TikTok rejects single-account tools at audit. Buffer is an
// audited API client, so a free Buffer account + one OAuth connection is the
// only route that publishes without a person in the loop.
//
// Env:
//   BUFFER_API_KEY        required (repo secret)
//   TIKTOK_CHANNEL_ID     required (repo variable; the Buffer channel id)
//   BUFFER_ORG_ID         optional; read from the API when missing
//   DRY_RUN=1             build and print the payload, post nothing
//   ONLY_ID               optional post id, e.g. 2026-12-23-2045-reel
//   POST_TIME=22:00       Cairo wall-clock publish time (default 22:00)
//   THUMB_OFFSET_MS=0     TikTok cover = this frame of the video
//   TZ_NAME=Africa/Cairo  timezone for the slot

import { readFile, writeFile, stat } from "node:fs/promises";
import { createReadStream, existsSync, mkdtempSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { slotDate } from '../tools/lib/slot-date.mjs';

const API = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads";
const KEY = process.env.BUFFER_API_KEY || "";
const CHANNEL = process.env.TIKTOK_CHANNEL_ID || "";
const DRY = /^(1|true|yes)$/i.test(process.env.DRY_RUN || "");
const ONLY = (process.env.ONLY_ID || "").trim();
const EVENT = (process.env.EVENT_NAME || "").trim();
const POST_TIME = process.env.POST_TIME || "22:00";
const THUMB_OFFSET_MS = Number(process.env.THUMB_OFFSET_MS || 0);
const TZ_NAME = process.env.TZ_NAME || "Africa/Cairo";
const STATE_PATH = "schedule/tiktok_state.json";
const POSTS_PATH = "schedule/posts.json";

if (!KEY) fail("BUFFER_API_KEY is empty");
if (!CHANNEL && !DRY) fail("TIKTOK_CHANNEL_ID is empty");

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

async function gql(query, variables) {
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const text = await res.text();
  // Buffer answers 401/403 with a JSON body that has neither `errors` nor
  // `data` ({"message":"Unauthorized"}). Parsing that as a success turned an
  // auth failure into "Cannot read properties of undefined (reading
  // 'account')" several lines later. Report what Buffer actually said.
  if (!res.ok) {
    fail(`Buffer HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}: ${text.slice(0, 300)}`);
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    fail(`Buffer returned non-JSON (${res.status}): ${text.slice(0, 300)}`);
  }
  if (json.errors?.length) {
    fail(`Buffer GraphQL error: ${json.errors.map((e) => e.message).join(" | ")}`);
  }
  if (!json.data) fail(`Buffer returned no data (${res.status}): ${text.slice(0, 300)}`);
  return json.data;
}

// Cairo wall clock -> UTC ISO. Reads the zone offset from the platform's tz
// database, so DST is handled and the result does not depend on the runner's
// own TZ (a local box set to Cairo would otherwise cancel the offset out).
function cairoSlotToUtcIso(dateStr, hhmm) {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [hh, mi] = hhmm.split(":").map(Number);
  const target = Date.UTC(y, mo - 1, d, hh, mi, 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ_NAME,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  let ts = target;
  for (let i = 0; i < 3; i += 1) {
    const parts = fmt.formatToParts(new Date(ts));
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    const wallAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
    ts += target - wallAsUtc;
  }
  return new Date(ts).toISOString();
}

// Buffer rejects more than 5 hashtags on a TikTok post. Keep the caption's own
// order but make sure the three hashtags the project actually relies on survive
// first, then fill up to the limit in the order they appear.
const PRIORITY_TAGS = ["#رمضان_كريم", "#عداد_رمضان", "#كم_باقي"];
const MAX_TAGS = 5;

function fitCaption(text) {
  const tags = text.match(/#[^\s#]+/g) || [];
  if (tags.length <= MAX_TAGS) return { text, dropped: [] };
  const keep = [];
  for (const tag of PRIORITY_TAGS) {
    if (tags.includes(tag) && !keep.includes(tag)) keep.push(tag);
  }
  for (const tag of tags) {
    if (keep.length >= MAX_TAGS) break;
    if (!keep.includes(tag)) keep.push(tag);
  }
  const dropped = tags.filter((tag) => !keep.includes(tag));
  let out = text;
  for (const tag of dropped) out = out.replace(tag, "").replace(/[ \t]{2,}/g, " ");
  return { text: out.trim(), dropped };
}

async function uploadVideo(path, orgId) {
  const info = await stat(path);
  const md = [
    `filename ${Buffer.from(basename(path)).toString("base64")}`,
    `organizationId ${Buffer.from(orgId).toString("base64")}`,
  ].join(",");
  const res = await fetch(UPLOADS, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KEY}`,
      "Tus-Resumable": "1.0.0",
      "Content-Type": "application/offset+octet-stream",
      "Upload-Length": String(info.size),
      "Upload-Metadata": md,
    },
    body: createReadStream(path),
    duplex: "half",
  });
  const text = await res.text();
  if (res.status !== 201) fail(`asset upload failed (${res.status}): ${text.slice(0, 300)}`);
  const asset = JSON.parse(text);
  if (!asset.id) fail(`asset upload returned no id: ${text.slice(0, 300)}`);
  return asset.id;
}

const CREATE_POST = `mutation CreatePost($input: CreatePostInput!) {
  createPost(input: $input) {
    ... on PostActionSuccess { post { id dueAt status } }
    ... on MutationError { message }
  }
}`;

async function main() {
  const raw = JSON.parse(await readFile(POSTS_PATH, "utf8"));
  const posts = Array.isArray(raw) ? raw : raw.posts || [];
  // التايمر مش موثوق في الريبو ده (بيوصل متأخر ساعات)، فلو الـrun جه من
  // schedule من غير id صريح بنخرج نجاح مش فشل — مفيش حاجة نعملها.
  if (!ONLY && EVENT === "schedule") {
    console.log("no ONLY_ID in a schedule run — the queue commit (push) is the trigger. Nothing to do.");
    return;
  }
  // «ليلة السلوت» (٢٠:٤٥) مش ساعة الرن — الكرون بيتأخر ساعات وبيعدي نص الليل
  const today = slotDate(new Date(), 20, 45); // YYYY-MM-DD — سلوت ٢٠:٤٥
  const wanted = ONLY || `${today}-2045-reel`;

  const entry = posts.find((p) => p.id === wanted);
  if (!entry) {
    // A scheduled run (no ONLY_ID) on a day whose package has not landed yet is
    // not an error: there is simply nothing to schedule yet. Exit 0 with a clear
    // line so the day shows as a skip instead of a red run. An explicit ONLY_ID
    // that is missing is a real mistake and still fails loudly.
    if (ONLY) fail(`no entry ${wanted} in ${POSTS_PATH}`);
    console.log(`no entry ${wanted} in ${POSTS_PATH} — nothing to schedule for ${today}, skipping.`);
    return;
  }
  if (entry.kind !== "reel") fail(`${wanted} is a ${entry.kind}, not a reel`);
  if (!entry.video) fail(`${wanted} has no video path`);
  await stat(entry.video);

  const state = await readFile(STATE_PATH, "utf8").then(JSON.parse).catch(() => ({}));
  if (state[wanted]) {
    console.log(`already posted: ${wanted} -> buffer post ${state[wanted].post_id}`);
    return;
  }

  // الكاتب مش ثابت: ٢٤ ديسمبر كتب الكابشن في text، و٢٥ ديسمبر كتبه في description.
  // الاتنين مقبولين — نقرا text الأول وبعدين description.
  const { text, dropped } = fitCaption(entry.text || entry.description || "");
  if (dropped.length) console.log(`dropped ${dropped.length} hashtag(s) over Buffer's 5 limit: ${dropped.join(" ")}`);
  if (!text) fail(`${wanted} has no caption text`);

  const dateStr = wanted.slice(0, 10);
  const dueAt = cairoSlotToUtcIso(dateStr, POST_TIME);

  // كوميت طابور مكتوب من الأول بيسيب مدخلات قديمة جوه نافذة الـ٣٦ ساعة.
  // الفلتر الزمني في الـworkflow بيمنع الأقدم من كده، وده بيمنع الأحدث اللي
  // ميعاده عدّى: جدولة بوست في Buffer بوقت فات = نشر فوري.
  const MAX_LATE_MS = Number(process.env.MAX_LATE_MIN || 30) * 60 * 1000;
  const lateMs = Date.now() - new Date(dueAt).getTime();
  if (lateMs > MAX_LATE_MS) {
    console.log(`skip ${wanted}: its ${POST_TIME} slot passed ${Math.round(lateMs / 60000)} min ago (limit ${Math.round(MAX_LATE_MS / 60000)} min) — not scheduling a post into the past.`);
    return;
  }

  // تجهيز الغلاف بيحصل قبل الـdry كمان، عشان الـdry يثبت إن الأداة بتتنادى فعلًا.
  // تيك توك مبياخدش صورة غلاف — فبنحط الغلاف المعتمد كأول فريم في الفيديو نفسه
  // (tools/cover-first.py بيحافظ على نفس المدة ونفس عدد الفريمات). لو الأداة
  // فشلت، الرفع بيكمل بالفيديو الأصلي مع تحذير — مش بيفشل.
  let uploadPath = entry.video;
  if (entry.cover) {
    const coverPath = /^https?:/i.test(entry.cover) ? null : resolve(process.cwd(), String(entry.cover));
    if (!coverPath || !existsSync(coverPath)) {
      console.log(`COVER_FIRST_SKIP ${entry.id}: ملف الغلاف مش موجود (${entry.cover}) — هنرفع الفيديو زي ما هو`);
    } else {
      try {
        const dir = mkdtempSync(join(tmpdir(), 'tiktok-cover-'));
        const outPath = join(dir, `${entry.id}.mp4`);
        // stderr على pipe مش inherit: مع inherit الأداة بتكتبه على طول بس e.stderr بيفضل
        // null، فسطر السبب في الـcatch كان بيطلع فاضي — وده اللي ضيّع جولة تشخيص كاملة.
        execFileSync('python3', [join(process.cwd(), 'tools', 'cover-first.py'), uploadPath, coverPath, outPath],
          { stdio: ['ignore', 'inherit', 'pipe'] });
        if (!existsSync(outPath)) throw new Error('الأداة مارجّعتش ملف');
        uploadPath = outPath;
        console.log(`COVER_FIRST ${entry.id}: الغلاف ${entry.cover} بقى أول فريم — بنرفع ${outPath}`);
      } catch (e) {
        // stdio: inherit بيطلّع stderr الأداة في اللوج، بس رسالة الاستثناء نفسها
        // مبتحملش السبب. بنطبع آخر سطر من stderr (لو موجود) عشان السبب يبقى في سطر واحد.
        const whyFull = String((e && e.stderr) || '').trim().split('\n').filter(Boolean).pop() || '';
        const why = whyFull.length > 220 ? '…' + whyFull.slice(-220) : whyFull;  // آخر ٢٢٠ حرف: السبب من غير سطر أوامر بطول اللوج
        console.log(`COVER_FIRST_FAIL ${entry.id}: ${e.message}${why ? ` | ${why}` : ''} — هنرفع الفيديو الأصلي`);
        uploadPath = entry.video;
      }
    }
  }
  if (DRY) {
    console.log(JSON.stringify({ dry_run: true, entry: wanted, video: entry.video, upload: uploadPath, cover: entry.cover || null, dueAt, caption: text.slice(0, 120), thumb: THUMB_OFFSET_MS }, null, 2));
    return;
  }

  let orgId = process.env.BUFFER_ORG_ID;
  if (!orgId) {
    const data = await gql(`{ account { organizations { id } } }`);
    orgId = data?.account?.organizations?.[0]?.id;
    if (!orgId) {
      fail("Buffer returned no organization for this API key — check the key is valid and has account:read");
    }
  }

  const assetId = await uploadVideo(uploadPath, orgId);
  console.log(`asset ${assetId} uploaded for ${uploadPath}`);

  const input = {
    channelId: CHANNEL,
    text,
    schedulingType: "automatic",
    mode: "customScheduled",
    dueAt,
    assets: [{ video: { id: assetId, metadata: { thumbnailOffset: THUMB_OFFSET_MS } } }],
    metadata: { tiktok: { isBrandedContent: false, isBrandOrganic: false, isAiGenerated: false } },
  };

  const data = await gql(CREATE_POST, { input });
  const result = data.createPost;
  if (result.message) fail(`createPost refused: ${result.message}`);

  const post = result.post;
  state[wanted] = { post_id: post.id, due_at: post.dueAt, status: post.status, at: new Date().toISOString() };
  await writeFile(STATE_PATH, JSON.stringify(state, null, 2) + "\n");
  console.log(`scheduled ${wanted} -> buffer post ${post.id} at ${post.dueAt} (${post.status})`);
}

main().catch((err) => fail(err?.stack || String(err)));
