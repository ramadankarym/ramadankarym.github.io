#!/usr/bin/env node
// Publishes «رمضان كريم» to the Telegram channel @ramadankarym_eg through the Bot API.
//
// Why it lives in this workflow: the project spends nothing until it earns, and this
// repo already runs a free GitHub Actions job that publishes to Facebook. The Bot API
// has no scheduled messages, so the run that lands before the channel's slot holds
// until it and posts then — the same shape as the story step above. No new service,
// no cron of its own, no paid anything.
//
// Env:
//   TELEGRAM_BOT_TOKEN   repo secret. The bot must be a channel admin with Post Messages.
//   TELEGRAM_CHAT_ID     optional, overrides schedule/telegram.json.
//   DRY_RUN              "true" (default): print every payload, send nothing.
//   TELEGRAM_ONLY        optional: "countdown" or "posts" to run one half only.
//   TELEGRAM_MAX_WAIT_S  default 5h. How long this run may hold for the slot.
//   TELEGRAM_MAX_LATE_S  default 5h. How late, after the slot, the day's post may still go out.
//
// State lives in schedule/telegram.json: the chat, the pinned countdown message id,
// and what already went out. The workflow commits that file next to posts.json.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const POSTS = 'schedule/posts.json';
const STATE = 'schedule/telegram.json';

const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ENV_DRY = String(process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
const ONLY = (process.env.TELEGRAM_ONLY || '').trim();
// معرّف كارت صريح (من كوميت الطابور) بدل ما نستنتج «النهاردة» من الساعة.
const ONLY_ID = (process.env.TELEGRAM_ONLY_ID || '').trim();
const MAX_WAIT_S = Number(process.env.TELEGRAM_MAX_WAIT_S || 5 * 3600);
const MAX_LATE_S = Number(process.env.TELEGRAM_MAX_LATE_S || 5 * 3600);
const EVENT = String(process.env.GITHUB_EVENT_NAME || '').toLowerCase();
const CAPTION_MAX = 1024; // Bot API limit for a photo or video caption

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exitCode = 1;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file} is not valid JSON: ${e.message}`);
  }
}

function writeJson(file, data) {
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

// A push run is dry unless the commit says "queue:" — the same rule the Facebook
// script uses, kept here so the two halves of the queue behave alike.
function queueCommit() {
  try {
    let msg = '';
    let files = [];
    const evPath = process.env.GITHUB_EVENT_PATH;
    if (evPath && existsSync(evPath)) {
      const ev = JSON.parse(readFileSync(evPath, 'utf8'));
      msg = String((ev.head_commit && ev.head_commit.message) || '').split('\n')[0].trim();
      const set = new Set();
      const commits = [...(ev.commits || []), ...(ev.head_commit ? [ev.head_commit] : [])];
      for (const c of commits) {
        for (const f of [...(c.added || []), ...(c.modified || []), ...(c.removed || [])]) set.add(f);
      }
      files = [...set];
    }
    if (!msg.startsWith('queue:')) return { ok: false, why: 'commit message does not start with "queue:"' };
    if (files.length === 0) return { ok: true, why: msg };
    if (!files.includes('schedule/posts.json')) return { ok: false, why: 'commit does not touch schedule/posts.json' };
    const stray = files.filter((f) => !/^(schedule\/posts\.json|schedule-images\/|schedule-videos\/|schedule\/telegram\.json)$/.test(f));
    if (stray.length) return { ok: false, why: `commit also changes ${stray.join(', ')}` };
    return { ok: true, why: msg };
  } catch (e) {
    return { ok: false, why: `git unavailable: ${e.message}` };
  }
}

const QUEUE = ENV_DRY ? queueCommit() : { ok: false, why: '' };
const DRY = ENV_DRY && !QUEUE.ok;
const SHOULD_CHECK = QUEUE.ok || EVENT === 'schedule' || (EVENT === 'workflow_dispatch' && !DRY);

// ---------------------------------------------------------------- dates and numbers

function tzOffsetMs(date, tz) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const asIfUtc = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
  const base = date.getTime() - (date.getTime() % 1000);
  return asIfUtc - base;
}

// "2026-12-18T19:00" in `tz` -> Unix seconds.
export function localToEpochSeconds(local, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(local).trim());
  if (!m) throw new Error(`bad time value "${local}" (use YYYY-MM-DDTHH:mm)`);
  const [, y, mo, d, h, mi, s = '00'] = m;
  const wallAsUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  let epoch = wallAsUtc;
  for (let i = 0; i < 2; i += 1) epoch = wallAsUtc - tzOffsetMs(new Date(epoch), tz);
  return Math.floor(epoch / 1000);
}

// Cairo calendar date (YYYY-MM-DD) of an instant.
export function cairoDate(epoch, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(epoch * 1000));
}

// Cairo maghrib (UTC ms), same astronomy and minute rounding as countdown-core.js and
// prayer-times.js: PrayTimes, Egyptian General Authority of Survey, Cairo. The day count
// on the site drops at this moment, so the pinned message must use the same one.
const CAIRO = { lat: 30.0626, lon: 31.2497 };
function rad(d) { return (d * Math.PI) / 180; }
function deg(r) { return (r * 180) / Math.PI; }
function jdNumber(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sunAt(jd) {
  const d = jd - 2451545;
  const g = ((357.529 + 0.98560028 * d) % 360 + 360) % 360;
  const q = ((280.459 + 0.98564736 * d) % 360 + 360) % 360;
  const L = ((q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g))) % 360 + 360) % 360;
  const e = 23.439 - 0.00000036 * d;
  const ra = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15;
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - ((ra % 24) + 24) % 24 };
}
export function cairoPrayerUTC(y, m, d, angle, beforeNoon) {
  const jd = jdNumber(y, m, d);
  const t = beforeNoon ? 5 : 18;
  let h = NaN;
  for (let i = 0; i < 2; i += 1) {
    const s = sunAt(jd + t / 24);
    const v = (-Math.sin(rad(angle)) - Math.sin(rad(s.decl)) * Math.sin(rad(CAIRO.lat))) /
      (Math.cos(rad(s.decl)) * Math.cos(rad(CAIRO.lat)));
    if (v < -1 || v > 1) return null;
    h = (12 - s.eqt - CAIRO.lon / 15) + (beforeNoon ? -1 : 1) * deg(Math.acos(v)) / 15;
  }
  return new Date(Math.round((Date.UTC(y, m - 1, d) + h * 3600000) / 60000) * 60000);
}
function cairoToday(ms) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date(ms));
  const o = {};
  parts.forEach((p) => { o[p.type] = p.value; });
  return { year: +o.year, month: +o.month - 1, day: +o.day };
}
// Whole days left to Ramadan 1448, the number the site shows: it drops at Cairo maghrib,
// and the last day is 7 Feb 2027, when it reaches zero at maghrib.
const TARGET = { sunset: Date.UTC(2027, 1, 7), fajr: Date.UTC(2027, 1, 8) };
export function daysLeft(ms) {
  const today = cairoToday(ms);
  const flip = cairoPrayerUTC(today.year, today.month + 1, today.day, 0.833, false);
  const day = Math.round(Date.UTC(today.year, today.month, today.day) / 86400000);
  const targetDay = Math.round(TARGET.sunset / 86400000);
  if (!flip) return Math.max(0, targetDay - day);
  const n = day + (ms >= flip.getTime() ? 1 : 0);
  return Math.max(0, targetDay - n);
}

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export function arNum(n) {
  return String(n).split('').map((c) => (/\d/.test(c) ? AR_DIGITS[+c] : c)).join('');
}

// ---------------------------------------------------------------- Telegram

export async function tg(method, params) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok !== true) {
    const err = new Error((body && body.description) || `HTTP ${res.status}`);
    err.code = body && body.error_code;
    throw err;
  }
  return body.result;
}

// A caption is capped at 1024 characters. The tail (the arrow line, the link and the
// hashtags) is what AGENTS.md requires at the end of every caption, so cut the body
// and keep the tail whole instead of chopping the end off.
export function fitCaption(text) {
  const t = String(text || '').trim();
  if (t.length <= CAPTION_MAX) return t;
  const tailAt = t.lastIndexOf('👇');
  const tail = tailAt > 0 ? t.slice(tailAt) : '';
  const head = tailAt > 0 ? t.slice(0, tailAt).trimEnd() : t;
  const room = CAPTION_MAX - tail.length - 2;
  if (room <= 0) return t.slice(0, CAPTION_MAX);
  return `${head.slice(0, room).trimEnd()}…\n${tail}`;
}

function absoluteUrl(value, data) {
  const v = String(value || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  const base = String(data.site_base_url || '').replace(/\/+$/, '');
  if (!base) throw new Error('entry uses a repo path but site_base_url is empty');
  return `${base}/${v.replace(/^\/+/, '')}`;
}

function isCanceled(post) {
  const s = String(post.status || 'pending').toLowerCase();
  return s === 'canceled' || s === 'cancelled' || s === 'example' || s === 'draft';
}

function wantsTelegram(post) {
  if (!post || typeof post !== 'object') return false;
  if (post.telegram === true) return true;
  if (post.telegram && typeof post.telegram === 'object' && post.telegram.mirror === true) return true;
  return false;
}

function entryKind(post) {
  const kind = String(post.kind || '').toLowerCase();
  if (kind === 'reel' || post.video || post.video_url) return 'video';
  if (post.image) return 'photo';
  return 'text';
}

function defaultState() {
  return {
    chat_id: '@ramadankarym_eg',
    post_time: '19:00',
    countdown: {
      enabled: true,
      pinned_message_id: null,
      last_edit_date: null,
      text: '🌙 باقي {n} يوم على رمضان ١٤٤٨\n\nالعداد بيعدّ معاك ثانية بثانية، ومعاه إمساكية كل محافظة وكارت تهنئة:\n👇\n🔗 https://ramadankarym.github.io/\n#رمضان_كريم #عداد_رمضان #كم_باقي',
      zero_text: '🌙 رمضان كريم — النهاردة أول ليلة في رمضان ١٤٤٨\n\nكل سنة وأنت طيب، والعداد بقى للعيد:\n👇\n🔗 https://ramadankarym.github.io/\n#رمضان_كريم #عيد_الفطر',
    },
    sent: {},
  };
}

export function countdownText(cd, now) {
  const n = daysLeft(now);
  if (n <= 0) return String(cd.zero_text || '🌙 رمضان كريم').replace(/\{n\}/g, arNum(0));
  return String(cd.text || '🌙 باقي {n} يوم على رمضان ١٤٤٨').replace(/\{n\}/g, arNum(n));
}

// The pinned message is the first thing a new subscriber sees, so it carries a picture:
// the day's own card when the queue has one for today, the brand cover otherwise.
// "image" in schedule/telegram.json: "card" = today's card, "none" = plain text, or a
// repo path / https URL.
export function countdownImage(cd, data, today, tz, onlyId) {
  if (onlyId) {
    const pick = (data.posts || []).find((p) => p.id === onlyId);
    if (pick && pick.image) return absoluteUrl(pick.image, data);
  }
  const want = String(cd.image ?? 'social-card-v2.png').trim();
  if (!want || want === 'none') return null;
  if (want !== 'card') return absoluteUrl(want, data);
  const todays = (data.posts || [])
    .filter((p) => wantsTelegram(p) && !isCanceled(p) && String(p.kind || '').toLowerCase() === 'photo' && p.image)
    .filter((p) => {
      try { return cairoDate(localToEpochSeconds(p.when, tz), tz) === today; } catch { return false; }
    });
  if (todays.length) return absoluteUrl(todays[todays.length - 1].image, data);
  return absoluteUrl(cd.fallback_image || 'social-card-v2.png', data);
}

// The channel decides whether today's counter is already up, not the state file.
// schedule/telegram.json is committed by a push to a protected main, and when that push is
// rejected the file keeps saying "nothing sent" while the message is already pinned. Reading
// the pinned message back makes the run idempotent: a lost state write can no longer turn
// into a second pinned counter.
//
// A channel post carries no "from" user — Telegram puts the channel in sender_chat — so the
// counter is recognised by its own text: the template's opening words plus the site link.
// Nothing else this project posts opens with those words.
function counterHead(text) {
  return String(text || '').split('{n}')[0].trim();
}

export function isOurCounter(msg, cd) {
  if (!msg) return false;
  const body = String(msg.caption || msg.text || '');
  if (!body || !/ramadankarym\.github\.io/.test(body)) return false;
  const heads = [counterHead(cd && cd.text), counterHead(cd && cd.zero_text)].filter(Boolean);
  const start = body.trimStart();
  return heads.some((h) => start.startsWith(h));
}

// What the pinned message means for this run:
//   adopt        the message id to write into the state file (null: leave the state alone)
//   postedToday  today's counter is already pinned, so this run sends nothing
export function pinnedDecision(pinned, cd, today, tz) {
  if (!isOurCounter(pinned, cd)) return { adopt: null, postedToday: false };
  const day = pinned.date ? cairoDate(pinned.date, tz) : null;
  return { adopt: pinned.message_id, postedToday: day === today };
}

// A job may not run past six hours, and the story step in this same job may already be
// holding for its own slot. The workflow drops the job's start time in a file, so this
// step never waits into the ceiling: it takes whatever is left, minus a margin for the
// commit and push that follow.
const JOB_CEILING_S = 6 * 3600;
const JOB_MARGIN_S = 300;
function jobBudgetS() {
  const file = process.env.JOB_START_FILE;
  if (!file || !existsSync(file)) return MAX_WAIT_S;
  const started = Number(String(readFileSync(file, 'utf8')).trim());
  if (!Number.isFinite(started) || started <= 0) return MAX_WAIT_S;
  const elapsed = Math.floor(Date.now() / 1000) - started;
  return Math.max(0, Math.min(MAX_WAIT_S, JOB_CEILING_S - elapsed - JOB_MARGIN_S));
}

async function waitFor(epoch, label) {
  const left = epoch - Math.floor(Date.now() / 1000);
  if (left <= 0) return true;
  const budget = jobBudgetS();
  if (left > budget) {
    console.log(`WAIT ${label}: slot is ${Math.round(left / 60)} min away, past the ${Math.round(budget / 60)} min this run has left — a later run takes it`);
    return false;
  }
  console.log(`WAIT ${label}: holding ${Math.round(left / 60)} min for the slot`);
  let rest = left;
  while (rest > 0) {
    await new Promise((r) => setTimeout(r, Math.min(rest, 60) * 1000));
    rest = epoch - Math.floor(Date.now() / 1000);
  }
  console.log(`SLOT ${label}: slot reached`);
  return true;
}

// ---------------------------------------------------------------- main

export async function main() {
  const data = readJson(POSTS);
  const state = existsSync(STATE) ? readJson(STATE) : defaultState();
  const base = defaultState();
  state.chat_id = (process.env.TELEGRAM_CHAT_ID || state.chat_id || base.chat_id).trim();
  state.post_time = state.post_time || base.post_time;
  state.countdown = { ...base.countdown, ...(state.countdown || {}) };
  state.sent = state.sent || {};
  const tz = data.timezone || 'Africa/Cairo';
  const now = Math.floor(Date.now() / 1000);

  if (!TOKEN) {
    if (!DRY) fail('TELEGRAM_BOT_TOKEN is empty. Add the repo secret (Settings > Secrets and variables > Actions).');
    else console.log('TELEGRAM_BOT_TOKEN is empty: dry run only, nothing can be sent.');
  }

  console.log(`Telegram ${state.chat_id} | ${DRY ? 'DRY RUN (nothing will be sent)' : 'LIVE'}${QUEUE.ok ? ` (queue commit: ${QUEUE.why})` : ''}`);
  if (ENV_DRY && !QUEUE.ok && QUEUE.why) console.log(`push run stays dry: ${QUEUE.why}`);

  // The channel's own slot: after Cairo maghrib in every month that matters here, so the
  // number in the pinned message is the same number the site shows at that moment.
  const today = cairoDate(now, tz);
  const slot = localToEpochSeconds(`${today}T${state.post_time}`, tz);
  const late = now - slot;

  if (late < 0) {
    if (DRY) {
      console.log(`DRY: the ${state.post_time} slot is ${Math.round(-late / 60)} min away; a live run holds for it and posts then.`);
    } else {
      const ok = await waitFor(slot, 'channel');
      if (!ok) return;
    }
  } else if (late > MAX_LATE_S) {
    console.log(`The ${state.post_time} slot passed ${Math.round(late / 60)} min ago (limit ${Math.round(MAX_LATE_S / 60)} min): sending nothing now.`);
  }

  // In a dry run everything is previewed as it would look at the slot, not now.
  const sendNow = DRY ? slot : Math.floor(Date.now() / 1000);

  // 1) The pinned countdown: one message, edited every day, so the number always sits at
  // the top of the channel instead of pushing a new message a day. It carries a picture
  // (today's card, or the brand cover) because it is the first thing a subscriber sees.
  const cd = state.countdown;
  if (cd.enabled !== false && (!ONLY || ONLY === 'countdown')) {
    const text = countdownText(cd, sendNow * 1000);
    const c = cairoToday(sendNow * 1000);
    const flip = cairoPrayerUTC(c.year, c.month + 1, c.day, 0.833, false);
    if (flip && Math.abs(sendNow * 1000 - flip.getTime()) < 5 * 60 * 1000) {
      console.log('WARN: this is within five minutes of Cairo maghrib — AGENTS.md says check the number on the live page.');
    }
    const image = countdownImage(cd, data, today, tz, ONLY_ID);
    const caption = fitCaption(text);

    const pinNew = async () => {
      const sent = image
        ? await tg('sendPhoto', { chat_id: state.chat_id, photo: image, caption, disable_notification: true })
        : await tg('sendMessage', {
          chat_id: state.chat_id,
          text,
          disable_notification: true,
          link_preview_options: { is_disabled: true },
        });
      const old = cd.pinned_message_id;
      await tg('pinChatMessage', { chat_id: state.chat_id, message_id: sent.message_id, disable_notification: true });
      if (old) await tg('unpinChatMessage', { chat_id: state.chat_id, message_id: old }).catch(() => {});
      cd.pinned_message_id = sent.message_id;
      cd.last_edit_date = today;
      cd.has_image = !!image;
      cd.image_url = image || null;
      writeJson(STATE, state);
      return sent.message_id;
    };

    // Read the channel before sending anything. A dry run reads nothing: its preview
    // stays a preview.
    let postedToday = false;
    if (!DRY) {
      try {
        const chat = await tg('getChat', { chat_id: state.chat_id });
        const d = pinnedDecision(chat && chat.pinned_message, cd, today, tz);
        if (d.adopt && cd.pinned_message_id !== d.adopt) {
          console.log(`GUARD: the channel has our counter pinned as message ${d.adopt}; adopting it instead of sending a new one (the state file said ${cd.pinned_message_id ?? 'nothing'}).`);
          cd.pinned_message_id = d.adopt;
          // Which picture the adopted message carries is unknown, so leave image_url empty
          // and let the edit path replace the media instead of writing today's caption over
          // yesterday's card.
          cd.image_url = d.postedToday ? (image || null) : null;
          cd.has_image = !!image;
          writeJson(STATE, state);
        }
        if (d.postedToday) {
          if (cd.last_edit_date !== today) {
            cd.last_edit_date = today;
            writeJson(STATE, state);
          }
          postedToday = true;
          console.log(`GUARD: message ${d.adopt} is already pinned for ${today}; nothing sent.`);
        }
      } catch (e) {
        console.log(`WARN: could not read the channel's pinned message (${e.message}); falling back to the state file.`);
      }
    }

    if (DRY) {
      const what = cd.pinned_message_id ? `edit message ${cd.pinned_message_id}` : 'new message, then pin';
      console.log(`\n--- countdown (${what}${image ? `, photo ${image}` : ', text only'}) ---\n${caption}\n---`);
    } else if (postedToday) {
      // The guard found today's counter already pinned. Sending now would pin a second one.
    } else if (!cd.pinned_message_id) {
      console.log(`COUNTDOWN: sent and pinned message ${await pinNew()}`);
    } else {
      try {
        if (image && cd.image_url === image) {
          // Same picture as yesterday: only the number under it changes.
          await tg('editMessageCaption', {
            chat_id: state.chat_id,
            message_id: cd.pinned_message_id,
            caption,
          });
        } else if (image) {
          await tg('editMessageMedia', {
            chat_id: state.chat_id,
            message_id: cd.pinned_message_id,
            media: { type: 'photo', media: image, caption },
          });
        } else {
          await tg('editMessageText', {
            chat_id: state.chat_id,
            message_id: cd.pinned_message_id,
            text,
            link_preview_options: { is_disabled: true },
          });
        }
        cd.last_edit_date = today;
        cd.has_image = !!image;
        cd.image_url = image || null;
        writeJson(STATE, state);
        console.log(`COUNTDOWN: edited message ${cd.pinned_message_id}`);
      } catch (e) {
        const msg = String(e.message || '');
        if (/not modified/i.test(msg)) {
          cd.last_edit_date = today;
          writeJson(STATE, state);
          console.log(`COUNTDOWN: message ${cd.pinned_message_id} already says this, nothing to change`);
        } else if (/not found|can't be edited|no media|no text|message_id_invalid|message to edit/i.test(msg)) {
          // The pinned message is gone, or it was text when today's is a photo (or the
          // other way round): pin a fresh one and drop the old pin.
          console.log(`COUNTDOWN: could not edit the old message (${msg}), pinning a new one`);
          console.log(`COUNTDOWN: sent and pinned message ${await pinNew()}`);
        } else {
          throw e;
        }
      }
    }
  }

  // 2) The day's entries marked "telegram": true in schedule/posts.json — the card today,
  // the imsakiyya once it is switched on. An entry only ever goes out on its own Cairo
  // date, so a failed run never pushes yesterday's card.
  const posts = (data.posts || []).filter(wantsTelegram);
  let bad = 0;
  // A card that carries no `telegram: true` is dropped without a word — that is how five
  // days went by with no card on the channel while every run reported success. Checked on
  // the entries themselves, not on the filtered list, so it keeps speaking once any other
  // post is flagged. `kind === 'photo'` is the card; a story also carries an image and
  // entryKind() would count it as one.
  const isCard = (p) => String((p && p.kind) || '').toLowerCase() === 'photo';
  const dueOn = (p) => {
    try { return cairoDate(localToEpochSeconds(p.when, tz), tz) === today; } catch { return false; }
  };
  const unflaggedCards = (data.posts || []).filter(
    (p) => isCard(p) && !wantsTelegram(p) && !isCanceled(p) && dueOn(p) && !(state.sent && state.sent[p.id]),
  );
  if (unflaggedCards.length) {
    console.log(`WARN: ${unflaggedCards.length} card(s) due today carry no "telegram": true in schedule/posts.json (${unflaggedCards.map((p) => p.id || '(no id)').join(', ')}) — nothing will be sent to the channel. Add the flag to the entry.`);
    if (SHOULD_CHECK) bad += 1;
  }
  for (const post of posts) {
    if (!ONLY || ONLY === 'posts') {
      const label = post.id || '(no id)';
      const entryDate = cairoDate(localToEpochSeconds(post.when, tz), tz);
      if (state.sent[label]) continue;
      if (isCanceled(post)) continue;
      if (entryDate < today) {
        state.sent[label] = { missed: true, at: new Date().toISOString(), why: `its date ${entryDate} passed without a post` };
        writeJson(STATE, state);
        console.log(`MISSED ${label}: its date ${entryDate} passed without a post`);
        if (SHOULD_CHECK) bad += 1;
        continue;
      }
      if (entryDate > today) {
        console.log(`LATER ${label}: due ${entryDate}, not today`);
        continue;
      }
      const deadline = post.telegram_deadline
        ? localToEpochSeconds(`${today}T${post.telegram_deadline}`, tz)
        : slot + MAX_LATE_S;
      if (sendNow > deadline) {
        state.sent[label] = { missed: true, at: new Date().toISOString(), why: `past its ${post.telegram_deadline || 'late'} deadline` };
        writeJson(STATE, state);
        console.log(`MISSED ${label}: past its deadline — a late suhoor time is worse than none`);
        if (SHOULD_CHECK) bad += 1;
        continue;
      }
      const kind = entryKind(post);
      const text = String(post.telegram_text || post.text || post.description || '').trim();
      if (!text) {
        console.log(`BAD ${label}: entry has no text to post`);
        bad += 1;
        continue;
      }
      try {
        if (DRY) {
          const media = kind === 'photo' ? absoluteUrl(post.image, data) : kind === 'video' ? absoluteUrl(post.video || post.video_url, data) : null;
          console.log(`\n--- post ${label} (${kind}${media ? `, ${media}` : ''}) ---\n${fitCaption(text)}\n---`);
          continue;
        }
        let result;
        if (kind === 'photo') {
          result = await tg('sendPhoto', {
            chat_id: state.chat_id,
            photo: absoluteUrl(post.image, data),
            caption: fitCaption(text),
          });
        } else if (kind === 'video') {
          result = await tg('sendVideo', {
            chat_id: state.chat_id,
            video: absoluteUrl(post.video || post.video_url, data),
            caption: fitCaption(text),
          });
        } else {
          result = await tg('sendMessage', { chat_id: state.chat_id, text });
        }
        state.sent[label] = { message_id: result.message_id, at: new Date().toISOString(), kind };
        writeJson(STATE, state);
        console.log(`OK ${label} -> message ${result.message_id} (${kind})`);
      } catch (e) {
        state.errors = state.errors || {};
        state.errors[label] = { message: e.message, code: e.code ?? null, at: new Date().toISOString() };
        writeJson(STATE, state);
        console.log(`BAD ${label}: ${e.message}${e.code ? ` (code ${e.code})` : ''}`);
        bad += 1;
      }
    }
  }

  // 3) The guard: an empty channel must not be silent. Yesterday's entries have to be
  // recorded as sent or as missed, and today's have to be recorded at all.
  if (SHOULD_CHECK && (!ONLY || ONLY === 'posts')) {
    const yesterday = cairoDate(now - 86400, tz);
    for (const post of posts) {
      const label = post.id || '(no id)';
      const entryDate = cairoDate(localToEpochSeconds(post.when, tz), tz);
      if (isCanceled(post)) continue;
      if (entryDate !== yesterday && entryDate !== today) continue;
      const rec = state.sent[label];
      if (!rec) {
        // Before the slot there is nothing to report yet: a run that landed too early
        // skips the wait on purpose and a later run takes the entry.
        if (entryDate === today && sendNow < slot) {
          console.log(`CHECK ${label} (${entryDate}): not due yet, the ${state.post_time} slot has not passed`);
          continue;
        }
        console.log(`CHECK ${label} (${entryDate}): no record of it going to the channel`);
        bad += 1;
      } else if (rec.missed) {
        console.log(`CHECK ${label} (${entryDate}): missed — ${rec.why}`);
        bad += 1;
      } else {
        console.log(`CHECK ${label} (${entryDate}): sent as message ${rec.message_id}`);
      }
    }
    if (state.countdown.enabled !== false && state.countdown.last_edit_date !== today && !DRY) {
      console.log(`CHECK countdown: the pinned message was not edited today (last: ${state.countdown.last_edit_date || 'never'})`);
      bad += 1;
    }
    if (bad) fail(`${bad} Telegram item(s) need attention`);
    else console.log('CHECK: the channel is in step with the queue.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => fail(e.stack || e.message));
}
