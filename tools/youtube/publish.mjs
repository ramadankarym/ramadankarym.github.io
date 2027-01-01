#!/usr/bin/env node
// رفع شورت الباقة اليومية على يوتيوب أوتوماتيك — بعد الاعتماد بس.
//
// الشورت كان بيتعمل بإيد حمادة. الفكرة إن الباقة اللي عدّت البوابة واتعتمدت
// تطلع لوحدها على القناة. الحارس هنا مش «هل نقدر نرفع» — الحارس هو **الاعتماد**:
//
//   ١) `approved: true` في المانيفست، ومعاه `approved_by` و`approved_at`.
//   ٢) `gate_verdict: PASS`.
//   ٣) `platforms` فيها `youtube_shorts`.
//   ٤) الملف بتاع الريل موجود وفيه sha256 مطابق للمعلن.
//   ٥) مفيش `youtube.json` في الباقة (يعني اليوم ده اترفع قبل كده) — منع التكرار.
//
// أي شرط ناقص = مفيش رفع، ورسالة بتقول الناقص بالظبط.
//
// الاستخدام:
//   node tools/youtube/publish.mjs --package deliveries/2027-01-02-daily [--privacy public]
//   node tools/youtube/publish.mjs --self-test
// أكواد الخروج: 0 اترفع/متخطى · 1 فشل رفع · 3 مرفوض (شرط ناقص) · 4 اليوم اترفع قبل كده

import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { accessToken, myChannel, upload, channelMatches } from './upload.mjs';

export const MIN_TITLE = 3;
export const MAX_TITLE = 100;
export const MAX_DESC = 4900;

export function readManifest(dir) {
  const p = path.join(dir, 'manifest.json');
  if (!existsSync(p)) throw new Error(`مفيش مانيفست في ${dir}`);
  return JSON.parse(readFileSync(p, 'utf-8'));
}

// قرار الرفع: بترجع {ok:true} أو {ok:false, reason}
export function decide(manifest, dir) {
  if (manifest.approved !== true) return { ok: false, reason: 'الباقة مش معتمدة (approved مش true)' };
  if (!manifest.approved_by || !manifest.approved_at) return { ok: false, reason: 'الاعتماد من غير approved_by/approved_at' };
  if (String(manifest.gate_verdict || '').toUpperCase() !== 'PASS') {
    return { ok: false, reason: `البوابة مش PASS (${manifest.gate_verdict || 'مفيش'})` };
  }
  const platforms = manifest.platforms || [];
  if (!platforms.includes('youtube_shorts')) return { ok: true, skip: 'الباقة مش مطلوب فيها يوتيوب' };
  if (existsSync(path.join(dir, 'youtube.json'))) {
    return { ok: false, reason: 'اليوم ده اترفع قبل كده (youtube.json موجود)', duplicate: true };
  }
  const reel = (manifest.files || []).find((f) => f.kind === 'video' && /reel\.mp4$/.test(f.path || ''));
  if (!reel) return { ok: false, reason: 'مفيش ملف ريل في المانيٖست' };
  const file = path.join(dir, reel.path);
  if (!existsSync(file)) return { ok: false, reason: `ملف الريل مش موجود: ${reel.path}` };
  if (reel.sha256) {
    const got = createHash('sha256').update(readFileSync(file)).digest('hex');
    if (got !== reel.sha256) return { ok: false, reason: `sha256 الريل مش مطابق للمعلن` };
  }
  return { ok: true, file, reel };
}

export function buildMeta(manifest, dir) {
  const title = String(manifest.task?.title || manifest.package_id || '').trim().slice(0, MAX_TITLE);
  let body = '';
  const capFile = manifest.caption_file;
  if (capFile && existsSync(path.join(dir, capFile))) body = readFileSync(path.join(dir, capFile), 'utf-8');
  const description = (body || title).slice(0, MAX_DESC);
  return { title, description };
}

function selfTest() {
  let fail = 0;
  const ok = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); if (!c) fail++; };
  const base = () => ({
    package_id: 'daily-2027-01-02', approved: true, approved_by: 'Hamada', approved_at: '2027-01-01T20:00:00+02:00',
    gate_verdict: 'PASS', platforms: ['youtube_shorts'], task: { title: 'عنوان تجريبي' },
    files: [{ path: 'reel.mp4', kind: 'video', sha256: '' }], caption_file: 'cap.txt',
  });
  const tmp = () => {
    const d = mkdtempSync('/tmp/ytpub-');
    writeFileSync(path.join(d, 'reel.mp4'), 'x');
    writeFileSync(path.join(d, 'cap.txt'), 'كابشن');
    return d;
  };
  const d1 = tmp();
  ok('باقة معتمدة وPASS بتعدي', decide(base(), d1).ok === true);
  ok('من غير اعتماد مرفوضة', decide({ ...base(), approved: false }, d1).reason.includes('مش معتمدة'));
  ok('اعتماد من غير اسم مرفوض', decide({ ...base(), approved_by: '' }, d1).reason.includes('approved_by'));
  ok('بوابة FAIL مرفوضة', decide({ ...base(), gate_verdict: 'FAIL' }, d1).reason.includes('PASS'));
  ok('منصة مش مطلوبة = تخطي', decide({ ...base(), platforms: ['facebook_page'] }, d1).skip !== undefined);
  writeFileSync(path.join(d1, 'youtube.json'), '{"videoId":"x"}');
  const dup = decide(base(), d1);
  ok('مرفوض لو اترفع قبل كده', dup.duplicate === true);
  const d2 = mkdtempSync('/tmp/ytpub-');
  ok('من غير ملف ريل مرفوض', decide(base(), d2).reason.includes('مش موجود'));
  const meta = buildMeta(base(), d2);
  ok('العنوان من المهمة', meta.title === 'عنوان تجريبي');
  ok('العنوان محدود', buildMeta({ ...base(), task: { title: 'x'.repeat(300) } }, d2).title.length === MAX_TITLE);
  console.log(fail ? `youtube-publish self-test: FAIL (${fail})` : 'youtube-publish self-test: PASS');
  process.exit(fail ? 1 : 0);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const i = args.indexOf('--package');
  const dir = i >= 0 ? args[i + 1] : '';
  if (!dir) { console.error('الاستخدام: publish.mjs --package deliveries/YYYY-MM-DD-daily'); process.exit(2); }
  const pIdx = args.indexOf('--privacy');
  const privacy = pIdx >= 0 ? args[pIdx + 1] : 'public';
  const manifest = readManifest(dir);
  const d = decide(manifest, dir);
  if (d.skip) { console.log(`متخطى: ${d.skip}`); process.exit(0); }
  if (!d.ok) { console.error(`مرفوض: ${d.reason}`); process.exit(d.duplicate ? 4 : 3); }

  const meta = buildMeta(manifest, dir);
  (async () => {
    const token = await accessToken(process.env);
    const ch = await myChannel(token).catch(() => null);
    if (ch) console.log(`القناة: ${ch.title} (${ch.id})`);
    if (ch && !channelMatches('رمضان كريم', ch.title)) {
      console.error(`القناة مش متوقعة: «${ch.title}» — مفيش رفع.`); process.exit(3);
    }
    const res = await upload(token, { file: d.file, title: meta.title, description: meta.description, privacy, tags: ['رمضان', 'رمضان كريم'] });
    const owner = ch?.title || '';
    writeFileSync(path.join(dir, 'youtube.json'), JSON.stringify({
      videoId: res.id, url: `https://www.youtube.com/watch?v=${res.id}`, privacy,
      uploaded_at: new Date().toISOString(), channel: owner || ch?.title || '',
    }, null, 2));
    console.log(`اترفع: https://www.youtube.com/watch?v=${res.id} · ${privacy} · القناة: ${owner || ch?.title || '؟'}`);
  })().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}

if (import.meta.url === `file://${process.argv[1]}`) main();
