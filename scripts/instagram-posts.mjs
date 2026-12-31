#!/usr/bin/env node
// نشر إنستجرام من نفس schedule/posts.json — كان ناقص تمامًا في الريبو، وكل سلوت
// إنستجرام كان محتاج حد ينشره بإيده (Main، ٢٩ ديسمبر ٨:٣١ م: «ده إصلاح للعيب»).
//
// الأنواع: ig_reel (فيديو) و ig_post (صورة). الكابشن من text.
// Env:
//   IG_TOKEN     توكن سيستم يوزر عنده instagram_content_publish (سر في الريبو)
//   IG_USER_ID   آي دي حساب إنستجرام للأعمال (17841472181872884)
//   DRY_RUN      "true" (افتراضي) = يجهّز الـcontainer بس ومينشرش
//   ONLY_ID      نشر سطر واحد بالـid
//   PUBLISH_NOW  "true" = انشر السطور المستحقة فورًا مهما كان التأخير
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { blockedByRecord } from './post-state-platform.mjs';

const GRAPH = process.env.GRAPH_VERSION || 'v21.0';
const FILE = 'schedule/posts.json';
const STATE = 'schedule/post_ids_state.json';
const WINDOW_S = 15 * 60;      // نفس نافذة فيسبوك: ١٥ دقيقة
const LATE_S = 60 * 60;        // بعده: كرون جيت هَب بيتأخر ساعات، فبنسمح بساعة تأخير بدل ما السلوت يضيع في صمت
const KINDS = new Set(['ig_reel', 'ig_post']);

function localToEpochSeconds(local, tz) {
  const m = String(local).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return NaN;
  const [, Y, M, D, h, mi, s = '00'] = m;
  const asUTC = Date.UTC(+Y, +M - 1, +D, +h, +mi, +s);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(asUTC)).map((x) => [x.type, x.value]));
  const seen = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.floor((asUTC - (seen - asUTC)) / 1000);
}

const data = JSON.parse(readFileSync(FILE, 'utf8'));
const posts = Array.isArray(data) ? data : data.posts || [];
const tz = (Array.isArray(data) ? null : data.timezone) || 'Africa/Cairo';
const state = existsSync(STATE) ? (() => { try { const j = JSON.parse(readFileSync(STATE, 'utf8')); return j.items || j.ids || j; } catch { return {}; } })() : {};
const now = Math.floor(Date.now() / 1000);
const dry = process.env.DRY_RUN !== 'false';
const token = process.env.IG_TOKEN;
const igUser = process.env.IG_USER_ID;
const only = process.env.ONLY_ID;

async function api(path, params) {
  const url = `https://graph.facebook.com/${GRAPH}/${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, access_token: token }).toString(),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${path}: ${j.error?.message || res.status}`);
  return j;
}

function absUrl(p) {
  if (!p) return null;
  if (/^https?:\/\//.test(p)) return p;
  return 'https://ramadankarym.github.io/' + String(p).replace(/^\.?\//, '');
}

if (!token || !igUser) {
  console.error('ناقص IG_TOKEN أو IG_USER_ID — مسار إنستجرام محتاج السرين في الريبو');
  process.exit(3);
}

let done = 0;
let missed = 0;
let stateDirty = false;
for (const p of posts) {
  if (!KINDS.has(p.kind)) continue;
  if (only && p.id !== only) continue;
  const rec = state[p.id] || {};
  // Only a record written by this path may stop it. Until 30 Dec a Page post id
  // was recorded under the same entry and this line read it as "already
  // published", so the slot was skipped and the run still said success.
  if (blockedByRecord(rec, 'instagram')) continue;
  // مسودة أو ملغي مبيتنشرش حتى لو اتبعتله dispatch بـpublish_now (ملاحظة المراجع على #351)
  const rawStatus = String(rec.status || p.status || 'pending').toLowerCase();
  if (['draft', 'cancelled', 'canceled', 'example'].includes(rawStatus)) {
    console.log(`SKIP ${p.id}: الحالة ${rawStatus} — مش بننشرها`);
    continue;
  }
  const epoch = localToEpochSeconds(p.when, tz);
  if (!Number.isFinite(epoch)) continue;
  const ahead = epoch - now;
  const now_ = p.publish_now === true || process.env.PUBLISH_NOW === 'true';
  if (!now_ && ahead > WINDOW_S) {
    console.log(`SKIP ${p.id}: ${Math.round(ahead / 60)} دقيقة قبل السلوت`);
    continue;
  }
  // ٢٩ ديسمبر: مفيش تشغيل ٥ ساعات، والسلوت خرج من النافذة واتسجّل skip في صمت.
  if (!now_ && ahead < -LATE_S) {
    console.log(`MISSED ${p.id}: السلوت فات من ${Math.round(-ahead / 60)} دقيقة ومش منشور`);
    missed++;
    continue;
  }
  if (!now_ && ahead < 0) console.log(`LATE ${p.id}: متأخر ${Math.round(-ahead / 60)} دقيقة — بننشر`);
  const isReel = p.kind === 'ig_reel';
  const src = isReel ? absUrl(p.video) : absUrl(p.image);
  if (!src) { console.log(`BAD ${p.id}: مفيش ${isReel ? 'video' : 'image'}`); continue; }
  const caption = String(p.text || '');
  try {
    // الغلاف المعتمد: إنستجرام بياخده وقت إنشاء الكونتينر (cover_url) ومش بيتغير بعد النشر
    const cover = isReel ? absUrl(p.cover) : null;
    if (isReel && !cover) console.log(`NOCOVER ${p.id}: مفيش cover في السطر — الريل هينزل بفريم من الفيديو`);
    const c = await api(`${igUser}/media`, isReel
      ? { media_type: 'REELS', video_url: src, caption, share_to_feed: 'true', ...(cover ? { cover_url: cover } : {}) }
      : { image_url: src, caption });
    console.log(`${dry ? 'DRY ' : ''}CONTAINER ${p.id} -> ${c.id} (${isReel ? 'reel' : 'image'}) ${src}${cover ? ' | cover ' + cover : ''}`);
    if (dry) continue;
    // الفيديو محتاج وقت معالجة — بنستنى FINISHED قبل النشر
    for (let i = 0; i < 60; i++) {
      const st = await fetch(`https://graph.facebook.com/${GRAPH}/${c.id}?fields=status_code,status&access_token=${token}`).then((r) => r.json());
      const code = st.status_code;
      if (code === 'FINISHED') break;
      if (code === 'ERROR') throw new Error('container ERROR: ' + (st.status || ''));
      if (i === 59) throw new Error('container مش خلص معالجة بعد ١٠ دقايق');
      await new Promise((r) => setTimeout(r, 10000));
    }
    const pub = await api(`${igUser}/media_publish`, { creation_id: c.id });
    console.log(`PUBLISHED ${p.id} -> ${pub.id}`);
    p.status = 'published'; p.post_id = pub.id; p.published_at = new Date().toISOString();
    // Record it under Instagram's own name, in the same overlay the Page
    // scheduler uses, so neither path can silence the other.
    state[p.id] = {
      post_id: pub.id,
      platform: 'instagram',
      kind: p.kind || null,
      status: 'published',
      published_at: p.published_at,
      container_id: c.id,
      recorded_at: new Date().toISOString(),
    };
    stateDirty = true;
    done++;
  } catch (e) {
    console.log(`BAD ${p.id}: ${e.message}`);
    p.status = 'error'; p.error = e.message;
  }
}
if (!dry && done) writeFileSync(FILE, JSON.stringify(data, null, 1) + '\n');
if (!dry && stateDirty) {
  writeFileSync(STATE, JSON.stringify({ ...(state && state.updated_at ? {} : {}), items: state, updated_at: new Date().toISOString() }, null, 2) + '\n');
}
console.log(dry ? 'DRY RUN — مفيش نشر' : `خلص: ${done} منشور` + (missed ? ` · ${missed} سلوت فات` : ''));
