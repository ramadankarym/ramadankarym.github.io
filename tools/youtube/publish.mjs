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

import { readFileSync, writeFileSync, existsSync, mkdtempSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { accessToken, myChannel, upload, channelMatches, publicOwner, removeVideo } from './upload.mjs';

export const MIN_TITLE = 3;
export const MAX_TITLE = 100;
export const MAX_DESC = 4900;
export const TITLE_FILE = 'm25_shorts_title.txt';
export const DESC_FILE = 'm25_shorts_desc.txt';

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
  // sha256 إلزامي: من غيره مفيش طريقة نتأكد إن اللي بيترفع هو اللي البوابة فحصته.
  if (!reel.sha256) return { ok: false, reason: 'المانيفست مش معلن sha256 للريل' };
  const got = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (got !== reel.sha256) return { ok: false, reason: 'sha256 الريل مش مطابق للمعلن' };
  // عنوان ووصف الشورت من ملفات الباقة المخصصة ليوتيوب، مش كابشن فيسبوك.
  if (!existsSync(path.join(dir, TITLE_FILE))) return { ok: false, reason: `مفيش ${TITLE_FILE} في الباقة` };
  if (!existsSync(path.join(dir, DESC_FILE))) return { ok: false, reason: `مفيش ${DESC_FILE} في الباقة` };
  return { ok: true, file, reel };
}

export function buildMeta(manifest, dir) {
  const title = readFileSync(path.join(dir, TITLE_FILE), 'utf-8').trim().slice(0, MAX_TITLE);
  const description = readFileSync(path.join(dir, DESC_FILE), 'utf-8').trim().slice(0, MAX_DESC);
  return { title, description };
}

// يوم القاهرة من طابع ISO — نفس أساس حساب الباقة.
export function cairoDay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

// «نفس الباقة» = نفس العنوان **ونفس يوم النشر بالقاهرة**. العنوان لوحده مش كفاية:
// عنوان الشورت بيتكرر (نفس صيغة «باقي N يوم») فممكن يتصادم مع يوم تاني، وساعتها
// لازم الرفع يكمل مش يتخطى.
// المقارنة على **يوم الباقة** مش على «النهاردة»: عنوان الشورت بيتكرر كل يوم
// («باقي N يوم») فالمعيار لازم يكون اليوم اللي بنرفع له.
// وبنقارن `status.publishAt` كمان مش `snippet.publishedAt` لوحده: الفيديو
// المجدول بيترفع `private` و`publishAt` بيبقى بكرة، فلو يوتيوب غيّر معنى
// `publishedAt` (وقت الرفع ← وقت النشر) في أي وقت، الفحص يفضل ماسك التكرار
// بدل ما يرفع نسخة تانية كل ساعة.
export function isSamePackage(video, title, day) {
  if (String(video?.title || '').trim() !== String(title || '').trim()) return false;
  return cairoDay(video?.publishAt) === day || cairoDay(video?.publishedAt) === day;
}

// آخر فيديوهات القناة — بيمنع رفع نسخة تانية لو الرفع الأول نجح والماركر ما اتحفظش.
// بيرجع `publishAt` كمان (محتاج `videos?part=snippet,status`): الفيديو المجدول
// `snippet.publishedAt` بتاعه = وقت الرفع، و`status.publishAt` = ميعاد النشر.
export async function recentUploads(token, channelId, max = 10) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=contentDetails&id=${encodeURIComponent(channelId)}`,
    { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`قراءة القناة فشلت: HTTP ${r.status}`);
  const uploads = (await r.json()).items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) throw new Error('مفيش playlist تحميلات للقناة');
  const p = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=${max}&playlistId=${encodeURIComponent(uploads)}`,
    { headers: { Authorization: `Bearer ${token}` } });
  if (!p.ok) throw new Error(`قراءة آخر الفيديوهات فشلت: HTTP ${p.status}`);
  const items = (await p.json()).items || [];
  const ids = items.map((i) => i.snippet?.resourceId?.videoId).filter(Boolean);
  const byId = new Map();
  if (ids.length) {
    const d = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(ids.join(','))}`,
      { headers: { Authorization: `Bearer ${token}` } });
    if (!d.ok) throw new Error(`قراءة حالة الفيديوهات فشلت: HTTP ${d.status}`);
    for (const v of (await d.json()).items || []) byId.set(v.id, v);
  }
  return ids.map((id) => {
    const v = byId.get(id);
    return {
      id,
      title: v?.snippet?.title || items.find((i) => i.snippet?.resourceId?.videoId === id)?.snippet?.title || '',
      publishedAt: v?.snippet?.publishedAt || '',
      publishAt: v?.status?.publishAt || '',
    };
  });
}

function selfTest() {
  let fail = 0;
  const ok = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); if (!c) fail++; };
  const mk = () => {
    const d = mkdtempSync('/tmp/ytpub-');
    writeFileSync(path.join(d, 'reel.mp4'), 'reel-bytes');
    writeFileSync(path.join(d, 'm25_shorts_title.txt'), 'عنوان الشورت #رمضان_كريم');
    writeFileSync(path.join(d, 'm25_shorts_desc.txt'), '🔗 https://ramadankarym.github.io/');
    return d;
  };
  const sha = (d) => createHash('sha256').update(readFileSync(path.join(d, 'reel.mp4'))).digest('hex');
  const base = (d) => ({
    package_id: 'daily-2027-01-02', approved: true, approved_by: 'Hamada', approved_at: '2027-01-01T20:00:00+02:00',
    gate_verdict: 'PASS', platforms: ['youtube_shorts'], task: { title: 'عنوان المهمة' },
    files: [{ path: 'reel.mp4', kind: 'video', sha256: sha(d) }],
  });

  const d1 = mk();
  ok('باقة معتمدة وPASS بتعدي', decide(base(d1), d1).ok === true);
  ok('من غير اعتماد مرفوضة', decide({ ...base(d1), approved: false }, d1).reason.includes('مش معتمدة'));
  ok('اعتماد من غير اسم مرفوض', decide({ ...base(d1), approved_by: '' }, d1).reason.includes('approved_by'));
  ok('بوابة FAIL مرفوضة', decide({ ...base(d1), gate_verdict: 'FAIL' }, d1).reason.includes('PASS'));
  ok('منصة مش مطلوبة = تخطي', decide({ ...base(d1), platforms: ['facebook_page'] }, d1).skip !== undefined);
  ok('sha256 ناقص مرفوض', decide({ ...base(d1), files: [{ path: 'reel.mp4', kind: 'video' }] }, d1).reason.includes('sha256'));
  ok('sha256 غلط مرفوض', decide({ ...base(d1), files: [{ path: 'reel.mp4', kind: 'video', sha256: 'deadbeef' }] }, d1).reason.includes('مش مطابق'));

  const d3 = mk(); writeFileSync(path.join(d3, 'youtube.json'), '{"videoId":"x"}');
  const dup = decide(base(d3), d3);
  ok('مرفوض لو اترفع قبل كده', dup.duplicate === true);

  const d2 = mk(); const m2 = base(d2); unlinkSync(path.join(d2, 'reel.mp4'));
  ok('من غير ملف ريل مرفوض', decide(m2, d2).reason.includes('مش موجود'));

  const d4 = mk(); unlinkSync(path.join(d4, 'm25_shorts_title.txt'));
  ok('من غير عنوان شورت مرفوض', decide(base(d4), d4).reason.includes(TITLE_FILE));
  const d5 = mk(); unlinkSync(path.join(d5, 'm25_shorts_desc.txt'));
  ok('من غير وصف شورت مرفوض', decide(base(d5), d5).reason.includes(DESC_FILE));

  const meta = buildMeta(base(d1), d1);
  ok('العنوان من ملف الشورت مش من المهمة', meta.title.includes('#رمضان_كريم') && !meta.title.includes('عنوان المهمة'));
  ok('الوصف يبدأ بلينك الموقع', meta.description.startsWith('🔗 https://ramadankarym.github.io/'));
  // سباق الماركر: نفس العنوان بس يوم تاني = مش نفس الباقة، والرفع يكمل.
  ok('نفس العنوان ونفس اليوم = نفس الباقة', isSamePackage({ title: 'عنوان', publishedAt: '2027-01-02T18:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('نفس العنوان ويوم تاني = مش نفس الباقة', !isSamePackage({ title: 'عنوان', publishedAt: '2027-01-01T18:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('عنوان مختلف = مش نفس الباقة', !isSamePackage({ title: 'حاجة تانية', publishedAt: '2027-01-02T18:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('من غير تاريخ نشر = مش نفس الباقة', !isSamePackage({ title: 'عنوان' }, 'عنوان', '2027-01-02'));
  // الفيديو المجدول: publishedAt = وقت الرفع، publishAt = ميعاد النشر. أي واحد
  // فيهم على يوم الباقة = تكرار (الحالتين متغطيين عشان ما نعتمدش على معنى واحد).
  ok('مجدول: publishAt يوم الباقة وpublishedAt يوم تاني = تكرار',
    isSamePackage({ title: 'عنوان', publishedAt: '2027-01-03T18:00:00Z', publishAt: '2027-01-02T19:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('مجدول: publishedAt يوم الباقة وpublishAt يوم تاني = تكرار',
    isSamePackage({ title: 'عنوان', publishedAt: '2027-01-02T09:00:00Z', publishAt: '2027-01-04T19:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('مجدول: الاتنين برّه يوم الباقة = مش تكرار',
    !isSamePackage({ title: 'عنوان', publishedAt: '2027-01-03T18:00:00Z', publishAt: '2027-01-04T19:00:00Z' }, 'عنوان', '2027-01-02'));
  ok('العنوان محدود بـ١٠٠', buildMeta({}, (() => { const d = mk(); writeFileSync(path.join(d, TITLE_FILE), 'x'.repeat(300)); return d; })()).title.length === MAX_TITLE);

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
  const privacy = pIdx >= 0 ? args[pIdx + 1] : 'unlisted';
  const manifest = readManifest(dir);
  const d = decide(manifest, dir);
  if (d.skip) { console.log(`متخطى: ${d.skip}`); process.exit(0); }
  if (!d.ok) { console.error(`مرفوض: ${d.reason}`); process.exit(d.duplicate ? 4 : 3); }

  const meta = buildMeta(manifest, dir);
  (async () => {
    const token = await accessToken(process.env);

    // (٢) حارس القناة fail-closed: لو مش قادرين نقرا القناة، مفيش رفع.
    let ch = null;
    try {
      ch = await myChannel(token);
    } catch (e) {
      console.error(`مفيش رفع: مش قادر أقرا القناة (${String(e.message || e).slice(0, 120)}) — الحارس fail-closed.`);
      process.exit(3);
    }
    if (!ch) { console.error('مفيش رفع: التوكن مش مربوط بقناة.'); process.exit(3); }
    console.log(`القناة: ${ch.title} (${ch.id})`);
    if (!channelMatches('رمضان كريم', ch.title)) {
      console.error(`القناة مش متوقعة: «${ch.title}» — مفيش رفع.`);
      process.exit(3);
    }

    // (٥) سباق الماركر: لو الرفع الأول نجح والكوميت وقع، الفيديو موجود بالفعل
    // على القناة بنفس العنوان. بنلاقيه ونسجّله بدل ما نرفع نسخة تانية.
    let recent = [];
    try {
      recent = await recentUploads(token, ch.id, 10);
    } catch (e) {
      console.error(`مفيش رفع: مش قادر أقرا آخر فيديوهات القناة (${String(e.message || e).slice(0, 120)}).`);
      process.exit(3);
    }
    const day = cairoDay(manifest.publish_at) || cairoDay(new Date().toISOString());
    const already = recent.find((v) => isSamePackage(v, meta.title, day));
    if (already) {
      writeFileSync(path.join(dir, 'youtube.json'), JSON.stringify({
        videoId: already.id, url: `https://www.youtube.com/watch?v=${already.id}`, privacy,
        uploaded_at: new Date().toISOString(), channel: ch.title, recovered: true,
      }, null, 2));
      console.log(`الفيديو موجود بالفعل على القناة (${already.id}) — سجّلته بدل ما أرفع نسخة تانية.`);
      process.exit(0);
    }

    const res = await upload(token, { file: d.file, title: meta.title, description: meta.description, privacy, tags: ['رمضان', 'رمضان كريم'] });

    // تحقق بعد الرفع من الصفحة العامة — لو طلع على قناة تانية، بيتحذف فورًا.
    const owner = await publicOwner(res.id);
    if (owner && !channelMatches('رمضان كريم', owner)) {
      console.error(`الفيديو طلع على «${owner}» — بمسحه فورًا.`);
      try { await removeVideo(token, res.id); } catch (e) { console.error(`المسح فشل: ${String(e.message || e)}`); }
      process.exit(3);
    }
    writeFileSync(path.join(dir, 'youtube.json'), JSON.stringify({
      videoId: res.id, url: `https://www.youtube.com/watch?v=${res.id}`, privacy,
      uploaded_at: new Date().toISOString(), channel: owner || ch.title,
    }, null, 2));
    console.log(`اترفع: https://www.youtube.com/watch?v=${res.id} · ${privacy} · القناة: ${owner || ch.title}`);
  })().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}

if (import.meta.url === `file://${process.argv[1]}`) main();
