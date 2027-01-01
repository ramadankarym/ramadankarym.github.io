#!/usr/bin/env node
/* فحص سلوت يوتيوب بعد الموعد: هل فيه فيديو اتنشر النهاردة على القناة؟
   بيقرا الـfeed العام للقناة (RSS، من غير أي توكن ولا OAuth)، وبيحوّل وقت النشر
   لتوقيت القاهرة، وبيقارن بتاريخ اليوم.

   ليه: ٢٧ ديسمبر ٢٠٢٦ الباقة اتبعتت واتعتمدت، وفيسبوك وتيك توك نزلوا، والشورت
   ما اترفعش على يوتيوب (مفيش YouTube publisher في الـActions، الرفع يدوي). الفجوة
   كسرت توزيع خلاصة Shorts: ٣٦٥ مشاهدة فردي يوم ٢٥ مقابل ٢ يوم ٢٨. حارس السلوتات
   بيفتح Issue قبل الموعد للسلوتات المسجلة في posts.json، فشورت مالوش مدخل هناك
   ومش بيتفحص بعد الموعد. الفحص ده بيسدّ الفجوة دي.

   الاستخدام:
     node tools/youtube/slot-check.mjs                  فحص النهاردة (توقيت القاهرة)
     node tools/youtube/slot-check.mjs --date 2026-12-27  فحص تاريخ معيّن
     node tools/youtube/slot-check.mjs --dry            من غير ما يفتح Issue
     node tools/youtube/slot-check.mjs --json           مخرجات للقراءة بالكود

   لو مفيش فيديو بتاريخ اليوم: بيفتح Issue (محتاج GH_TOKEN) وبيرجع بكود 1.
*/
import { fileURLToPath } from 'node:url';
import { slotDate, cairoDate } from '../lib/slot-date.mjs';

const CHANNEL_ID = 'UCMAVK6koSMALcGx_TtGr0Cw';
const FEED = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const TZ = 'Africa/Cairo';
const REPO = 'ramadankarym/ramadankarym.github.io';

const args = process.argv.slice(2);
const argVal = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? null : (args[i + 1] ?? null);
};
const DRY = args.includes('--dry');
const JSON_OUT = args.includes('--json');
const DATE = argVal('--date') || null;
const FEED_URL = argVal('--feed') || FEED;

/* التاريخ في القاهرة من المكتبة المشتركة (مش نسخة محلية) */

const cairoTime = (d) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);

/* «ليلة السلوت» (٩ م القاهرة) مش تاريخ الرن — الكرون بيتأخر ساعات وبيعدي نص الليل */
const SLOT_HOUR = 21;
const SLOT_MINUTE = 0;
const target = DATE || slotDate(new Date(), SLOT_HOUR, SLOT_MINUTE);
if (!/^\d{4}-\d{2}-\d{2}$/.test(target)) {
  console.error(`✗ تاريخ غلط: ${target} — المطلوب YYYY-MM-DD`);
  process.exit(2);
}

function parseEntries(xml) {
  const out = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const body = m[1];
    const title = (body.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
    const published = (body.match(/<published>([^<]+)<\/published>/) || [])[1] || '';
    const videoId = (body.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1] || '';
    if (!published) continue;
    const when = new Date(published);
    if (Number.isNaN(when.getTime())) continue;
    out.push({
      videoId,
      title: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
      published: published,
      cairoDate: cairoDate(when),
      cairoTime: cairoTime(when),
      when,
    });
  }
  return out.sort((a, b) => b.when - a.when);
}

async function openIssue(issueTitle, body) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) {
    console.error('✗ مفيش GH_TOKEN — مش هقدر أفتح Issue');
    return false;
  }
  /* مفيش تكرار: لو Issue مفتوح بنفس العنوان، ما نفتحش تاني */
  const q = `repo:${REPO} is:issue is:open in:title "${issueTitle}"`;
  const search = await fetch(`https://api.github.com/search/issues?q=${encodeURIComponent(q)}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
  });
  if (search.ok) {
    const found = await search.json();
    if ((found.total_count || 0) > 0) {
      console.log(`Issue مفتوح بالفعل: ${found.items[0].html_url}`);
      return true;
    }
  }
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: JSON.stringify({ title: issueTitle, body }),
  });
  if (!res.ok) {
    console.error(`✗ فشل فتح Issue: HTTP ${res.status} — ${(await res.text()).slice(0, 300)}`);
    return false;
  }
  const created = await res.json();
  console.log(`اتفتح Issue: ${created.html_url}`);
  return true;
}

const FEED_FILE = argVal('--feed-file');
let xml;
if (FEED_FILE) {
  const fs = await import('node:fs');
  xml = fs.readFileSync(FEED_FILE, 'utf8');
} else {
  const res = await fetch(FEED_URL, { headers: { 'user-agent': 'ramadankarym-slot-check' } });
  if (!res.ok) {
    console.error(`✗ الـfeed رجّع HTTP ${res.status} — ${FEED_URL}`);
    process.exit(2);
  }
  xml = await res.text();
}
const entries = parseEntries(xml);
if (!entries.length) {
  console.error('✗ الـfeed مفيش فيه أي <entry> — شكل الرد اتغيّر أو القناة اتقفلت');
  process.exit(2);
}

const today = entries.filter((e) => e.cairoDate === target);
const latest = entries.slice(0, 5);

if (JSON_OUT) {
  console.log(JSON.stringify({ target, tz: TZ, found: today.length > 0, videos: today.map((v) => ({ videoId: v.videoId, cairoTime: v.cairoTime, title: v.title })), latest: latest.map((v) => ({ videoId: v.videoId, cairoDate: v.cairoDate, cairoTime: v.cairoTime, title: v.title })) }, null, 2));
} else if (today.length) {
  for (const v of today) console.log(`✓ فيديو النهاردة ${target}: ${v.cairoTime} القاهرة — ${v.title} (https://youtu.be/${v.videoId})`);
} else {
  console.log(`✗ مفيش فيديو بتاريخ ${target} في الـfeed.`);
  console.log('آخر ٥ فيديوهات:');
  for (const v of latest) console.log(`   ${v.cairoDate} ${v.cairoTime} — ${v.title}`);
}

if (today.length) process.exit(0);

const runUrl = process.env.GITHUB_RUN_ID
  ? `https://github.com/${REPO}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : null;
const lines = latest.map((v) => `- ${v.cairoDate} ${v.cairoTime} القاهرة — [${v.title}](https://youtu.be/${v.videoId})`).join('\n');
const body = [
  `الفحص بيقرا الـfeed العام للقناة بعد موعد السلوت، ومفيش فيه أي فيديو بتاريخ **${target}** (توقيت القاهرة).`,
  '',
  'يعني الشورت ما اترفعش على يوتيوب النهاردة. الرفع يدوي، ومفيش YouTube publisher في الـActions، فالفجوة دي بتكسر توزيع خلاصة Shorts (٣٦٥ مشاهدة فردي يوم ٢٥ ديسمبر مقابل ٢ يوم ٢٨).',
  '',
  '**آخر ٥ فيديوهات على القناة:**',
  lines,
  '',
  `**الـfeed:** ${FEED_URL}`,
  runUrl ? `**تشغيلة الفحص:** ${runUrl}` : '',
  '',
  'لما الشورت يترفع، اقفل الـIssue ده.',
].filter(Boolean).join('\n');

const issueTitle = `شورت ${target} ما اترفعش على يوتيوب`;
if (DRY) {
  /* --dry: بيوري الـIssue بالظبط زي ما هيطلع، من غير ما يفتحه */
  console.log('');
  console.log('--- Issue اللي كان هيتفتح ---');
  console.log(`العنوان: ${issueTitle}`);
  console.log(body);
  console.log('--- آخر السطر ---');
  process.exit(1);
}

const ok = await openIssue(issueTitle, body);
process.exit(ok ? 1 : 2);
