#!/usr/bin/env node
// رفع/فحص/حذف فيديو على قناة يوتيوب بالتوكن الموجود في الـsecrets.
//
// ليه ده موجود: الرفع كان يدوي، ويوم ٢٧ ديسمبر ٢٠٢٦ الشورت ما اترفعش والفجوة كسرت
// توزيع خلاصة Shorts (٣٦٥ مشاهدة يوم ٢٥ مقابل ٢ يوم ٢٨). الـworkflow اللي كان
// موجود (youtube-slot) بيقرا الـfeed بس ومابيرفعش.
//
// الأمان:
//   • الافتراضي دايمًا `unlisted`. الـpublic محتاج --privacy public صريح.
//   • `--dry-run` بيتحقق من التوكن واسم القناة **قبل** أي رفع. لو القناة مش
//     اللي متوقعة، بيقف بكود 3 — مش بيرفع حاجة.
//   • مفيش أي سر بيتطبع. التوكن بيتبدّل بـaccess token وخلاص.
//   • الحذف بـ--delete <videoId> وبيتأكد بعدها إن الفيديو اختفى.
//   • الصورة المصغّرة بـ--thumb <videoId> --image <file>: يوتيوب بيقبل صورة
//     مخصّصة للشورت من الـAPI (thumbnails.set)، بس لازم الفيديو يكون خلّص
//     معالجة الأول — السكربت بيتأكد من ده قبل الرفع وبيرفض لو لسه بيتعالج.
//
// الاستخدام:
//   node tools/youtube/upload.mjs --dry-run [--expect-channel "رمضان كريم"]
//   node tools/youtube/upload.mjs --upload file.mp4 --title "..." [--description ..] [--privacy unlisted]
//   node tools/youtube/upload.mjs --delete <videoId>
//   node tools/youtube/upload.mjs --thumb <videoId> --image cover.jpg [--expect-channel "رمضان كريم"]
//   node tools/youtube/upload.mjs --self-test
// أكواد الخروج: 0 نجاح · 1 استخدام/فشل عادي · 2 خطأ توثيق (invalid_grant/invalid_client) · 3 القناة مش متوقعة

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/youtube/v3';
const UPLOAD_URL = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
const THUMB_URL = 'https://www.googleapis.com/upload/youtube/v3/thumbnails/set';

// يوتيوب: أقصى ٢ ميجا لصورة الغلاف، وjpg/png بس (توثيق thumbnails.set).
export const THUMB_MAX = 2 * 1024 * 1024;
export const THUMB_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

export const PRIVACY = ['unlisted', 'private', 'public'];
export const AUTH_ERRORS = ['invalid_grant', 'invalid_client', 'unauthorized_client'];

// ---------------------------------------------------------------------------
// أجزاء خالصة (بتتختبر من غير شبكة)
// ---------------------------------------------------------------------------
export function parseArgs(argv) {
  const out = { mode: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} محتاج قيمة`);
      return v;
    };
    switch (a) {
      case '--dry-run': out.mode = 'dry'; break;
      case '--upload': out.mode = 'upload'; out.file = val(); break;
      case '--delete': out.mode = 'delete'; out.videoId = val(); break;
      case '--thumb': out.mode = 'thumb'; out.videoId = val(); break;
      case '--image': out.image = val(); break;
      case '--self-test': out.mode = 'self-test'; break;
      case '--title': out.title = val(); break;
      case '--description': out.description = val(); break;
      case '--privacy': out.privacy = val(); break;
      case '--expect-channel': out.expectChannel = val(); break;
      case '--tags': out.tags = val().split(',').map((s) => s.trim()).filter(Boolean); break;
      default: throw new Error(`وسيط غير معروف: ${a}`);
    }
  }
  if (!out.mode) throw new Error('لازم واحد من: --dry-run أو --upload <file> أو --delete <id> أو --thumb <id>');
  if (out.mode === 'upload') {
    out.privacy = out.privacy || 'unlisted';
    if (!PRIVACY.includes(out.privacy)) throw new Error(`--privacy لازم يكون واحد من: ${PRIVACY.join(', ')}`);
    if (!out.title || !out.title.trim()) throw new Error('--upload محتاج --title');
  }
  if (out.mode === 'delete' && !/^[A-Za-z0-9_-]{6,}$/.test(out.videoId || '')) {
    throw new Error('--delete محتاج videoId صالح');
  }
  if (out.mode === 'thumb') {
    if (!/^[A-Za-z0-9_-]{6,}$/.test(out.videoId || '')) throw new Error('--thumb محتاج videoId صالح');
    if (!out.image) throw new Error('--thumb محتاج --image <file>');
  }
  return out;
}

// نوع الصورة من امتدادها — قبل أي قراءة ملف أو شبكة.
export function thumbType(name) {
  const m = /\.([A-Za-z0-9]+)$/.exec(String(name || ''));
  return m ? (THUMB_TYPES[m[1].toLowerCase()] || '') : '';
}

// فحص الصورة قبل الرفع: النوع والحجم. بيرجّع الـMIME أو بيرمي برسالة عربي واضحة.
export function checkThumb(bytes, name) {
  const type = thumbType(name);
  if (!type) throw new Error(`صورة الغلاف لازم jpg أو png — اللي وصلني: ${name}`);
  if (!(bytes > 3)) throw new Error('صورة الغلاف فاضية');
  if (bytes > THUMB_MAX) throw new Error(`صورة الغلاف ${bytes} بايت — يوتيوب بيرفض أكبر من ٢ ميجا`);
  return type;
}

export function classifyAuthError(text) {
  const t = String(text || '');
  for (const code of AUTH_ERRORS) if (t.includes(code)) return code;
  return '';
}

export function buildMetadata({ title, description, privacy, tags, publishAt }) {
  return {
    snippet: { title, description: description || '', tags: tags || [], categoryId: '22' },
    status: {
      privacyStatus: privacy || 'unlisted',
      selfDeclaredMadeForKids: false,
      // جدولة عند يوتيوب نفسه: الفيديو private لحد publishAt وبعدها بينشر لوحده.
      ...(publishAt ? { publishAt } : {}),
    },
  };
}

export function channelMatches(expected, actual) {
  if (!expected) return true;
  const norm = (s) => String(s || '').replace(/[\u0640\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim();
  return norm(expected) === norm(actual);
}

export function videoUrl(id) { return `https://www.youtube.com/watch?v=${id}`; }

// ---------------------------------------------------------------------------
// الشبكة
// ---------------------------------------------------------------------------
export async function accessToken(env) {
  const body = new URLSearchParams({
    client_id: env.YOUTUBE_CLIENT_ID || '',
    client_secret: env.YOUTUBE_CLIENT_SECRET || '',
    refresh_token: env.YOUTUBE_REFRESH_TOKEN || '',
    grant_type: 'refresh_token',
  });
  const res = await fetch(TOKEN_URL, { method: 'POST', body });
  const text = await res.text();
  if (!res.ok) {
    const code = classifyAuthError(text) || 'token_failed';
    console.error(`توثيق يوتيوب فشل: ${code}`);
    process.exit(2);
  }
  const json = JSON.parse(text);
  if (!json.access_token) { console.error('توثيق يوتيوب فشل: مفيش access_token'); process.exit(2); }
  return json.access_token;
}

async function apiGet(token, path) {
  const res = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} — ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

export async function myChannel(token) {
  const json = await apiGet(token, 'channels?part=snippet&mine=true');
  const item = (json.items || [])[0];
  return item ? { id: item.id, title: item.snippet?.title || '' } : null;
}

export async function upload(token, opts) {
  const size = (await import('node:fs')).statSync(opts.file).size;
  const init = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(size),
      'X-Upload-Content-Type': 'video/*',
    },
    body: JSON.stringify(buildMetadata(opts)),
  });
  const initText = await init.text();
  if (!init.ok) throw new Error(`بدء الرفع فشل: HTTP ${init.status} — ${initText.slice(0, 300)}`);
  const location = init.headers.get('location');
  if (!location) throw new Error('بدء الرفع رجع من غير location');

  const buf = (await import('node:fs')).readFileSync(opts.file);
  const put = await fetch(location, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/*', 'Content-Length': String(size) },
    body: buf,
  });
  const putText = await put.text();
  if (!put.ok) throw new Error(`الرفع فشل: HTTP ${put.status} — ${putText.slice(0, 300)}`);
  return JSON.parse(putText);
}

// اسم القناة من الصفحة العامة للفيديو — من غير أي صلاحية قراءة.
export async function publicOwner(id) {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ar' },
    });
    const html = await res.text();
    const m = html.match(/"ownerChannelName":"([^"]+)"/);
    return m ? m[1] : '';
  } catch { return ''; }
}

// رفع الصورة المصغّرة. ترتيب يوتيوب: الفيديو لازم يكون خلّص معالجة،
// وبعدين thumbnails.set، وبعدها نقرا الفيديو تاني ونجيب لينك الصورة اللي يوتيوب شايفها.
export async function setThumbnail(token, opts) {
  const fs = await import('node:fs');
  const { basename } = await import('node:path');
  const bytes = fs.readFileSync(opts.image);
  const type = checkThumb(bytes.length, opts.image);

  const before = await apiGet(token, `videos?part=processingDetails,status&id=${encodeURIComponent(opts.videoId)}`);
  const item = (before.items || [])[0];
  if (!item) throw new Error(`الفيديو ${opts.videoId} مش موجود على القناة`);
  const proc = item.processingDetails?.processingStatus || 'succeeded';
  if (proc !== 'succeeded') {
    throw new Error(`الفيديو لسه بيتعالج (${proc}) — صورة الشورت لازم تتحط بعد ما المعالجة تخلص`);
  }

  const boundary = '----rkthumb' + Date.now();
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${basename(opts.image)}"\r\n`
    + `Content-Type: ${type}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([head, bytes, tail]);

  const res = await fetch(
    `${THUMB_URL}?videoId=${encodeURIComponent(opts.videoId)}&uploadType=multipart`,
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
  const text = await res.text();
  if (!res.ok) throw new Error(`thumbnails.set فشل: HTTP ${res.status} — ${text.slice(0, 300)}`);

  // التحقق: الفيديو نفسه هو مصدر الحقيقة، مش رد الـset.
  const after = await apiGet(token, `videos?part=snippet&id=${encodeURIComponent(opts.videoId)}`);
  const thumbs = (after.items || [])[0]?.snippet?.thumbnails || {};
  const url = thumbs.maxres?.url || thumbs.standard?.url || thumbs.high?.url || '';
  return { url };
}

export async function removeVideo(token, id) {
  const res = await fetch(`${API}/videos?id=${encodeURIComponent(id)}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`الحذف فشل: HTTP ${res.status} — ${(await res.text()).slice(0, 300)}`);
  const after = await apiGet(token, `videos?part=id&id=${encodeURIComponent(id)}`);
  if ((after.items || []).length) throw new Error(`الفيديو ${id} لسه موجود بعد الحذف`);
}

// ---------------------------------------------------------------------------
// الاختبار السالب — من غير شبكة
// ---------------------------------------------------------------------------
function selfTest() {
  let fail = 0;
  const ok = (label, cond) => { console.log(`${cond ? '✓' : '✗'} ${label}`); if (!cond) fail++; };
  const throws = (label, fn) => { try { fn(); ok(label + ' (المفروض يرفض)', false); } catch { ok(label, true); } };

  ok('الافتراضي unlisted', parseArgs(['--upload', 'a.mp4', '--title', 'x']).privacy === 'unlisted');
  ok('public مسموح لما يتقال', parseArgs(['--upload', 'a.mp4', '--title', 'x', '--privacy', 'public']).privacy === 'public');
  throws('privacy غلط مرفوض', () => parseArgs(['--upload', 'a.mp4', '--title', 'x', '--privacy', 'secret']));
  throws('رفع من غير عنوان مرفوض', () => parseArgs(['--upload', 'a.mp4']));
  throws('من غير وضع مرفوض', () => parseArgs([]));
  throws('videoId غلط مرفوض', () => parseArgs(['--delete', '!!']));
  ok('invalid_grant بيتصنّف', classifyAuthError('{"error":"invalid_grant"}') === 'invalid_grant');
  ok('invalid_client بيتصنّف', classifyAuthError('{"error":"invalid_client"}') === 'invalid_client');
  ok('خطأ تاني مش توثيق', classifyAuthError('quota exceeded') === '');
  ok('القناة المطابقة بتعدي', channelMatches('رمضان كريم', 'رمضان كريم'));
  ok('اختلاف التشكيل بيتجاهل', channelMatches('رمضان كريم', 'رَمَضَان كريم'));
  ok('قناة تانية بتترفض', !channelMatches('رمضان كريم', 'Hamada Zakaria'));
  ok('من غير قناة متوقعة مفيش تحقق', channelMatches('', 'أي حاجة'));
  const md = buildMetadata({ title: 't', privacy: 'unlisted' });
  ok('الميتاداتا unlisted افتراضي', md.status.privacyStatus === 'unlisted');
  ok('الميتاداتا مفيش أطفال', md.status.selfDeclaredMadeForKids === false);
  const sched = buildMetadata({ title: 't', privacy: 'private', publishAt: '2027-01-02T19:00:00.000Z' });
  ok('publishAt بيتحط في status', sched.status.publishAt === '2027-01-02T19:00:00.000Z' && sched.status.privacyStatus === 'private');
  ok('من غير publishAt مفيش المفتاح', !('publishAt' in md.status));
  ok('لينك الفيديو', videoUrl('abc123') === 'https://www.youtube.com/watch?v=abc123');
  ok('--thumb بيقبل صورة', parseArgs(['--thumb', 'TLEOWwCw-bA', '--image', 'c.jpg']).mode === 'thumb');
  throws('--thumb من غير صورة مرفوض', () => parseArgs(['--thumb', 'TLEOWwCw-bA']));
  throws('videoId غلط في --thumb مرفوض', () => parseArgs(['--thumb', '!!', '--image', 'c.jpg']));
  ok('jpg مقبول', thumbType('cover.JPG') === 'image/jpeg');
  ok('png مقبول', thumbType('cover.png') === 'image/png');
  ok('webp مرفوض', thumbType('cover.webp') === '');
  ok('٢ ميجا بالظبط مقبول', checkThumb(THUMB_MAX, 'c.jpg') === 'image/jpeg');
  throws('أكبر من ٢ ميجا مرفوض', () => checkThumb(THUMB_MAX + 1, 'c.jpg'));
  throws('صورة فاضية مرفوضة', () => checkThumb(2, 'c.jpg'));
  throws('امتداد غلط مرفوض قبل الرفع', () => checkThumb(1000, 'c.gif'));

  console.log(fail ? `youtube-upload self-test: FAIL (${fail})` : 'youtube-upload self-test: PASS');
  process.exit(fail ? 1 : 0);
}

// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.mode === 'self-test') return selfTest();

  const env = process.env;
  if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET || !env.YOUTUBE_REFRESH_TOKEN) {
    console.error('التوكن ناقص: YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET / YOUTUBE_REFRESH_TOKEN');
    process.exit(1);
  }
  const token = await accessToken(env);
  const channel = await myChannel(token);
  if (!channel) { console.error('التوكن مش مربوط بقناة يوتيوب'); process.exit(1); }
  console.log(`القناة: ${channel.title} (${channel.id})`);

  if (opts.mode === 'dry') {
    if (!channelMatches(opts.expectChannel, channel.title)) {
      console.error(`القناة مش متوقعة: «${channel.title}» ≠ «${opts.expectChannel}» — مفيش رفع.`);
      process.exit(3);
    }
    console.log('dry-run: التوكن شغّال والقناة مطابقة — مفيش رفع.');
    return;
  }
  if (opts.mode === 'upload') {
    if (!channelMatches(opts.expectChannel, channel.title)) {
      console.error(`القناة مش متوقعة: «${channel.title}» ≠ «${opts.expectChannel}» — مفيش رفع.`);
      process.exit(3);
    }
    const res = await upload(token, opts);
    console.log(`اترفع: ${videoUrl(res.id)} · الخصوصية: ${res.status?.privacyStatus || opts.privacy}`);
    return;
  }
  if (opts.mode === 'delete') {
    await removeVideo(token, opts.videoId);
    console.log(`اتمسح: ${opts.videoId} (والتحقق بعد الحذف طلع مفيش)`);
    return;
  }
  if (opts.mode === 'thumb') {
    if (!channelMatches(opts.expectChannel, channel.title)) {
      console.error(`القناة مش متوقعة: «${channel.title}» ≠ «${opts.expectChannel}» — مفيش تغيير للصورة.`);
      process.exit(3);
    }
    const r = await setThumbnail(token, opts);
    console.log(`THUMB_OK ${opts.videoId} <- ${opts.image}`);
    if (r.url) console.log(`صورة يوتيوب دلوقتي: ${r.url}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}
