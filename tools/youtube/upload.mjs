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
//   • لو التوكن مالوش صلاحية قراءة (`youtube.readonly`)، `channels.list` بترجع
//     403. ساعتها بنكمل من غير قراءة القناة، وبنأكد اسم القناة **بعد** الرفع من
//     الصفحة العامة للفيديو (`ownerChannelName`). لو مش متطابقة، بنوقف بكود 3
//     وقولنا لازم يتحذف فورًا.
//   • مفيش أي سر بيتطبع. التوكن بيتبدّل بـaccess token وخلاص.
//   • الحذف بـ--delete <videoId> وبيتأكد بعدها إن الفيديو اختفى.
//
// الاستخدام:
//   node tools/youtube/upload.mjs --dry-run [--expect-channel "رمضان كريم"]
//   node tools/youtube/upload.mjs --upload file.mp4 --title "..." [--description ..] [--privacy unlisted]
//   node tools/youtube/upload.mjs --delete <videoId>
//   node tools/youtube/upload.mjs --self-test
// أكواد الخروج: 0 نجاح · 1 استخدام/فشل عادي · 2 خطأ توثيق (invalid_grant/invalid_client) · 3 القناة مش متوقعة

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/youtube/v3';
const UPLOAD_URL = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';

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
      case '--self-test': out.mode = 'self-test'; break;
      case '--title': out.title = val(); break;
      case '--description': out.description = val(); break;
      case '--privacy': out.privacy = val(); break;
      case '--expect-channel': out.expectChannel = val(); break;
      case '--tags': out.tags = val().split(',').map((s) => s.trim()).filter(Boolean); break;
      default: throw new Error(`وسيط غير معروف: ${a}`);
    }
  }
  if (!out.mode) throw new Error('لازم واحد من: --dry-run أو --upload <file> أو --delete <id>');
  if (out.mode === 'upload') {
    out.privacy = out.privacy || 'unlisted';
    if (!PRIVACY.includes(out.privacy)) throw new Error(`--privacy لازم يكون واحد من: ${PRIVACY.join(', ')}`);
    if (!out.title || !out.title.trim()) throw new Error('--upload محتاج --title');
  }
  if (out.mode === 'delete' && !/^[A-Za-z0-9_-]{6,}$/.test(out.videoId || '')) {
    throw new Error('--delete محتاج videoId صالح');
  }
  return out;
}

export function classifyAuthError(text) {
  const t = String(text || '');
  for (const code of AUTH_ERRORS) if (t.includes(code)) return code;
  return '';
}

export function buildMetadata({ title, description, privacy, tags }) {
  return {
    snippet: { title, description: description || '', tags: tags || [], categoryId: '22' },
    status: { privacyStatus: privacy || 'unlisted', selfDeclaredMadeForKids: false },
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
async function accessToken(env) {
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

async function myChannel(token) {
  const json = await apiGet(token, 'channels?part=snippet&mine=true');
  const item = (json.items || [])[0];
  return item ? { id: item.id, title: item.snippet?.title || '' } : null;
}

async function upload(token, opts) {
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

async function removeVideo(token, id) {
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
  ok('لينك الفيديو', videoUrl('abc123') === 'https://www.youtube.com/watch?v=abc123');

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
  let channel = null;
  let canRead = true;
  try {
    channel = await myChannel(token);
  } catch (e) {
    if (/403|insufficient|PERMISSION_DENIED/i.test(String(e.message || e))) {
      canRead = false;
      console.log('التوكن مالوش صلاحية قراءة القناة (youtube.readonly) — هنتأكد من اسم القناة من صفحة الفيديو بعد الرفع.');
    } else {
      throw e;
    }
  }
  if (canRead && !channel) { console.error('التوكن مش مربوط بقناة يوتيوب'); process.exit(1); }
  if (channel) console.log(`القناة: ${channel.title} (${channel.id})`);

  if (opts.mode === 'dry') {
    if (!channel) {
      console.error('dry-run محتاج صلاحية قراءة القناة (youtube.readonly) — التوكن الحالي للرفع بس.');
      process.exit(3);
    }
    if (!channelMatches(opts.expectChannel, channel.title)) {
      console.error(`القناة مش متوقعة: «${channel.title}» ≠ «${opts.expectChannel}» — مفيش رفع.`);
      process.exit(3);
    }
    console.log('dry-run: التوكن شغّال والقناة مطابقة — مفيش رفع.');
    return;
  }
  if (opts.mode === 'upload') {
    if (channel && !channelMatches(opts.expectChannel, channel.title)) {
      console.error(`القناة مش متوقعة: «${channel.title}» ≠ «${opts.expectChannel}» — مفيش رفع.`);
      process.exit(3);
    }
    const res = await upload(token, opts);
    console.log(`اترفع: ${videoUrl(res.id)} · الخصوصية: ${res.status?.privacyStatus || opts.privacy}`);
    if (!channel && opts.expectChannel) {
      const owner = await publicOwner(res.id);
      if (!owner) { console.error(`مش قادر أتأكد من القناة من صفحة الفيديو. راجع ${videoUrl(res.id)} بسرعة وامسحه لو مش «${opts.expectChannel}».`); process.exit(3); }
      console.log(`القناة (من صفحة الفيديو): ${owner}`);
      if (!channelMatches(opts.expectChannel, owner)) {
        console.error(`الفيديو طلع على «${owner}» مش «${opts.expectChannel}» — امسحه فورًا: node tools/youtube/upload.mjs --delete ${res.id}`);
        process.exit(3);
      }
      console.log(`القناة مطابقة: «${owner}».`);
    }
    return;
  }
  if (opts.mode === 'delete') {
    await removeVideo(token, opts.videoId);
    console.log(`اتمسح: ${opts.videoId} (والتحقق بعد الحذف طلع مفيش)`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}
