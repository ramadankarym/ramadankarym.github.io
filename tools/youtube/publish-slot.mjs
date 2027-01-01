#!/usr/bin/env node
// رفع شورت الباقة اليومية **مجدول ٩م القاهرة** — بعد الاعتماد بس.
//
// ليه ده موجود؟ publish.mjs بيرفع فورًا (unlisted/public). الـworkflow بيشتغل
// مع فحص الباقة الساعة ٩ الصبح، يعني الرفع الفوري بيحصل قبل السلوت بـ١٢ ساعة،
// والفيديو يفضل مكتوم لحد ما حد يفتحه وينشره بإيده — نفس الشغل اليدوي اللي
// بنحاول نقفله.
//
// القرار هنا:
//   • قبل ٩م القاهرة: رفع `private` + `status.publishAt` = ٩م القاهرة، ويوتيوب
//     نفسه ينشر في الميعاد بالثانية مهما كان وقت الرفع (الكرون في الريبو ده
//     بيتأخر ساعات، والجدولة عند يوتيوب مش عند جيت هب).
//   • بعد ٩م: رفع `public` على طول — اليوم مايفضلش مكتوم.
//   • `--privacy <value>` = تجاوز صريح للجدولة (للتجارب): يرفع فورًا بالقيمة دي.
//
// كل حراس publish.mjs زي ما هي ومش مكرّرة: الاعتماد (`approved: true` + اسم
// وتاريخ)، البوابة PASS، الملف وsha256، منع التكرار، وحارس القناة fail-closed.
//
// الاستخدام:
//   node tools/youtube/publish-slot.mjs --package deliveries/2027-01-02-daily
//   node tools/youtube/publish-slot.mjs --package ... --privacy unlisted   (تجربة)
//   node tools/youtube/publish-slot.mjs --self-test
// أكواد الخروج: 0 اترفع/متخطى/لسه مش معتمدة · 1 فشل رفع · 2 استخدام · 3 مرفوض (بوابة/sha/قناة)

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { decide, buildMeta, recentUploads, isSamePackage, cairoDay, readManifest } from './publish.mjs';
import { accessToken, myChannel, upload, channelMatches, publicOwner, removeVideo, PRIVACY } from './upload.mjs';

export const SLOT_HOUR = 21; // ٩م
export const SLOT_TZ = 'Africa/Cairo';
const CHANNEL_NAME = 'رمضان كريم';

// فرق القاهرة عن UTC بالدقايق في لحظة معيّنة (بيتغيّر مع التوقيت الصيفي المصري).
export function cairoOffsetMinutes(date) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: SLOT_TZ, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).reduce((acc, x) => { acc[x.type] = x.value; return acc; }, {});
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}

// لحظة ٩م القاهرة ليوم معيّن (YYYY-MM-DD) كطابع UTC بالميلي ثانية.
// بحلقتين: تقدير أوّلي، وبعدين تصحيح بالفرق الحقيقي (صيفي/شتوي).
export function slotInstant(day, hour = SLOT_HOUR) {
  const [y, m, d] = String(day || '').split('-').map(Number);
  if (!y || !m || !d) return NaN;
  const wall = Date.UTC(y, m - 1, d, hour, 0, 0);
  let guess = wall - 2 * 3600000; // تقدير أوّلي (UTC+2 شتاءً)
  for (let k = 0; k < 4; k++) {
    const next = wall - cairoOffsetMinutes(new Date(guess)) * 60000;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

// قرار الرفع: مجدول قبل السلوت، وفوري بعده.
export function planUpload(nowMs, day, hour = SLOT_HOUR) {
  const slot = slotInstant(day, hour);
  if (!Number.isFinite(slot)) {
    return { mode: 'now', privacy: 'public', publishAt: '', reason: 'مفيش تاريخ يوم صالح — نشر فوري' };
  }
  if (nowMs >= slot) {
    return { mode: 'now', privacy: 'public', publishAt: '', reason: 'الوقت عدّى ٩م — نشر فوري مش مكتوم' };
  }
  return { mode: 'scheduled', privacy: 'private', publishAt: new Date(slot).toISOString(), reason: 'مجدول ٩م القاهرة' };
}

function selfTest() {
  let fail = 0;
  const ok = (label, cond) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fail++; };
  const iso = (ms) => new Date(ms).toISOString();

  // ٩م القاهرة = 19:00Z شتاءً (UTC+2) و18:00Z صيفًا (UTC+3).
  ok('٩م القاهرة في يناير = 19:00Z', iso(slotInstant('2027-01-02')) === '2027-01-02T19:00:00.000Z');
  ok('٩م القاهرة في يوليو = 18:00Z (توقيت صيفي)', iso(slotInstant('2027-07-02')) === '2027-07-02T18:00:00.000Z');
  ok('تاريخ غلط = NaN', Number.isNaN(slotInstant('')));
  ok('ساعة مخصّصة (٢٢) بتزحف ساعة', iso(slotInstant('2027-01-02', 22)) === '2027-01-02T20:00:00.000Z');

  // قبل السلوت = private + publishAt
  const before = planUpload(Date.UTC(2027, 0, 2, 7, 0, 0), '2027-01-02'); // ٩ الصبح القاهرة
  ok('الرفع الصبح = مجدول', before.mode === 'scheduled');
  ok('المجدول private', before.privacy === 'private');
  ok('publishAt = ٩م القاهرة', before.publishAt === '2027-01-02T19:00:00.000Z');

  // دقيقة قبل السلوت = مجدول
  const justBefore = planUpload(Date.UTC(2027, 0, 2, 18, 59, 0), '2027-01-02');
  ok('دقيقة قبل ٩م = مجدول', justBefore.mode === 'scheduled' && justBefore.publishAt === '2027-01-02T19:00:00.000Z');

  // بالظبط السلوت = فوري (مش مكتوم)
  const atSlot = planUpload(Date.UTC(2027, 0, 2, 19, 0, 0), '2027-01-02');
  ok('بالظبط ٩م = فوري', atSlot.mode === 'now' && atSlot.privacy === 'public' && atSlot.publishAt === '');

  // بعد السلوت = فوري وعلني
  const late = planUpload(Date.UTC(2027, 0, 2, 21, 30, 0), '2027-01-02');
  ok('بعد ٩م = فوري علني', late.mode === 'now' && late.privacy === 'public');
  ok('الفوري من غير publishAt', late.publishAt === '');

  // يوم صيفي: السلوت UTC أبكر ساعة
  const summer = planUpload(Date.UTC(2027, 6, 2, 17, 30, 0), '2027-07-02'); // ٨:٣٠م القاهرة
  ok('صيفًا ٨:٣٠م = مجدول', summer.mode === 'scheduled' && summer.publishAt === '2027-07-02T18:00:00.000Z');

  console.log(fail ? `youtube-publish-slot self-test: FAIL (${fail})` : 'youtube-publish-slot self-test: PASS');
  process.exit(fail ? 1 : 0);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const i = args.indexOf('--package');
  const dir = i >= 0 ? args[i + 1] : '';
  if (!dir) { console.error('الاستخدام: publish-slot.mjs --package deliveries/YYYY-MM-DD-daily [--privacy X]'); process.exit(2); }
  const pIdx = args.indexOf('--privacy');
  const override = pIdx >= 0 ? args[pIdx + 1] : '';
  if (override && !PRIVACY.includes(override)) {
    console.error(`--privacy لازم يكون واحد من: ${PRIVACY.join(', ')}`);
    process.exit(2);
  }

  const manifest = readManifest(dir);

  // (١) الاعتماد شرط. «لسه مش معتمدة» مش فشل — الـworkflow بيعيد كل ساعة، وأول
  // رن بعد الاعتماد هو اللي بيرفع. الفشل الأحمر محجوز للأخطاء الحقيقية، والسلوت
  // الفايت ليه شبكة أمانه (youtube-slot بيفتح Issue لو مفيش فيديو الليلة).
  if (manifest.approved !== true) {
    console.log('الباقة لسه مش معتمدة — مفيش رفع في الرن ده. الـworkflow هيعيد لوحده.');
    process.exit(0);
  }
  const d = decide(manifest, dir);
  if (d.skip) { console.log(`متخطى: ${d.skip}`); process.exit(0); }
  if (d.duplicate) { console.log(`اترفع قبل كده: ${d.reason} — مفيش رفع تاني.`); process.exit(0); }
  if (!d.ok) { console.error(`مرفوض: ${d.reason}`); process.exit(3); }

  const meta = buildMeta(manifest, dir);
  // يوم الباقة بتوقيت القاهرة — من publish_at، ولو مش موجود من تاريخ النهاردة.
  const day = cairoDay(manifest.publish_at) || cairoDay(new Date().toISOString());
  const plan = override
    ? { mode: 'now', privacy: override, publishAt: '', reason: `تجاوز صريح (--privacy ${override})` }
    : planUpload(Date.now(), day);
  console.log(`الخطة: ${plan.reason}${plan.publishAt ? ` · publishAt=${plan.publishAt}` : ''} · privacy=${plan.privacy}`);

  (async () => {
    const token = await accessToken(process.env);

    // حارس القناة fail-closed: لو مش قادرين نقرا القناة، مفيش رفع.
    let ch = null;
    try {
      ch = await myChannel(token);
    } catch (e) {
      console.error(`مفيش رفع: مش قادر أقرا القناة (${String(e.message || e).slice(0, 120)}) — الحارس fail-closed.`);
      process.exit(3);
    }
    if (!ch) { console.error('مفيش رفع: التوكن مش مربوط بقناة.'); process.exit(3); }
    console.log(`القناة: ${ch.title} (${ch.id})`);
    if (!channelMatches(CHANNEL_NAME, ch.title)) {
      console.error(`القناة مش متوقعة: «${ch.title}» — مفيش رفع.`);
      process.exit(3);
    }

    // سباق الماركر: لو الرفع الأول نجح والكوميت وقع، الفيديو موجود بالفعل.
    let recent = [];
    try {
      recent = await recentUploads(token, ch.id, 10);
    } catch (e) {
      console.error(`مفيش رفع: مش قادر أقرا آخر فيديوهات القناة (${String(e.message || e).slice(0, 120)}).`);
      process.exit(3);
    }
    // المقارنة على يوم الباقة (مش «النهاردة»): نشر متأخر بعد نص الليل لسه نفس الباقة.
    const already = recent.find((v) => isSamePackage(v, meta.title, day));
    if (already) {
      writeFileSync(path.join(dir, 'youtube.json'), JSON.stringify({
        videoId: already.id, url: `https://www.youtube.com/watch?v=${already.id}`,
        privacy: plan.privacy, publish_at: plan.publishAt || null, mode: plan.mode,
        uploaded_at: new Date().toISOString(), channel: ch.title, recovered: true,
      }, null, 2));
      console.log(`الفيديو موجود بالفعل على القناة (${already.id}) — سجّلته بدل ما أرفع نسخة تانية.`);
      process.exit(0);
    }

    const res = await upload(token, {
      file: d.file, title: meta.title, description: meta.description,
      privacy: plan.privacy, publishAt: plan.publishAt, tags: ['رمضان', 'رمضان كريم'],
    });

    // تحقق بعد الرفع من الصفحة العامة — لو طلع على قناة تانية، بيتحذف فورًا.
    // (الفيديو المجدول private، فالصفحة العامة مش هتقول حاجة — والفحص بيتخطى.)
    const owner = await publicOwner(res.id);
    if (owner && !channelMatches(CHANNEL_NAME, owner)) {
      console.error(`الفيديو طلع على «${owner}» — بمسحه فورًا.`);
      try { await removeVideo(token, res.id); } catch (e) { console.error(`المسح فشل: ${String(e.message || e)}`); }
      process.exit(3);
    }
    writeFileSync(path.join(dir, 'youtube.json'), JSON.stringify({
      videoId: res.id, url: `https://www.youtube.com/watch?v=${res.id}`,
      privacy: res.status?.privacyStatus || plan.privacy,
      publish_at: res.status?.publishAt || plan.publishAt || null, mode: plan.mode,
      uploaded_at: new Date().toISOString(), channel: owner || ch.title,
    }, null, 2));
    const when = res.status?.publishAt ? ` · ينشر ${res.status.publishAt}` : ' · منشور';
    console.log(`اترفع: https://www.youtube.com/watch?v=${res.id} · ${res.status?.privacyStatus || plan.privacy}${when} · القناة: ${owner || ch.title}`);
  })().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}

if (import.meta.url === `file://${process.argv[1]}`) main();
