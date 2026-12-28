// Greeting-video creator: canvas + MediaRecorder, fully client-side.
// Scene rendering lives in scenes.js and is deterministic in t.
import { FORMATS as BASE_FORMATS, drawScene } from './scenes.js?v=27';
// 4:5 is the Facebook/Instagram feed size: it is not center-cropped like 9:16.
const FORMATS = [{ id: 'portrait', width: 1080, height: 1350 }, ...BASE_FORMATS];

// Page logo stamped on every preview frame and every recorded video: small, slightly translucent, top-left, inside social safe areas.
const LOGO = new Image();
LOGO.crossOrigin = 'anonymous';   // لازم: من غيره الكانفس بيتلوّث ومش بنقدر نطلّع PNG منه
LOGO.decoding = 'async';
LOGO.src = new URL('./logo-256.webp', import.meta.url).href;
function stampLogo(ctx, W, H) {
  if (!LOGO.complete || !LOGO.naturalWidth) return;
  const m = Math.min(W, H);
  const d = Math.round(m * 0.085);
  const tall = H / W > 1.6; // 9:16 story: keep clear of the app header
  const x = Math.round(tall ? W * 0.05 : m * 0.045);
  const y = Math.round(tall ? H * 0.075 : m * 0.045);
  ctx.save();
  ctx.globalAlpha = 0.74;
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(LOGO, x, y, d, d);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#e4c783';
  ctx.lineWidth = Math.max(1, d * 0.025);
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2 - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const STR = {
  ar: {
    dir: 'rtl',
    eyebrow: 'صنّع تهنئتك بنفسك',
    title: 'أنشئ فيديو تهنئة رمضانية',
    sub: 'اختر القالب، اكتب تهنئتك واسمك، ثم حمّل الفيديو جاهزًا للمشاركة. مجاني، بدون اشتراك، وبعلامة صغيرة للصفحة.',
    template: 'القالب',
    ink: 'لون الخط',
    inks: { white: 'أبيض', gold: 'ذهبي' },
    templates: { night: 'المسحراتي', lanterns: 'خيامية', crescent: 'هلال النيل', mosque: 'القلعة', fanous: 'الفانوس', calligraphy: 'مشربية', iftar: 'مدفع الإفطار', geo: 'زخرفة إسلامية', minaret: 'مآذن القاهرة', dawn: 'فجر القاهرة', quran: 'المصحف', suhoor: 'سفرة السحور', clock: 'ساعة رمضان', taraweeh: 'التراويح', misbaha: 'المسبحة', zeina: 'زينة رمضان', gate: 'بوابة القاهرة', qadr: 'ليلة القدر', najma: 'نجمة الزخرفة', qandeel: 'قناديل المسجد', sajjada: 'سجادة الصلاة', mabkhara: 'المبخرة', pyramids: 'الأهرامات', daymosque: 'الجامع نهارًا', windows: 'نوافذ رمضان', door: 'سفرة الإفطار', dome: 'قبة ومئذنة', tanoura: 'التنورة', canopy: 'الفوانيس المعلقة', medallion: 'ميدالية رمضان' },
    format: 'المقاس',
    formats: { portrait: 'فيسبوك 4:5', story: 'ستوري 9:16', square: 'مربع 1:1', wide: 'عريض 16:9' },
    lang: 'اللغة',
    opener: 'جملة افتتاحية (اختياري)',
    openerPh: 'مثال: بسم الله نبدأ',
    line1: 'اسم التهنئة',
    line2: 'وصف التهنئة',
    closing: 'جملة ختامية / دعاء (اختياري)',
    closingPh: 'مثال: اللهم بلغنا رمضان',
    name: 'التوقيع (اختياري)',
    namePh: 'مثال: أحمد محمد',
    length: 'مدة الفيديو',
    seconds: 'ثوانٍ',
    make: 'إنشاء الفيديو',
    making: (p) => `جارٍ الإنشاء ${p}٪`,
    download: 'تحميل الفيديو',
    again: 'إنشاء نسخة جديدة',
    meta: (v) => `${v.ext.toUpperCase()} · ${v.width}×${v.height} · ${v.secs} ثوانٍ · ${v.sizeMB} م.ب`,
    photo: 'صورتك في التهنئة (اختياري)',
    photoClear: 'إزالة الصورة',
    share: 'شارك التهنئة',
    shareVideo: 'مشاركة الفيديو',
    shareMsg: 'عملت فيديو تهنئة رمضانية 🌙 اعمل تهنئتك باسمك من هنا:',
    videoShared: 'تمت المشاركة',
    attachHint: 'الفيديو اتنزّل على جهازك — افتح واتساب وارفقه من المعرض.',
    shareFailed: 'مشاركة الملف مش متاحة في المتصفح ده — نزّلنا الفيديو، ارفقه من المعرض.',
    privacy: 'الفيديو يُصنع بالكامل على جهازك؛ لا يُرفع أي نص أو اسم أو صورة إلى الإنترنت. الموقع بيستخدم عدّاد زيارات بدون كوكيز (GoatCounter)، وأي خدمة خارجية بتشوف عنوان IP زي أي موقع.',
    sound: 'الصوت',
    music: 'موسيقى خلفية',
    musicVol: 'مستوى الموسيقى',
    voice: 'تعليق صوتي بصوتك (اختياري)',
    voiceRec: '🎙 سجّل صوتك',
    voiceStop: '⏹ إيقاف التسجيل',
    voicePlay: '▶ استمع',
    voiceDel: 'حذف التسجيل',
    voiceHint: 'يُسجَّل على جهازك فقط ولا يُرفع. الموسيقى تخفت تلقائيًا أثناء كلامك.',
    voiceRecording: (n) => `جارٍ التسجيل… ${n}`,
    voiceReady: (n) => `تم التسجيل (${n} ث)`,
    voiceDenied: 'لم يُسمح باستخدام المايك. فعّل الإذن من إعدادات المتصفح.',
    voiceUnsupported: 'متصفحك لا يدعم التسجيل الصوتي.',
    unsupported: 'متصفحك لا يدعم إنشاء الفيديو داخل الصفحة.',
    noVideoNone: 'المتصفح ده مفيهوش أدوات إنشاء فيديو خالص (MediaRecorder وWebCodecs الاتنين مش موجودين). نزّل الكارت كصورة من تحت بنفس التصميم، أو افتح الصفحة في كروم على كمبيوتر أو موبايل أحدث لو عايز الفيديو.',
    noVideoCodec: 'المتصفح فيه MediaRecorder بس مش بيدعم أي صيغة فيديو (mp4/webm). نزّل الكارت كصورة من تحت، أو افتح الصفحة في كروم على كمبيوتر أو موبايل أحدث.',
    noVideoStream: 'المتصفح مش قادر يسجّل من الكانفس (canvas.captureStream). نزّل الكارت كصورة من تحت.',
    cardImageBtn: 'نزّل الكارت كصورة',
    cardImageHint: 'الصورة بنفس التصميم وبأعلى جودة — تنفع تبعتها على واتساب أو فيسبوك.',
    cardImageDone: 'نزلت الصورة.',
    cardImageBusy: 'بنجهّز الصورة…',
    cardImageFail: 'مقدرناش نطلّع الصورة على المتصفح ده. جرّب تفتح الصفحة في كروم أو سفاري من جهاز تاني.',
    diagTitle: 'تشخيص: ',
    deliverFail: 'التسجيل خلص بس المتصفح ما رجّعش أي بيانات للملف. جرّب تاني، أو نزّل الكارت كصورة أو GIF من تحت.',
    iosSave: 'حفظ / مشاركة',
    iosSaveHint: 'على آيفون: اضغط مطوّلاً على الصورة أو الفيديو واختار «حفظ في الصور». سفاري بيتجاهل زر التحميل العادي.',
    iosOpenFail: 'مقدرناش نفتح الملف. اضغط مطوّلاً على الصورة أو الفيديو واختار حفظ.',
    gifBtn: 'اعمل نسخة GIF متحركة (٤ ثواني)',
    gifBusy: (n) => `بنجهّز الـGIF… ${n}%`,
    gifHint: 'الـGIF بيتحرك وبيشتغل على أي جهاز، بس من غير صوت — وواتساب بيحوّله لفيديو من غير صوت برضه.',
    gifFail: 'مقدرناش نعمل الـGIF على المتصفح ده. نزّل الكارت كصورة من تحت.',
    gifMeta: (v) => `GIF · ${v.width}×${v.height} · ${v.secs} ثوانٍ · ${v.sizeMB} م.ب`,
    gifDownload: 'تحميل الـGIF',
    gifShare: 'مشاركة الـGIF',
    noSound: 'الفيديو اتنزّل من غير صوت: المتصفح ده مش بيدعم ترميز AAC اللي واتساب وفيسبوك بيقبلوه. عايز الصوت؟ افتح الصفحة على كروم (ويندوز أو أندرويد) أو سفاري.',
    noAacHint: 'المتصفح ده مش بيدعم ترميز AAC، فالفيديو هينزل من غير صوت. عايز صوت؟ افتح الصفحة على كروم (ويندوز أو أندرويد) أو سفاري.',
    line1Default: 'رمضان كريم',
    line2Default: 'كل عام وأنتم بخير',
    namePrefix: 'من ',
    pinTitle: 'معاينة الفيديو',
    pinHint: 'اضغط للتكبير',
    pinAria: 'معاينة الفيديو — اضغط للرجوع إلى المعاينة الكبيرة',
    arNum: (n) => new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(n),
  },
  en: {
    dir: 'ltr',
    eyebrow: 'Make your own greeting',
    title: 'Create a Ramadan greeting video',
    sub: 'Pick a template, write your greeting and name, then download the video, ready to share. Free, no sign-up, and a small page mark.',
    template: 'Template',
    ink: 'Text colour',
    inks: { white: 'White', gold: 'Gold' },
    templates: { night: 'Mesaharaty', lanterns: 'Khayamiya', crescent: 'Nile crescent', mosque: 'The Citadel', fanous: 'The fanous', calligraphy: 'Mashrabiya', iftar: 'Iftar cannon', geo: 'Islamic pattern', minaret: 'Cairo minarets', dawn: 'Cairo dawn', quran: 'The Quran', suhoor: 'Suhoor table', clock: 'Ramadan watch', taraweeh: 'Taraweeh arches', misbaha: 'Prayer beads', zeina: 'Ramadan lights', gate: 'Cairo gate', qadr: 'Night of Power', najma: 'Star medallion', qandeel: 'Mosque lamps', sajjada: 'Prayer rug', mabkhara: 'Incense burner', pyramids: 'The pyramids', daymosque: 'Mosque by day', windows: 'Ramadan windows', door: 'Iftar table', dome: 'Dome and minaret', tanoura: 'Tanoura', canopy: 'Lantern ceiling', medallion: 'Ramadan medallion' },
    format: 'Size',
    formats: { portrait: 'Feed 4:5', story: 'Story 9:16', square: 'Square 1:1', wide: 'Wide 16:9' },
    lang: 'Language',
    opener: 'Opening line (optional)',
    openerPh: 'e.g. In the name of God',
    line1: 'Greeting title',
    line2: 'Greeting description',
    closing: 'Closing wish (optional)',
    closingPh: 'e.g. May Allah accept our fasting',
    name: 'Signature (optional)',
    namePh: 'e.g. Ahmed Mohamed',
    length: 'Video length',
    seconds: 'seconds',
    make: 'Create the video',
    making: (p) => `Creating ${p}%`,
    download: 'Download the video',
    again: 'Start over',
    meta: (v) => `${v.ext.toUpperCase()} · ${v.width}×${v.height} · ${v.secs}s · ${v.sizeMB} MB`,
    photo: 'Your photo in the greeting (optional)',
    photoClear: 'Remove the photo',
    share: 'Share the greeting',
    shareVideo: 'Share the video',
    shareMsg: 'I made a Ramadan greeting video 🌙 Make yours here:',
    videoShared: 'Shared',
    attachHint: 'The video was saved to your device. Open WhatsApp and attach it from your gallery.',
    shareFailed: 'This browser cannot share the file. We saved the video, so attach it from your gallery.',
    privacy: 'The video renders entirely on your device; no text, name or photo is uploaded anywhere. The site uses one visit counter without cookies (GoatCounter); like any website, those services can see your IP address.',
    sound: 'Sound',
    music: 'Background music',
    musicVol: 'Music volume',
    voice: 'Voice-over in your own voice (optional)',
    voiceRec: '🎙 Record your voice',
    voiceStop: '⏹ Stop recording',
    voicePlay: '▶ Listen',
    voiceDel: 'Delete recording',
    voiceHint: 'Recorded on your device only, never uploaded. The music dips automatically while you speak.',
    voiceRecording: (n) => `Recording… ${n}`,
    voiceReady: (n) => `Recorded (${n}s)`,
    voiceDenied: 'Microphone access was not allowed. Enable it in your browser settings.',
    voiceUnsupported: 'Your browser does not support audio recording.',
    unsupported: 'Your browser does not support in-page video creation.',
    noVideoNone: 'This browser has no video tools at all (MediaRecorder and WebCodecs are both missing). Download the card as an image below, or open the page in Chrome on a computer or a newer phone for video.',
    noVideoCodec: 'This browser has MediaRecorder but supports no video format (mp4/webm). Download the card as an image below, or open the page in Chrome on a computer or a newer phone.',
    noVideoStream: 'This browser cannot capture the canvas (canvas.captureStream). Download the card as an image below.',
    cardImageBtn: 'Download the card as an image',
    cardImageHint: 'Same design, full quality — ready to share on WhatsApp or Facebook.',
    cardImageDone: 'Image downloaded.',
    cardImageBusy: 'Preparing the image…',
    cardImageFail: 'Could not create the image in this browser. Try opening the page in Chrome or Safari on another device.',
    diagTitle: 'Diagnostic: ',
    deliverFail: 'Recording finished but the browser returned no data for the file. Try again, or download the card as an image or GIF below.',
    iosSave: 'Save / Share',
    iosSaveHint: 'On iPhone: long-press the image or video and choose "Save to Photos". Safari ignores the normal download button.',
    iosOpenFail: "We couldn't open the file. Long-press the image or video and choose Save.",
    gifBtn: 'Make an animated GIF (4 seconds)',
    gifBusy: (n) => `Building the GIF… ${n}%`,
    gifHint: 'The GIF moves and plays on any device, but it has no sound — WhatsApp turns it into a silent video anyway.',
    gifFail: "We couldn't build the GIF in this browser. Download the card as an image below.",
    gifMeta: (v) => `GIF · ${v.width}×${v.height} · ${v.secs}s · ${v.sizeMB} MB`,
    gifDownload: 'Download the GIF',
    gifShare: 'Share the GIF',
    noSound: 'The video was saved without sound: this browser cannot encode AAC, which WhatsApp and Facebook accept. For sound, open this page in Chrome (Windows or Android) or Safari.',
    noAacHint: 'This browser cannot encode AAC, so the video will be saved without sound. For sound, open this page in Chrome (Windows or Android) or Safari.',
    line1Default: 'Ramadan Kareem',
    line2Default: 'Wishing you a blessed month',
    namePrefix: 'From ',
    pinTitle: 'Live preview',
    pinHint: 'Tap to enlarge',
    pinAria: 'Live preview — tap to go back to the full preview',
    arNum: (n) => String(n),
  },
};

const $ = (id) => document.getElementById(id);
// ---- Sound: licensed background music + optional voice-over recorded by the visitor ----
const audio = { ctx: null, music: null, musicLoading: null, voice: null, voiceBlob: null, rec: null, recTimer: 0, previewEl: null };
function getCtx() {
  if (!audio.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  return audio.ctx;
}
function decode(ctx, arrayBuffer) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(arrayBuffer, resolve, reject);
    if (p && p.catch) p.catch(reject);
  });
}
function loadMusic(ctx) {
  if (audio.music) return Promise.resolve(audio.music);
  if (!audio.musicLoading) {
    audio.musicLoading = Promise.all(['/music-loop.b64'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('music'); return r.text(); })))
      .then((parts) => {
        const bin = atob(parts.join('').replace(/\s+/g, ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return decode(ctx, bytes.buffer);
      })
      .then((buf) => { audio.music = buf; return buf; })
      .catch(() => { audio.musicLoading = null; return null; });
  }
  return audio.musicLoading;
}
// Builds the soundtrack for a video of `secs` seconds; returns { track, stop } or null.
async function buildSoundtrack(secs) {
  const useMusic = $('rk-music').checked;
  if (!useMusic && !audio.voice) return null;
  const ctx = getCtx();
  if (!ctx || !ctx.createMediaStreamDestination) return null;
  const dest = ctx.createMediaStreamDestination();
  const nodes = [];
  const now = ctx.currentTime + 0.08;
  const vol = Number($('rk-music-vol').value) / 100;
  const hasVoice = !!audio.voice;
  const voiceAt = 0.7;
  let voiceEnd = 0;
  if (hasVoice) voiceEnd = Math.min(secs - 0.3, voiceAt + audio.voice.duration);
  if (useMusic) {
    const buf = await loadMusic(ctx);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ctx.createGain();
      const full = vol * 0.8;
      const low = full * 0.28;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(hasVoice ? low : full, now + 1.0);
      if (hasVoice) {
        g.gain.setValueAtTime(low, now + Math.max(1.0, voiceEnd - 0.1));
        g.gain.linearRampToValueAtTime(full, now + voiceEnd + 0.7);
      }
      g.gain.setValueAtTime(full, now + Math.max(0.1, secs - 1.6));
      g.gain.linearRampToValueAtTime(0, now + secs);
      src.connect(g); g.connect(dest);
      src.start(now, 12);
      src.stop(now + secs + 0.2);
      nodes.push(src);
    }
  }
  if (hasVoice) {
    const v = ctx.createBufferSource();
    v.buffer = audio.voice;
    const vg = ctx.createGain();
    vg.gain.value = 1.4;
    v.connect(vg); vg.connect(dest);
    v.start(now + voiceAt);
    nodes.push(v);
  }
  const track = dest.stream.getAudioTracks()[0];
  return track ? { track, stop: () => { nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); track.stop(); } } : null;
}

// ---- Font size: one control for the whole card, per-line overrides behind "more options" ----
const SIZE_OPTS = [0.8, 1, 1.25];
const SIZE_LABELS = { ar: ['صغير', 'وسط', 'كبير'], en: ['Small', 'Medium', 'Large'] };
const SIZE_ARIA = { ar: 'حجم الخط', en: 'Font size' };
const SIZE_AUTO = { ar: 'تلقائي', en: 'Auto' };
const SIZE_HINT = { ar: 'تلقائي بيظبط كل سطر على قد طول النص. عايز تتحكم في سطر لوحده؟ افتح «خيارات أكتر».', en: 'Auto fits every line to its length. Want one line on its own? Open "More options".' };
const MORE_LABEL = { ar: 'خيارات أكتر', en: 'More options' };
const SIZE_KEYS = ['opener', 'line1', 'line2', 'closing', 'name'];
const SIZE_MODES = ['auto', 'small', 'medium', 'large'];
const SIZE_CSS = '.rk-size { display: flex; align-items: center; gap: 6px; }\n'
  + '.rk-size-label { color: #9caf9f; font-size: 12px; margin-inline-end: 4px; }\n'
  + '.rk-size button { flex: 1; min-height: 36px; padding: 0 8px; border: 1px solid rgba(228, 199, 131, .22); border-radius: 9px; color: #ecd8a4; background: rgba(7, 27, 23, .55); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }\n'
  + '.rk-size button[aria-pressed="true"] { border-color: #e4c783; background: rgba(228, 199, 131, .2); color: #fff4d2; }\n'
  + '.rk-size button:focus-visible { outline: 2px solid #e4c783; outline-offset: 2px; }\n'
  + '.rk-size-hint { margin: 0; color: #9caf9f; font-size: 12px; line-height: 1.7; }\n'
  + '.rk-adv { border: 1px solid rgba(228, 199, 131, .18); border-radius: 12px; background: rgba(228, 199, 131, .03); }\n'
  + '.rk-adv summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer; padding: 11px 13px; color: #dbcea9; font-size: 13px; font-weight: 600; list-style: none; }\n'
  + '.rk-adv summary::-webkit-details-marker { display: none; }\n'
  + '.rk-adv summary::after { content: "\\2039"; color: #e4c783; font-size: 15px; transform: rotate(-90deg); transition: transform .2s ease; }\n'
  + '.rk-adv[open] summary::after { transform: rotate(90deg); }\n'
  + '.rk-adv-body { display: flex; flex-direction: column; gap: 10px; padding: 2px 13px 13px; }';
function masterValue() { return { small: 0.8, medium: 1, large: 1.25 }[state.sizeMode] || 1; }
function effSizes() {
  if (state.sizeMode === 'custom') return state.sizes;
  const v = masterValue();
  return { opener: v, line1: v, line2: v, closing: v, name: v };
}
function renderSizeRow(key) {
  const row = document.querySelector(`.rk-size[data-key="${key}"]`);
  if (!row) return;
  const lab = $('t-' + key);
  row.querySelector('.rk-size-label').textContent = lab ? lab.textContent.trim() : SIZE_ARIA[state.lang];
  row.querySelectorAll('button').forEach((b, i) => {
    b.textContent = SIZE_LABELS[state.lang][i];
    b.setAttribute('aria-pressed', String(state.sizeMode === 'custom' && state.sizes[key] === SIZE_OPTS[i]));
  });
}
function renderMasterSize() {
  const row = document.querySelector('.rk-size-master');
  if (!row) return;
  row.querySelector('.rk-label').textContent = SIZE_ARIA[state.lang];
  row.querySelectorAll('button').forEach((b, i) => {
    b.textContent = i === 0 ? SIZE_AUTO[state.lang] : SIZE_LABELS[state.lang][i - 1];
    b.setAttribute('aria-pressed', String(state.sizeMode === SIZE_MODES[i]));
  });
  row.querySelector('.rk-size-hint').textContent = SIZE_HINT[state.lang];
}
function advAudioLabel() {
  const L = state.lang;
  let voice = false, on = false;
  try { voice = !!(audio && audio.voiceBlob); } catch (e) { voice = false; }
  try { on = !!($('rk-music') && $('rk-music').checked); } catch (e) { on = false; }
  if (voice) return L === 'en' ? 'your voice' : 'صوتك';
  if (on) return L === 'en' ? 'background music' : 'موسيقى خلفية';
  return L === 'en' ? 'no sound' : 'بدون صوت';
}
function renderAdvLabel() {
  const sm = document.querySelector('.rk-adv summary');
  if (sm) sm.textContent = MORE_LABEL[state.lang] + ' · ' + advAudioLabel();
}
function injectSizes() {
  if (document.querySelector('.rk-size-master')) return;
  const st = document.createElement('style'); st.textContent = SIZE_CSS; document.head.appendChild(st);
  const anchor = $('rk-name') ? $('rk-name').closest('.rk-field') : null;
  const host = anchor ? anchor.parentNode : $('rk-controls');
  if (!host) return;
  const field = document.createElement('div');
  field.className = 'rk-field rk-size-master';
  field.innerHTML = '<span class="rk-label"></span><div class="rk-pills" role="group"><button class="rk-pill" type="button"></button><button class="rk-pill" type="button"></button><button class="rk-pill" type="button"></button><button class="rk-pill" type="button"></button></div><p class="rk-size-hint"></p>';
  field.querySelector('.rk-pills').setAttribute('aria-label', SIZE_ARIA[state.lang]);
  field.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
    state.sizeMode = SIZE_MODES[i];
    renderMasterSize(); SIZE_KEYS.forEach(renderSizeRow);
    startPreview();
  }));
  const adv = document.createElement('details');
  adv.className = 'rk-adv';
  adv.innerHTML = '<summary></summary><div class="rk-adv-body"></div>';
  const body = adv.querySelector('.rk-adv-body');
  SIZE_KEYS.forEach((key) => {
    const input = $('rk-' + key);
    if (!input) return;
    const row = document.createElement('div');
    row.className = 'rk-size'; row.dataset.key = key; row.setAttribute('role', 'group');
    row.innerHTML = '<span class="rk-size-label"></span><button type="button"></button><button type="button"></button><button type="button"></button>';
    row.setAttribute('aria-label', SIZE_ARIA[state.lang]);
    row.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
      const cur = effSizes();
      state.sizes = { opener: cur.opener, line1: cur.line1, line2: cur.line2, closing: cur.closing, name: cur.name };
      state.sizes[key] = SIZE_OPTS[i];
      state.sizeMode = 'custom';
      SIZE_KEYS.forEach(renderSizeRow); renderMasterSize();
      startPreview();
    }));
    body.appendChild(row);
  });
  if (anchor) anchor.insertAdjacentElement('afterend', field); else host.appendChild(field);
  field.insertAdjacentElement('afterend', adv);
  renderMasterSize(); renderAdvLabel(); SIZE_KEYS.forEach(renderSizeRow);
}
function applySizeLang() { renderMasterSize(); renderAdvLabel(); SIZE_KEYS.forEach(renderSizeRow); }

function micMime() {
  for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
    try { if (MediaRecorder.isTypeSupported(m)) return m; } catch { /* next */ }
  }
  return '';
}
function setVoiceUi(mode) {
  const rec = $('rk-voice-rec'), play = $('rk-voice-play'), del = $('rk-voice-del');
  rec.textContent = mode === 'recording' ? s().voiceStop : s().voiceRec;
  rec.classList.toggle('is-rec', mode === 'recording');
  play.hidden = mode !== 'ready';
  del.hidden = mode !== 'ready';
  play.textContent = s().voicePlay;
  del.textContent = s().voiceDel;
  try { renderAdvLabel(); } catch (e) { /* labels not injected yet */ }
}
function clearVoice() {
  audio.voice = null; audio.voiceBlob = null;
  if (audio.previewEl) { audio.previewEl.pause(); audio.previewEl = null; }
  $('rk-voice-status').textContent = '';
  setVoiceUi('idle');
}
async function toggleVoiceRecord() {
  if (audio.rec) { audio.rec.stop(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    $('rk-voice-status').textContent = s().voiceUnsupported; return;
  }
  const ctx = getCtx();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { $('rk-voice-status').textContent = s().voiceDenied; return; }
  clearVoice();
  const mime = micMime();
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = [];
  const t0 = performance.now();
  const maxSecs = Math.max(3, state.duration - 1);
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    clearInterval(audio.recTimer);
    stream.getTracks().forEach((t) => t.stop());
    audio.rec = null;
    const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
    try {
      const buf = await decode(ctx, await blob.arrayBuffer());
      audio.voice = buf; audio.voiceBlob = blob;
      $('rk-voice-status').textContent = s().voiceReady(s().arNum(Math.round(buf.duration * 10) / 10));
      setVoiceUi('ready');
    } catch {
      $('rk-voice-status').textContent = s().voiceUnsupported;
      setVoiceUi('idle');
    }
  };
  audio.rec = rec;
  rec.start();
  setVoiceUi('recording');
  audio.recTimer = setInterval(() => {
    const el = (performance.now() - t0) / 1000;
    $('rk-voice-status').textContent = s().voiceRecording(`${s().arNum(Math.floor(el))}/${s().arNum(maxSecs)}`);
    if (el >= maxSecs && audio.rec) audio.rec.stop();
  }, 250);
}
function playVoice() {
  if (!audio.voiceBlob) return;
  if (audio.previewEl) audio.previewEl.pause();
  const el = new Audio(URL.createObjectURL(audio.voiceBlob));
  audio.previewEl = el;
  el.play().catch(() => {});
}

// Sound controls are injected here so the page markup stays untouched.
const SOUND_CSS = ".rk-sound { gap: 9px; padding: 12px; border: 1px solid rgba(228, 199, 131, .2); border-radius: 14px; background: rgba(228, 199, 131, .035); }\n.rk-check { display: flex; align-items: center; gap: 10px; min-height: 44px; color: #ecd8a4; font-size: 14px; font-weight: 600; cursor: pointer; }\n.rk-check input { width: 22px; height: 22px; accent-color: #e4c783; }\n.rk-voice-row { display: flex; flex-wrap: wrap; gap: 8px; }\n.rk-voice-row .ambience-button { min-height: 44px; }\n.rk-voice-row .is-rec { border-color: #e0795f; color: #ffd9cc; background: rgba(224, 121, 95, .18); }\n.rk-voice-status:empty { display: none; }\n.rk-hint { color: #9caf9f; font-size: 12px; line-height: 1.7; }\n\n.rk-music-credit a { color: #e4c783; }\n";
const SOUND_HTML = "<div class=\"rk-field rk-sound\">\n                <span class=\"rk-label\" id=\"t-sound\">الصوت</span>\n                <label class=\"rk-check\"><input type=\"checkbox\" id=\"rk-music\" checked /> <span id=\"t-music\">موسيقى خلفية</span></label>\n                <label class=\"rk-label\" for=\"rk-music-vol\" id=\"t-music-vol\">مستوى الموسيقى</label>\n                <input class=\"rk-range\" id=\"rk-music-vol\" type=\"range\" min=\"10\" max=\"100\" step=\"5\" value=\"55\" />\n                <span class=\"rk-label\" id=\"t-voice\">تعليق صوتي بصوتك (اختياري)</span>\n                <div class=\"rk-voice-row\">\n                  <button class=\"ambience-button\" id=\"rk-voice-rec\" type=\"button\">🎙 سجّل صوتك</button>\n                  <button class=\"ambience-button\" id=\"rk-voice-play\" type=\"button\" hidden>▶ استمع</button>\n                  <button class=\"ambience-button\" id=\"rk-voice-del\" type=\"button\" hidden>حذف التسجيل</button>\n                </div>\n                <span class=\"rk-note rk-voice-status\" id=\"rk-voice-status\" aria-live=\"polite\"></span>\n                <span class=\"rk-hint\" id=\"rk-voice-hint\"></span>\n              </div>";
// Text colour: white, gold or black for the whole greeting. Tap the active one again to go
// back to the template's own palette.
const INK_KEYS = ['white', 'gold'];
function renderInkPills() {
  const box = $('rk-inks');
  if (!box) return;
  box.textContent = '';
  for (const v of INK_KEYS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rk-pill';
    b.textContent = s().inks[v];
    b.setAttribute('aria-pressed', String(state.ink === v));
    b.addEventListener('click', () => {
      state.ink = state.ink === v ? '' : v;
      renderInkPills();
      startPreview();
    });
    box.appendChild(b);
  }
}

function injectInk() {
  if ($('rk-inks')) return;
  const anchor = $('rk-formats').closest('.rk-field');
  const field = document.createElement('div');
  field.className = 'rk-field';
  field.innerHTML = '<span class="rk-label" id="t-ink"></span><div class="rk-pills" id="rk-inks" role="group"></div>';
  anchor.insertAdjacentElement('afterend', field);
}

function injectSound() {
  if ($('rk-music')) return;
  try { injectPin(); } catch (e) { console.warn(e); }
  try { injectSizes(); } catch (e) { console.warn(e); }
  const st = document.createElement('style'); st.textContent = SOUND_CSS; document.head.appendChild(st);
  const tpl = document.createElement('template'); tpl.innerHTML = SOUND_HTML.trim();
  const node = tpl.content.firstElementChild;
  const adv = document.querySelector('.rk-adv-body');
  if (adv) adv.appendChild(node);
  else {
    const anchor = $('rk-duration').closest('.rk-field');
    anchor.parentNode.insertBefore(node, anchor);
  }
  const music = $('rk-music');
  if (music) music.addEventListener('change', renderAdvLabel);
  renderAdvLabel();
}
const CREDIT = {
  ar: 'الموسيقى: «Desert City» تأليف Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>)، رخصة <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.',
  en: 'Music: "Desert City" by Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>), licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.',
};

const canvas = $('rk-canvas');
const state = {
  lang: (document.documentElement.lang || 'ar').toLowerCase().startsWith('en') ? 'en' : 'ar',
  template: 'night', format: /iphone|ipad|ipod/i.test(navigator.userAgent || '') ? 'portrait' : 'story', duration: 8, recording: false, video: null, photo: null, ink: '',
  sizes: { opener: 1, line1: 1, line2: 1, closing: 1, name: 1 }, sizeMode: 'auto',
};


let fontReady = null;
// ---- H.264 + AAC in MP4 through WebCodecs -------------------------------
// WhatsApp documents only H.264 + AAC in MP4, with the moov box first:
// https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/video-messages
// Chrome's MediaRecorder writes Opus inside MP4, so a recorded MP4 plays but is
// not the file WhatsApp documents. Safari records MP4 with AAC itself, and
// Chrome/Edge on Windows, macOS and Android can encode AAC through WebCodecs.
let muxerPromise = null;
function loadMuxer() {
  if (!muxerPromise) muxerPromise = import('./vendor/mp4-muxer.min.mjs');
  return muxerPromise;
}

// ملاحظة مهمة: الدالة دي بتقيس قدرة WebCodecs بس — هل المتصفح يقدر
// يطلّع AAC بنفسه. مش بتقيس قدرة المتصفح على التسجيل أصلًا: Safari/iOS
// بيسجّل MP4 بصوت AAC من MediaRecorder مباشرة من غير WebCodecs خالص،
// ومسار التسجيل بيتفرّع على iosish قبل ما يسأل الدالة دي. عشان كده
// رجوعها بـ{audio:false} على جهاز مش معناه إن الفيديو هيطلع من غير صوت.
async function probeMp4Aac() {
  const caps = { video: null, audio: false };
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return caps;
  for (const codec of ['avc1.42E028', 'avc1.42E01E', 'avc1.4D4028', 'avc1.4D401F', 'avc1.640028']) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec, width: 1080, height: 1920, bitrate: 8000000, framerate: 30 });
      if (r && r.supported) { caps.video = codec; break; }
    } catch { /* try the next profile */ }
  }
  try {
    const r = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 });
    caps.audio = !!(r && r.supported);
  } catch { caps.audio = false; }
  return caps;
}

async function startAacMp4(opts) {
  const { Muxer, ArrayBufferTarget } = await loadMuxer();
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: opts.width, height: opts.height },
    ...(opts.audioTrack ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } } : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let failed = null;
  const onError = (e) => { failed = e; };
  const vEnc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: onError });
  vEnc.configure({ codec: opts.codec, width: opts.width, height: opts.height, bitrate: opts.videoBitrate, framerate: 30, avc: { format: 'avc' } });
  let aEnc = null;
  let aPump = null;
  if (opts.audioTrack) {
    aEnc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: onError });
    aEnc.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 });
    const proc = new MediaStreamTrackProcessor({ track: opts.audioTrack });
    const reader = proc.readable.getReader();
    aPump = (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        try { if (aEnc.state === 'configured') aEnc.encode(value); } finally { value.close(); }
      }
    })().catch(() => {});
  }
  let frames = 0;
  return {
    addFrame(cv, t) {
      if (failed || vEnc.state !== 'configured' || vEnc.encodeQueueSize > 8) return;
      let frame = null;
      try {
        frame = new VideoFrame(cv, { timestamp: Math.round(t * 1e6), duration: 33333 });
        vEnc.encode(frame, { keyFrame: frames % 60 === 0 });
        frames += 1;
      } catch { /* skip this frame rather than break the recording */ }
      finally { if (frame) frame.close(); }
    },
    async stop() {
      if (aPump) { try { await Promise.race([aPump, new Promise((r) => setTimeout(r, 1500))]); } catch { /* timed out */ } }
      try { await vEnc.flush(); } catch { /* reported through failed */ }
      if (aEnc) { try { await aEnc.flush(); } catch { /* reported through failed */ } }
      try { vEnc.close(); } catch { /* already closed */ }
      if (aEnc) { try { aEnc.close(); } catch { /* already closed */ } }
      if (failed) throw failed;
      muxer.finalize();
      return new Blob([muxer.target.buffer], { type: 'video/mp4' });
    },
  };
}

function ensureFont() {
  if (!fontReady) {
    fontReady = Promise.all([
      document.fonts.load('400 90px Lalezar', 'رمضان كريم Ramadan Kareem'),
      document.fonts.load('800 60px Cairo'),
      document.fonts.load('700 40px Cairo'),
      document.fonts.load('400 30px Cairo'),
    ]).catch(() => {});
  }
  return fontReady;
}

const fmt = () => FORMATS.find((f) => f.id === state.format) || FORMATS[0];
const s = () => STR[state.lang];

function sceneText() {
  return {
    opener: $('rk-opener').value, line1: $('rk-line1').value, line2: $('rk-line2').value, closing: $('rk-closing').value, name: $('rk-name').value,
    namePrefix: $('rk-name').value.trim() ? s().namePrefix : '', sizes: effSizes(), font: 'Cairo, Tajawal, sans-serif', dir: s().dir, photo: state.photo, ink: state.ink || undefined,
  };
}

// Live preview loop (paused while recording).
let previewRaf = 0;
// Pinned preview: on phones the video holds the top of the screen while the visitor scrolls and
// types in the fields below, the way the mushaf player stays put while you read.
const pin = { box: null, canvas: null, title: null, meta: null, hint: null, show: false };
function injectPin() {
  if (pin.box) return;
  const box = document.createElement('div');
  box.className = 'rk-pin';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'rk-pin-btn';
  const cv = document.createElement('canvas');
  cv.className = 'rk-pin-canvas'; cv.width = 108; cv.height = 192;
  const txt = document.createElement('span'); txt.className = 'rk-pin-txt';
  const title = document.createElement('b'), meta = document.createElement('em'), hint = document.createElement('span');
  txt.append(title, meta, hint);
  btn.append(cv, txt); box.append(btn);
  document.body.appendChild(box);
  pin.box = box; pin.canvas = cv; pin.title = title; pin.meta = meta; pin.hint = hint;
  pinText();
  btn.addEventListener('click', () => {
    const target = canvas.closest('.creator-stage') || canvas;
    target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' });
  });
  let raf = 0;
  const check = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; updatePin(); }); };
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  // The keyboard shrinks the visible area and the browser scrolls the field it thinks is best;
  // it does not know about the pinned bar, so lift the field clear of it. Runs after the keyboard settles.
  const lift = () => {
    if (!pin.show) return;
    const el = document.activeElement;
    if (!el || !el.getBoundingClientRect || !el.closest || !el.closest('#creator')) return;
    const r = el.getBoundingClientRect(), top = pin.box.getBoundingClientRect().bottom + 12;
    if (r.top < top) window.scrollBy(0, -(top - r.top));
  };
  document.addEventListener('focusin', () => setTimeout(lift, 260));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(lift, 180));
  updatePin();
}
function prefersReduced() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}
function pinText() {
  if (!pin.box) return;
  const t = s(), meta = t.formats[state.format] || '';
  if (pin.title.textContent !== t.pinTitle) pin.title.textContent = t.pinTitle;
  if (pin.meta.textContent !== meta) pin.meta.textContent = meta;
  if (pin.hint.textContent !== t.pinHint) pin.hint.textContent = t.pinHint;
  pin.box.setAttribute('aria-label', t.pinAria);
  pin.box.setAttribute('dir', t.dir);
}
// The pinned bar shows while the big preview is above the fold and the maker is still on screen.
function wantPin() {
  if (state.recording || !pin.box) return false;
  if (window.innerWidth >= 760) return false;
  const creator = $('creator');
  if (!creator) return false;
  if (creator.getBoundingClientRect().bottom < 80) return false;
  return canvas.getBoundingClientRect().bottom < 24;
}
function updatePin() {
  if (!pin.box) return;
  const on = wantPin();
  if (on === pin.show) return;
  pin.show = on;
  pin.box.classList.toggle('on', on);
  document.documentElement.classList.toggle('rk-pin-on', on);
  if (on) {
    pinText();
    const h = Math.round(pin.box.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--rk-pin-h', h + 'px');
    drawPin(0);
  } else {
    document.documentElement.style.removeProperty('--rk-pin-h');
    startPreview();
  }
}
function drawPin(t) {
  const f = fmt(), mc = pin.canvas;
  if (!mc) return;
  const h = 192, w = Math.max(40, Math.round(h * f.width / f.height));
  if (mc.width !== w || mc.height !== h) { mc.width = w; mc.height = h; }
  const ctx = mc.getContext('2d');
  if (!ctx) return;
  drawScene(ctx, state.template, w, h, t, sceneText());
  stampLogo(ctx, w, h);
}
function startPreview() {
  cancelAnimationFrame(previewRaf);
  if (state.recording) return;
  if (pin.show) pinText();
  const f = fmt();
  canvas.width = Math.round(f.width * 0.5);
  canvas.height = Math.round(f.height * 0.5);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const start = performance.now();
  let n = 0;
  const tick = (now) => {
    const t = ((now - start) / 1000) % 20;
    n++;
    if (pin.show) {
      // The pinned bar is on screen and the big preview is not: draw the small canvas only (~20 fps).
      if (n % 3 === 0 && !document.hidden) drawPin(t);
    } else {
      drawScene(ctx, state.template, canvas.width, canvas.height, t, sceneText());
      stampLogo(ctx, canvas.width, canvas.height);
    }
    previewRaf = requestAnimationFrame(tick);
  };
  ensureFont().then(() => { previewRaf = requestAnimationFrame(tick); });
}

function setProgress(p) {
  $('rk-progress').hidden = p === null;
  if (p !== null) $('rk-progress-fill').style.width = p + '%';
}

function videoSupport() {
  if (typeof MediaRecorder === 'undefined' && typeof VideoEncoder === 'undefined') return 'none';
  if (typeof HTMLCanvasElement === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return 'stream';
  // ملاحظة: مش بنقرر من isTypeSupported هنا. في متصفحات قديمة بترجّع false لكل الصيغ
  // وبعدين تسجّل بصيغة افتراضية شغالة، فالقرار الحقيقي في firstThatBuilds.
  return 'ok';
}

// تسجيل من غير ما نعلن صيغة: بعض المتصفحات بترفض التصريح وبعدين تسجّل بصيغة افتراضية.
function defaultRecorder(tracks) {
  try {
    // mimeType فاضية قبل start() في كروم — بنحدد النوع بعد ما التسجيل يبدأ.
    const rec = new MediaRecorder(new MediaStream(tracks));
    return { rec, mime: '', ext: '' };
  } catch { return null; }
}

// نوع الملف الفعلي: من المسجّل بعد start()، ولو لسه فاضي نفترض webm ونكمّل.
function actualType(rec) {
  const raw = (rec && rec.mimeType) || '';
  const base = raw.split(';')[0].trim().toLowerCase() || 'video/webm';
  let ext = 'webm';
  if (base.indexOf('mp4') >= 0) ext = 'mp4';
  else if (base.indexOf('matroska') >= 0) ext = 'mkv';
  else if (base.indexOf('3gpp') >= 0) ext = '3gp';
  return { mime: raw || base, base, ext };
}

function cardFileName() {
  const f = fmt();
  return `ramadan-kareem-${state.template}-${f.width}x${f.height}.png`;
}

function exportCardImage() {
  const f = fmt();
  const c = document.createElement('canvas');
  c.width = f.width; c.height = f.height;
  const cx = c.getContext('2d');
  const t = Math.min(2, Math.max(0.6, state.duration / 4));
  drawScene(cx, state.template, c.width, c.height, t, sceneText());
  stampLogo(cx, c.width, c.height);
  const btn = document.getElementById('rk-fallback-img');
  const lbl = document.getElementById('rk-fallback-img-label');
  const hint = document.getElementById('rk-fallback-hint');
  const backLabel = s().cardImageBtn;
  const restore = () => {
    if (btn) btn.disabled = false;
    if (lbl) lbl.textContent = backLabel;
  };
  if (btn) btn.disabled = true;
  if (lbl) lbl.textContent = s().cardImageBusy;
  if (hint) hint.textContent = '';
  const fail = () => {
    restore();
    if (hint) hint.textContent = s().cardImageFail;
  };
  try {
    c.toBlob((blob) => {
      if (!blob) { fail(); return; }
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = cardFileName();
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 20000);
        restore();
        if (hint) hint.textContent = s().cardImageDone;
      } catch { fail(); }
    }, 'image/png');
  } catch { fail(); }
}

const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '') || (/macintosh/i.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);

// سطر تشخيص على الشاشة — بيظهر لما حاجة تفشل، عشان نعرف وقعنا فين بدل التخمين.
function showDiag(message) {
  const d = document.getElementById('rk-diag');
  if (!d) return;
  d.hidden = false;
  d.textContent = s().diagTitle + message;
}

// ---- GIF fallback --------------------------------------------------------
// آخر مخرج قبل كارت الصورة: فريمات من نفس drawScene، بترميز GIF في الجافاسكريبت
// على طول — من غير MediaRecorder ولا WebCodecs، فبيشتغل على أي متصفح بيرسم كانفس.
const GIF_SECS = 4;
const GIF_FPS = 8;
const GIF_PALS = 4;

// نفس نسبة التصميم، وأقصر ضلع ٥٤٠ بكسل — ٥٤٠×٩٦٠ للستوري.
function gifSize() {
  const f = fmt();
  const scale = Math.min(0.5, Math.sqrt((540 * 960) / (f.width * f.height)));
  return { W: 2 * Math.round((f.width * scale) / 2), H: 2 * Math.round((f.height * scale) / 2) };
}

async function makeGif() {
  if (state.recording) return;
  const btn = document.getElementById('rk-gif');
  const lbl = document.getElementById('rk-gif-label');
  const hint = document.getElementById('rk-fallback-hint');
  const { W, H } = gifSize();
  const idleLabel = s().gifBtn;
  hideResult();
  state.recording = true;
  if (btn) btn.disabled = true;
  if (hint) hint.textContent = '';
  const say = (pct) => {
    setProgress(pct);
    if (lbl) lbl.textContent = s().gifBusy(pct);
  };
  let wakeLock = null;
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch { wakeLock = null; }
  cancelAnimationFrame(previewRaf);
  try {
    await ensureFont();
    const G = await import('./gifenc.js?v=1');
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const text = sceneText();
    // أربع بالِتّات، واحدة لكل ثانية. بتتحسب من نسخة مصغّرة (نص المقاس) عشان
    // الحساب يفضل رخيص على موبايل قديم، وبتتخزن كألوان RGB بس.
    const sw = Math.max(2, Math.round(W / 2)), sh = Math.max(2, Math.round(H / 2));
    const sc = document.createElement('canvas');
    sc.width = sw; sc.height = sh;
    const sctx = sc.getContext('2d', { willReadFrequently: true });
    const palettes = [];
    for (let p = 0; p < GIF_PALS; p++) {
      drawScene(sctx, state.template, sw, sh, p + 0.5, text);
      palettes.push(G.quantize(sctx.getImageData(0, 0, sw, sh).data, 256, { format: 'rgb565' }));
      say(Math.round(((p + 1) / (GIF_PALS + 1)) * 100));
      await new Promise((r) => setTimeout(r, 0));
    }
    const gif = G.GIFEncoder();
    const total = GIF_SECS * GIF_FPS;
    const delay = Math.round(1000 / GIF_FPS);
    for (let i = 0; i < total; i++) {
      const t = i / GIF_FPS;
      drawScene(ctx, state.template, W, H, t, text);
      stampLogo(ctx, W, H);
      const pal = palettes[Math.min(GIF_PALS - 1, Math.floor(t))];
      const idx = G.applyPalette(ctx.getImageData(0, 0, W, H).data, pal, 'rgb565');
      gif.writeFrame(idx, W, H, { palette: pal, delay });
      say(25 + Math.round(((i + 1) / total) * 75));
      // yield بمهمة مش بـrAF: الكانفس مش في الصفحة، فمفيش داعي نستنى التركيب —
      // وrAF بيتأخر لما الصفحة نفسها بترسم كتير، وده بيخلي الـGIF ياخد وقت أطول من اللازم.
      await new Promise((r) => setTimeout(r, 0));
    }
    gif.finish();
    const bytes = gif.bytes();
    const blob = new Blob([bytes], { type: 'image/gif' });
    if (!blob.size) throw new Error('empty gif');
    state.video = {
      url: URL.createObjectURL(blob), blob, ext: 'gif', gif: true, noSound: true,
      sizeMB: (blob.size / (1024 * 1024)).toFixed(1),
      width: W, height: H, secs: GIF_SECS,
    };
    if (hint) hint.textContent = s().cardImageHint;
    showResult();
  } catch {
    if (hint) hint.textContent = s().gifFail;
  } finally {
    state.recording = false;
    if (btn) btn.disabled = false;
    if (lbl) lbl.textContent = idleLabel;
    setProgress(null);
    startPreview();
    try { if (wakeLock) wakeLock.release(); } catch { /* already released */ }
  }
}

function showNoVideo(reason) {
  const box = $('rk-unsupported');
  const aacWarn = document.getElementById('rk-aac-warning');
  if (aacWarn) aacWarn.hidden = true;
  if (box) {
    box.hidden = false;
    box.textContent = reason === 'none' ? s().noVideoNone : (reason === 'stream' ? s().noVideoStream : s().noVideoCodec);
  }
  const wrap = document.getElementById('rk-fallback');
  if (wrap) {
    wrap.hidden = false;
    const label = document.getElementById('rk-fallback-img-label');
    if (label) label.textContent = s().cardImageBtn;
    const hint = document.getElementById('rk-fallback-hint');
    if (hint) hint.textContent = s().cardImageHint;
    const btn = document.getElementById('rk-fallback-img');
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = '1';
      btn.addEventListener('click', exportCardImage);
    }
    // الـGIF مخرج إنقاذ: بيظهر بس هنا، في مسار فشل الفيديو، والمسار العادي ما بيعرفوش.
    const gifBtn = document.getElementById('rk-gif');
    if (gifBtn) {
      const gifLbl = document.getElementById('rk-gif-label');
      if (gifLbl) gifLbl.textContent = s().gifBtn;
      gifBtn.hidden = false;
      if (!gifBtn.dataset.wired) {
        gifBtn.dataset.wired = '1';
        gifBtn.addEventListener('click', makeGif);
      }
    }
  }
}

async function generate() {
  if (state.recording) return;
  const support = videoSupport();
  if (support !== 'ok') {
    showNoVideo(support);
    return;
  }
  $('rk-unsupported').hidden = true;
  const diagEl = document.getElementById('rk-diag');
  if (diagEl) diagEl.hidden = true;
  hideResult();
  await ensureFont();
  state.recording = true;
  updatePin();
  let wakeLock = null;
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch { wakeLock = null; }
  cancelAnimationFrame(previewRaf);
  const makeBtn = $('rk-make');
  makeBtn.disabled = true;
  const oldHint = document.getElementById('rk-keep-open'); if (oldHint) oldHint.remove();
  let hint = null;
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      hint = document.createElement('p');
      hint.id = 'rk-keep-open';
      hint.textContent = state.lang === 'en' ? 'Keep the screen open until the video finishes' : 'خلي الشاشة مفتوحة لحد ما الفيديو يخلص';
      hint.style.cssText = 'margin:8px 0 0;text-align:center;font-size:14px;font-weight:600;color:#ffd98a;opacity:.92';
      makeBtn.insertAdjacentElement('afterend', hint);
    }
  } catch { hint = null; }
  const f = fmt();
  canvas.width = f.width;
  canvas.height = f.height;
  const ctx = canvas.getContext('2d');
  setProgress(0);
  const stream = canvas.captureStream(30);
  let sound = null;
  try { sound = await buildSoundtrack(state.duration); } catch { sound = null; }
  const ua = navigator.userAgent || '';
  const iosish = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const caps = await probeMp4Aac();
  let webcodecs = null;
  // Safari بيطلع MP4 بصوت AAC بنفسه. كروم/إيدج بيسجّلوا Opus جوّه MP4 وواتساب
  // ما بيقبلوش، فبنستخدم WebCodecs لما AAC متاح.
  if (!iosish && caps.video && caps.audio && typeof MediaStreamTrackProcessor !== 'undefined') {
    try {
      webcodecs = await startAacMp4({ width: f.width, height: f.height, codec: caps.video, videoBitrate: 8000000, audioTrack: sound ? sound.track : null });
    } catch { webcodecs = null; }
  }
  const bits = iosish ? 4000000 : 8000000;
  // isTypeSupported بيكدب: بيرجّع true لـmime والمسجّل نفسه بيرمي NotSupportedError.
  // فبنبني المسجّل فعلًا ونجرّب اللي بعده لو رمى.
  const builds = (c) => {
    const tracks = [...stream.getVideoTracks()];
    if (c.audio && sound) tracks.push(sound.track);
    return new MediaRecorder(new MediaStream(tracks), { mimeType: c.mime, videoBitsPerSecond: bits });
  };
  const firstThatBuilds = (list) => {
    for (const c of list) {
      try { if (!MediaRecorder.isTypeSupported(c.mime)) continue; } catch { continue; }
      try { return { rec: builds(c), mime: c.mime, ext: c.ext }; } catch { /* lied: next */ }
    }
    return null;
  };
  let pickedRec = null;
  let mp4Silent = false;
  if (!webcodecs) {
    if (iosish) {
      pickedRec = firstThatBuilds([
        { mime: 'video/mp4', ext: 'mp4', audio: true },
        { mime: 'video/mp4;codecs=avc1', ext: 'mp4', audio: true },
        { mime: 'video/webm', ext: 'webm', audio: true },
      ]);
    }
    if (!pickedRec) {
      // MP4 من غير مسار صوت: H.264 بس، وده اللي واتساب بيسمح بيه.
      pickedRec = firstThatBuilds([
        { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', audio: false },
        { mime: 'video/mp4;codecs=avc1', ext: 'mp4', audio: false },
      ]);
      if (pickedRec) mp4Silent = !!sound;
    }
    if (!pickedRec) {
      pickedRec = firstThatBuilds([
        { mime: 'video/webm;codecs=vp8', ext: 'webm', audio: true },
        { mime: 'video/webm;codecs=vp9', ext: 'webm', audio: true },
        { mime: 'video/webm;codecs=h264', ext: 'webm', audio: true },
        { mime: 'video/x-matroska;codecs=avc1', ext: 'mkv', audio: true },
        { mime: 'video/3gpp', ext: '3gp', audio: true },
        { mime: 'video/webm', ext: 'webm', audio: true },
      ]);
    }
    if (!pickedRec) {
      // آخر محاولة: من غير mimeType خالص، ونقرا الصيغة اللي المتصفح اختارها.
      const tracks = [...stream.getVideoTracks()];
      if (sound) tracks.push(sound.track);
      pickedRec = defaultRecorder(tracks);
    }
  }
  if (!webcodecs && !pickedRec) {
    state.recording = false;
    try { if (wakeLock) wakeLock.release(); } catch { /* already released */ }
    if (hint) hint.remove();
    makeBtn.disabled = false;
    $('rk-make-label').textContent = s().make;
    setProgress(null);
    stream.getTracks().forEach((tr) => tr.stop());
    if (sound) sound.stop();
    startPreview();
    showNoVideo(videoSupport() === 'ok' ? 'codec' : videoSupport());
    return;
  }
  const rec = pickedRec ? pickedRec.rec : null;
  const picked = pickedRec ? { mime: pickedRec.mime, ext: pickedRec.ext } : { mime: 'video/mp4', ext: 'mp4' };
  const chunks = [];
  let done = null;
  if (rec) {
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    done = new Promise((resolve) => {
      let settled = false;
      const settle = (why) => { if (settled) return; settled = true; resolve(why); };
      // iOS بيبعت آخر جزء مع حدث الإيقاف نفسه، مش في ondataavailable.
      rec.onstop = (e) => {
        if (e && e.data && e.data.size) chunks.push(e.data);
        settle('stop');
      };
      rec.onerror = () => settle('error');
    });
    rec.start(250);
    if (!picked.mime) {
      const at = actualType(rec);
      picked.mime = at.base;
      picked.ext = at.ext;
    }
  }
  const t0 = performance.now();
  const text = sceneText();
  const bail = (message) => {
    state.recording = false;
    try { if (wakeLock) wakeLock.release(); } catch { /* already released */ }
    if (hint) hint.remove();
    makeBtn.disabled = false;
    $('rk-make-label').textContent = s().make;
    setProgress(null);
    stream.getTracks().forEach((tr) => tr.stop());
    if (sound) sound.stop();
    startPreview();
    if (message) { $('rk-unsupported').hidden = false; $('rk-unsupported').textContent = message; }
    else { showNoVideo('codec'); }
  };
  let blob = null;
  let ext = picked.ext;
  try {
    await new Promise((resolve) => {
      const tick = (now) => {
        const t = (now - t0) / 1000;
        drawScene(ctx, state.template, canvas.width, canvas.height, t, text);
        stampLogo(ctx, canvas.width, canvas.height);
        if (webcodecs) webcodecs.addFrame(canvas, t);
        const p = Math.min(100, Math.round((t / state.duration) * 100));
        setProgress(p);
        $('rk-make-label').textContent = s().making(s().arNum(p));
        if (t < state.duration) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    if (webcodecs) {
      blob = await webcodecs.stop();
      ext = 'mp4';
    } else {
      try { rec.stop(); } catch { /* already stopped */ }
      // WebKit ما بيسيبش onstop ييجي أحيانًا لما الستريم فيه مسار صوت من AudioContext
      // (webkit bug 212274)، فالوعد كان بيفضل معلّق والتقدم يقف على ١٠٠ للأبد.
      // بنستنى ٦ ثواني وبعدها نكمّل باللي معانا.
      const why = await Promise.race([done, new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
      if (why !== 'stop') showDiag(`stop=${why} · chunks=${chunks.length}`);
      blob = new Blob(chunks, { type: (picked.mime || 'video/webm').split(';')[0] });
    }
  } catch (err) {
    blob = null;
    showDiag(`render=${(err && err.name) || '?'} ${(err && err.message) || ''}`.trim());
  }
  if (!blob || !blob.size) { bail(s().deliverFail + (chunks.length ? ` (chunks=${chunks.length})` : '')); return; }
  state.video = {
    url: URL.createObjectURL(blob), blob, ext, noSound: mp4Silent && !!sound,
    sizeMB: (blob.size / (1024 * 1024)).toFixed(1),
    width: f.width, height: f.height, secs: state.duration,
  };
  state.recording = false;
  updatePin();
  makeBtn.disabled = false;
  $('rk-make-label').textContent = s().make;
  setProgress(null);
  showResult();
  startPreview();
}

function showResult() {
  const v = state.video;
  if (!v) return;
  const vid = $('rk-video');
  const img = document.getElementById('rk-gif-img');
  const dlLabel = document.getElementById('t-download');
  const shLabel = document.getElementById('t-share-video');
  if (v.gif) {
    vid.hidden = true;
    vid.removeAttribute('src');
    if (img) { img.src = v.url; img.hidden = false; }
    if (dlLabel) dlLabel.textContent = IS_IOS ? s().iosSave : s().gifDownload;
    if (shLabel) shLabel.textContent = s().gifShare;
  } else {
    if (img) { img.hidden = true; img.removeAttribute('src'); }
    vid.hidden = false;
    vid.muted = false;
    vid.src = v.url;
    if (dlLabel) dlLabel.textContent = IS_IOS ? s().iosSave : s().download;
    if (shLabel) shLabel.textContent = s().shareVideo;
  }
  $('rk-meta').textContent = v.gif ? s().gifMeta(v) : s().meta(v);
  let note = document.getElementById('rk-sound-note');
  if (!note) {
    note = document.createElement('p');
    note.id = 'rk-sound-note';
    note.style.cssText = 'margin:6px 0 0;font-size:13px;font-weight:600;color:#ffd98a;opacity:.95';
    $('rk-meta').insertAdjacentElement('afterend', note);
  }
  note.hidden = !v.noSound && !v.gif;
  if (v.gif) note.textContent = s().gifHint;
  else if (v.noSound) note.textContent = s().noSound;
  $('rk-result').hidden = false;
  setupShare();
  $('rk-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function siteUrl() {
  const canonical = document.querySelector('link[rel="canonical"]');
  return canonical ? canonical.href : location.href;
}

function setupShare() {
  const box = $('rk-share');
  if (!box) return;
  const shareVideoBtn = $('rk-share-video');
  let file = null;
  try {
    const type = state.video.blob.type || (state.video.ext === 'mp4' ? 'video/mp4' : 'video/webm');
    file = new File([state.video.blob], `ramadan-kareem.${state.video.ext}`, { type });
  } catch { file = null; }
  const canShareFiles = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));

  // الفيديو نفسه هو اللي بيتبعت — مش لينك الموقع. على الموبايل بيفتح شيت
  // المشاركة بنفس الملف، وواتساب بيتختار منها. لو المتصفح مش بيعرف يشارك
  // ملفات، بننزّل الفيديو وبنقول له سطر واحد يرفقه — ممنوع نبعت لينك مكانه.
  const shareFile = async () => {
    if (!state.video) return;
    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], title: document.title, text: s().shareMsg });
        $('rk-share-status').textContent = s().videoShared;
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
      $('rk-share-status').textContent = s().shareFailed;
      download();
      return;
    }
    download();
    $('rk-share-status').textContent = s().attachHint;
  };

  shareVideoBtn.hidden = false;
  shareVideoBtn.onclick = shareFile;
  $('rk-share-status').textContent = '';
  box.hidden = false;
}
function hideResult() {
  $('rk-result').hidden = true;
  if (state.video) { URL.revokeObjectURL(state.video.url); state.video = null; }
  $('rk-video').removeAttribute('src');
  const img = document.getElementById('rk-gif-img');
  if (img) { img.removeAttribute('src'); img.hidden = true; }
}

// على iOS سفاري بيتجاهل download على blob:، فبنروح لشيت المشاركة (أو تاب جديد
// يحفظ منه الزائر) بدل ما الزرار يبان شغال وهو مش بيعمل حاجة.
async function iosDeliver() {
  const v = state.video;
  if (!v) return;
  try {
    const file = new File([v.blob], `ramadan-kareem.${v.ext}`, { type: v.blob.type || 'video/mp4' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      await navigator.share({ files: [file], title: document.title });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    showDiag(`share=${(err && err.name) || '?'}`);
  }
  try {
    const w = window.open(v.url, '_blank');
    if (w) { showDiag(s().iosSaveHint); return; }
  } catch { /* popup blocked */ }
  showDiag(s().iosOpenFail);
}

function deliver() {
  if (IS_IOS) { iosDeliver(); return; }
  download();
}

function download() {
  const v = state.video;
  if (!v) return;
  const a = document.createElement('a');
  a.href = v.url;
  a.download = `ramadan-kareem-${state.template}-${v.width}x${v.height}.${v.ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Live thumbnail grid: each tile is a small canvas animating its own template.
const gridTiles = [];
let gridRaf = 0;
let gridLast = 0;
let gridIo = null;
let gridCollapse = null;
const GRID_VISIBLE = 6;
function buildTemplateGrid(containerId, entries, current, onPick) {
  const box = $(containerId);
  const oldMore = box.parentNode && box.parentNode.querySelector('.rk-more');
  if (oldMore) oldMore.remove();
  if (gridCollapse) { document.removeEventListener('pointerdown', gridCollapse, true); gridCollapse = null; }
  box.textContent = '';
  box.classList.add('rk-grid');
  gridTiles.length = 0;
  const text = () => ({ opener: '', closing: '', line1: '', line2: '', name: '', namePrefix: '', font: 'Cairo, Tajawal, sans-serif', dir: 'rtl', photo: null });
  for (const [value, label] of entries) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'rk-tile';
    tile.setAttribute('aria-pressed', String(value === current));
    const cv = document.createElement('canvas');
    cv.width = 108; cv.height = 192;
    const name = document.createElement('span');
    name.className = 'rk-tile-name';
    name.textContent = label;
    tile.appendChild(cv);
    tile.appendChild(name);
    tile.addEventListener('click', () => {
      onPick(value);
      for (const child of box.children) child.setAttribute('aria-pressed', String(child === tile));
      startPreview();
    });
    box.appendChild(tile);
    gridTiles.push({ ctx: cv.getContext('2d'), template: value, phase: Math.random() * 14, el: tile });
  }
  cancelAnimationFrame(gridRaf);
  const tick = (now) => {
    gridRaf = requestAnimationFrame(tick);
    if (now - gridLast < 100) return; // ~10fps is plenty for thumbnails
    gridLast = now;
    const t = now / 1000;
    for (const tile of gridTiles) {
      if (!tile.ctx) continue;
      const r = tile.el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > window.innerHeight + 80) continue;
      drawScene(tile.ctx, tile.template, 108, 192, (t + tile.phase) % 20, text());
    }
  };
  // six templates are enough to choose from; the rest stay one tap away. The button works both
  // ways, and a click anywhere outside the grid folds it back to six.
  const rest = gridTiles.slice(GRID_VISIBLE);
  if (rest.length) {
    for (const tile of rest) tile.el.classList.add('rk-hide');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'rk-more';
    let expanded = false;
    const moreLabel = (open) => (state.lang === 'en'
      ? (open ? `Show the first ${GRID_VISIBLE}` : `Show all ${entries.length} templates`)
      : (open ? `اقفل، اعرض ${s().arNum(GRID_VISIBLE)} بس` : `شوف الـ${s().arNum(entries.length)} قالب كلهم`));
    const setOpen = (open) => {
      expanded = open;
      for (const tile of rest) tile.el.classList.toggle('rk-hide', !open);
      more.textContent = moreLabel(open);
      more.setAttribute('aria-expanded', String(open));
    };
    setOpen(false);
    more.addEventListener('click', () => setOpen(!expanded));
    box.parentNode.insertBefore(more, box.nextSibling);
    const field = box.closest('.rk-field') || box.parentNode;
    gridCollapse = (ev) => {
      if (!expanded || field.contains(ev.target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', gridCollapse, true);
  }
  // animate only while the grid is on screen
  if (gridIo) gridIo.disconnect();
  const io = new IntersectionObserver((obs) => {
    if (obs[0].isIntersecting) { gridRaf = requestAnimationFrame(tick); }
    else { cancelAnimationFrame(gridRaf); }
  });
  io.observe(box);
  gridIo = io;
}

function buildPills(containerId, entries, current, onPick) {
  const box = $(containerId);
  box.textContent = '';
  for (const [value, label] of entries) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rk-pill';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(value === current));
    b.addEventListener('click', () => {
      onPick(value);
      for (const child of box.children) child.setAttribute('aria-pressed', String(child === b));
      startPreview();
    });
    box.appendChild(b);
  }
}

function renderControls() {
  const t = s();
  $('t-eyebrow').textContent = t.eyebrow;
  $('creator-title').textContent = t.title;
  $('t-sub').textContent = t.sub;
  $('t-template').textContent = t.template;
  $('t-format').textContent = t.format;
  if ($('t-ink')) $('t-ink').textContent = t.ink;
  renderInkPills();
  $('t-lang').textContent = t.lang;
  $('t-opener').textContent = t.opener;
  $('t-closing').textContent = t.closing;
  $('rk-opener').placeholder = t.openerPh;
  $('rk-closing').placeholder = t.closingPh;
  $('t-line1').textContent = t.line1;
  $('t-line2').textContent = t.line2;
  $('t-name').textContent = t.name;
  $('rk-name').placeholder = t.namePh;
  $('t-length').textContent = t.length;
  $('rk-duration-value').textContent = t.arNum(state.duration);
  $('t-seconds').textContent = t.seconds;
  $('rk-make-label').textContent = t.make;
  $('t-photo').textContent = t.photo;
  $('t-sound').textContent = t.sound;
  $('t-music').textContent = t.music;
  $('t-music-vol').textContent = t.musicVol;
  $('t-voice').textContent = t.voice;
  $('rk-voice-hint').textContent = t.voiceHint;
  applySizeLang();
  setVoiceUi(audio.rec ? 'recording' : audio.voice ? 'ready' : 'idle');
  const shareLabel = $('t-share');
  if (shareLabel) shareLabel.textContent = t.share;
  $('t-share-video').textContent = t.shareVideo;
  $('t-download').textContent = t.download;
  $('t-again').textContent = t.again;
  $('t-privacy').textContent = t.privacy;
  $('rk-controls').dir = t.dir;
  $('rk-opener').dir = t.dir;
  $('rk-closing').dir = t.dir;
  $('rk-line1').dir = t.dir;
  $('rk-line2').dir = t.dir;
  $('rk-name').dir = t.dir;
  buildTemplateGrid('rk-templates', Object.entries(t.templates), state.template, (v) => { state.template = v; });
  buildPills('rk-formats', Object.entries(t.formats), state.format, (v) => { state.format = v; });
  buildPills('rk-langs', [['ar', 'العربية'], ['en', 'English']], state.lang, (v) => {
    state.lang = v;
    $('rk-opener').value = '';
    $('rk-closing').value = '';
    $('rk-line1').value = t && STR[v].line1Default;
    $('rk-line2').value = STR[v].line2Default;
    renderControls();
  });
}

// تحذير مسبق: لو المتصفح مش بيدعم AAC، المستخدم يعرف قبل ما يستنى الثمانية ثواني.
// الفحص بيحصل مرة واحدة وقت فتح الأداة، والتحقق النهائي لسه بيتم وقت التسجيل.
async function warnIfNoAac() {
  const makeBtn = $('rk-make');
  if (!makeBtn || document.getElementById('rk-aac-warning')) return;
  const ua = navigator.userAgent || '';
  const iosish = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (iosish) return; // سفاري بيسجّل MP4 بصوت AAC بنفسه
  let caps = {audio: true};
  try { caps = await probeMp4Aac(); } catch { return; }
  if (caps.audio || !document.body.contains(makeBtn)) return;
  const p = document.createElement('p');
  p.id = 'rk-aac-warning';
  p.textContent = s().noAacHint;
  p.style.cssText = 'margin:8px 0 0;text-align:center;font-size:13px;line-height:1.7;color:#ffd98a;opacity:.9';
  makeBtn.insertAdjacentElement('afterend', p);
}

function init() {
  injectInk();
  injectSound();
  $('rk-line1').value = s().line1Default;
  $('rk-line2').value = s().line2Default;
  renderControls();
  $('rk-opener').addEventListener('input', startPreview);
  $('rk-closing').addEventListener('input', startPreview);
  $('rk-line1').addEventListener('input', startPreview);
  $('rk-line2').addEventListener('input', startPreview);
  $('rk-name').addEventListener('input', startPreview);
  $('rk-duration').addEventListener('input', () => {
    state.duration = Number($('rk-duration').value);
    $('rk-duration-value').textContent = s().arNum(state.duration);
  });
  $('rk-photo').addEventListener('change', () => {
    const file = $('rk-photo').files && $('rk-photo').files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      state.photo = img;
      $('rk-photo-name').textContent = file.name;
      $('rk-photo-clear').hidden = false;
      startPreview();
    };
    img.src = URL.createObjectURL(file);
  });
  $('rk-photo-clear').addEventListener('click', () => {
    state.photo = null;
    $('rk-photo').value = '';
    $('rk-photo-name').textContent = '';
    $('rk-photo-clear').hidden = true;
    startPreview();
  });
  $('rk-voice-rec').addEventListener('click', toggleVoiceRecord);
  $('rk-voice-play').addEventListener('click', playVoice);
  $('rk-voice-del').addEventListener('click', clearVoice);
  $('rk-music').addEventListener('change', () => { if ($('rk-music').checked) { const c = getCtx(); if (c) loadMusic(c); } });
  $('rk-make').addEventListener('click', generate);
  $('rk-download').addEventListener('click', deliver);
  $('rk-again').addEventListener('click', () => { hideResult(); canvas.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
  startPreview();
  warnIfNoAac().catch(() => {});
}

init();
