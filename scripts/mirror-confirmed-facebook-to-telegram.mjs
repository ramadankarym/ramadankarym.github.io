import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const LEDGER = 'automation/telegram-delivery-ledger';
const TZ = 'Africa/Cairo';
const VERSION = 'v27.0';
const SLOTS = new Map([
 ['6 14 * * *', '14:00'], ['6 19 * * *', '19:00'],
 ['51 20 * * *', '20:45'], ['26 21 * * *', '21:20']
]);
const idOK = (id) => /^\d+(?:_\d+)?$/.test(id || '');
const warning = (reason) => console.log(`Telegram mirror: ${reason}`);

function egypt(date) {
 const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
 }).formatToParts(date).map(x => [x.type, x.value]));
 return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
function minute(s) { return Number(s.slice(0, 2))*60 + Number(s.slice(3, 5)); }
function facebookLink(value) {
 try {
  const u = new URL(value);
  return u.protocol === 'https:' && !u.username && !u.password &&
   ['facebook.com', 'www.facebook.com', 'm.facebook.com'].includes(u.hostname) ? value : null;
 } catch { return null; }
}
function facebookPermalink(path) {
 if (typeof path === 'string' && /^\/(?:reel|videos)\/\d+\/?$/.test(path)) return `https://www.facebook.com${path}`;
 return facebookLink(path);
}
async function json(response) { try { return await response.json(); } catch { return {}; } }

export async function run({ env, data, ids = {}, switchOn = true, fetcher = fetch, now = new Date(), log = warning }) { // clock-date-ok: الساعة بتتمرر كبارامتر للاختبار، مفيش تاريخ سلوت هنا
 let http;
 const opts = (extra = {}) => ({ signal: AbortSignal.timeout(12000), redirect: 'error', ...extra });
 if (env.GITHUB_REF !== 'refs/heads/main') return log('non-main ref; no send');
 if (!['schedule','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME)) return log('event not allowed; no send');
 if (!switchOn) return log('mirror is off in schedule/telegram_mirror.json; no send');
 if (env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.MIRROR_MANUAL_LIVE !== 'true') return log('manual dry run; no send');
 const slot = env.GITHUB_EVENT_NAME === 'schedule' ? SLOTS.get(env.SLOT_CRON) : env.SLOT_MANUAL;
 if (![...SLOTS.values()].includes(slot)) return log('unknown slot; no send');
 // Which Cairo day does this run serve? A scheduled run can land hours late: every
 // fire of this workflow so far arrived between 2h53m and 4h44m after its cron, and one
 // crossed midnight. Judged against today alone, those runs looked for tomorrow's slot,
 // found nothing and went quiet, which leaves the channel empty while looking healthy.
 // So ask today and yesterday and take whichever sits inside the catch-up window.
 const MAX_LATE_MIN = 360; // six hours late still posts late; silence is worse than a late post
 const slotsFor = (offset) => {
  const loc = egypt(new Date(now.getTime() + offset * 86400000));
  return { day: loc.day, delay: minute(loc.time) - minute(slot) + (offset ? 1440 : 0) };
 };
 const today = slotsFor(0);
 const yesterday = slotsFor(-1);
 const target = [today, yesterday].find((x) => x.delay >= 0 && x.delay <= MAX_LATE_MIN);
 if (!target) {
  if (today.delay < 0) return log(`${slot} Cairo has not passed yet; no send`);
  return log(`${slot}: ${yesterday.delay} min late, past the ${MAX_LATE_MIN} min catch-up window; no send`);
 }
 const local = { day: target.day };
 // Sending twice is not a risk this widening creates: the create-only claim below is
 // keyed on the Facebook post id, so the first run to claim a post is the only one that
 // can send it, however many late runs follow.
 const pageId = String(data.page_id || '');
 const channel = String(env.TELEGRAM_CHAT_ID || '');
 if (!/^\d+$/.test(pageId) || !/^(?:@[\w]{5,32}|-100\d+)$/.test(channel) ||
   !env.PAGE_TOKEN || !env.TELEGRAM_BOT_TOKEN || !env.GH_LEDGER_TOKEN ||
   !/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY || '')) {
  return log('missing or invalid Pages, Telegram or ledger configuration; no send');
 }
 // The Facebook ids do not reach posts.json on main: the bot's write-back is rejected by
 // the branch ruleset (GH013), so the ids live on the state/post-ids branch instead. An
 // entry whose posts.json row still says "pending" is eligible when the state file has a
 // confirmed id for it. Meta is still asked to confirm the post before anything is sent,
 // so a stale id can only stop a send, never cause one.
 const savedIds = (ids && ids.items) || {};
 const withIds = (data.posts || []).map((x) => {
   const saved = savedIds[x.id] || {};
   const fromFile = idOK(x.post_id) ? x.post_id : null;
   const postId = fromFile || (idOK(saved.post_id) ? saved.post_id : null);
   const kind = String(x.kind || saved.kind || '').toLowerCase();
   return { ...x, post_id: postId, kind, id_source: fromFile ? 'posts.json' : (postId ? 'state/post-ids' : null) };
 });
 const skipStatus = ['canceled', 'cancelled', 'example', 'draft'];
 const entries = withIds.filter((x) => String(x.when || '').slice(0,16) === `${local.day}T${slot}` &&
   !skipStatus.includes(String(x.status || 'pending').toLowerCase()) && x.post_id);
 if (!entries.length) return log(`${slot}: no eligible registered Facebook post; no send`);
 if (entries.length !== 1) return log(`${slot}: multiple eligible Facebook entries; no send`);
 const p = entries[0];
 log(`${slot}: ${p.id || '(no id)'} using post ${p.post_id} from ${p.id_source}`);
 if (p.kind === 'story') return log(`${slot}: Facebook Stories have no verified public permalink in this workflow; no send`);

 async function graph(id, fields) {
  const url = new URL(`https://graph.facebook.com/${VERSION}/${id}`);
  url.searchParams.set('fields', fields);
  const resp = await fetcher(url, opts({ headers: { Authorization: `Bearer ${env.PAGE_TOKEN}` } }));
  const data = await json(resp);
  if (!resp.ok || data.error) throw new Error('Meta read failed');
  return data;
 }
 let fb;
 let caption;
 let permalink;
 try {
  if (p.kind === 'reel') {
   fb = await graph(p.post_id, 'id,from,description,status,permalink_url');
   if (String(fb.id) !== String(p.post_id) || String(fb.from?.id) !== pageId ||
       fb.status?.publishing_phase?.publish_status !== 'published') return log(`${slot}: Meta did not confirm a published Page reel; no send`);
   caption = fb.description;
   permalink = facebookPermalink(fb.permalink_url);
  } else if (['photo','feed','post'].includes(p.kind)) {
   let id = String(p.post_id);
   if (p.kind === 'photo' && !id.includes('_')) {
    const photo = await graph(id,'id,page_story_id');
    id = photo.page_story_id;
    if (!idOK(id)) return log(`${slot}: Meta has not supplied a published Page post ID for the photo; no send`);
   }
   fb = await graph(id,'id,from,message,is_published,permalink_url');
   if (String(fb.id) !== id || String(fb.from?.id) !== pageId || fb.is_published !== true) {
    return log(`${slot}: Meta did not confirm a published Page post; no send`);
   }
   caption = fb.message;
   permalink = facebookLink(fb.permalink_url);
  } else return log(`${slot}: unsupported post kind; no send`);
 } catch { return log(`${slot}: Meta verification failed; no send`); }
 if (!idOK(fb.id) || typeof caption !== 'string' || !caption.trim() || !permalink) {
  return log(`${slot}: no verified caption or public Facebook permalink; no send`);
 }
 const text = `${caption}\n\n${permalink}`; // Plain text preserves all hashtags, spacing and links from the public post.
 if (text.length > 4096) return log(`${slot}: caption and link exceed Telegram's message limit; no send`);

 const key = createHash('sha256').update(String(fb.id)).digest('hex');
 const ledgerUrl = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}/contents/claims/${key}.json`;
 const ledgerHeaders = { Authorization: `Bearer ${env.GH_LEDGER_TOKEN}`,
  Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
 const encode = (value) => Buffer.from(JSON.stringify(value) + '\n').toString('base64');
 try {
  // GitHub Contents creates without a SHA, but updating requires a SHA. Only the run
  // that atomically creates the new claim can send. Never touch main or delete a claim.
  const claim = { state: 'claimed', at: now.toISOString() };
  http = await fetcher(ledgerUrl, opts({ method: 'PUT', headers: ledgerHeaders,
   body: JSON.stringify({ branch: LEDGER, message: 'Claim a Telegram delivery', content: encode(claim) }) }));
  if (http.status !== 201) return log(`${slot}: delivery claim already exists or could not be created (HTTP ${http.status}); no send`);
  const saved = await json(http);
  if (!/^[a-f0-9]{40}$/.test(saved.content?.sha || '')) return log(`${slot}: claim response unverified; no send`);
  const sendUrl = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const sent = await fetcher(sendUrl, opts({ method: 'POST', headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ chat_id: channel, text }) }));
  const msg = await json(sent);
  if (!sent.ok || msg.ok !== true || !Number.isInteger(msg.result?.message_id)) {
   return log(`${slot}: Telegram delivery unconfirmed (HTTP ${sent.status}); claim retained, do not retry automatically`);
  }
  // The create-only claim prevents retries even if this optional status update fails.
  const marked = await fetcher(ledgerUrl, opts({ method: 'PUT', headers: ledgerHeaders,
   body: JSON.stringify({ branch: LEDGER, sha: saved.content.sha, message: 'Record Telegram delivery confirmation',
    content: encode({ ...claim, state: 'sent', message_id: msg.result.message_id }) }) }));
  return log(`${slot}: Telegram confirmed the send${marked.ok ? '' : '; existing claim retained despite a failed status update'}`);
 } catch { return log(`${slot}: ledger or Telegram request failed; no automatic retries; check the channel before redriving`); }
}

// The switch lives in the repo, not in a repository variable: the automation cannot set
// variables (403), so enabling or disabling the mirror is one reviewed line in a PR.
async function readJsonOr(path, fallback) {
 try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 try {
  const data = JSON.parse(await readFile('schedule/posts.json', 'utf8'));
  const mirror = await readJsonOr('schedule/telegram_mirror.json', { enabled: false });
  const ids = await readJsonOr('schedule/post_ids_state.json', {});
  await run({ env: process.env, data, ids, switchOn: mirror.enabled === true });
 } catch {
  warning('unable to load or process the queue; no automatic retry');
 }
}
