#!/usr/bin/env node
/* تجميع مانيفست الباقة اليومية من الملفات اللي على القرص.
 *
 * المشكلة اللي الملف ده موجود عشانها (١ يناير ٢٠٢٧): خطوة تجميع
 * `deliveries/<date>-daily` كانت يدوية بالكامل، فوقفت من غير ما حد ياخد باله —
 * ٢٩ و٣١ ديسمبر و١ يناير عدّوا من غير باقة، يعني بوابة التسليم ما اشتغلتش
 * عليهم خالص.
 *
 * اللي بيتحسب هنا (مش بيتكتب بالإيد):
 *   - files[] ببصمة sha256 لكل ملف ميديا، و kind من الامتداد
 *   - caption_files ببصمة كل كابشن
 *   - screen_text + screen_text_by_asset من drawn_*.json (النص اللي المولّد
 *     سجّله من نفس دالة الرسم)
 *   - counter.days من RK.daysLeft(publish_at) — نفس المصدر اللي الموقع بيستخدمه
 *   - assets من الملفات الموجودة فعلًا
 *
 * اللي بيفضل بشري (ومش بيتلمس هنا): arc · voice · task · hijri · quoted_text ·
 * platforms · audio · signoffs · platform_limits. دي بتتقرا من
 * `manifest.src.json` لو موجود، وإلا من `manifest.json` الموجود.
 *
 * الاستخدام:
 *   node tools/delivery/assemble.mjs --package deliveries/2027-01-02-daily
 *   node tools/delivery/assemble.mjs --package … --check   # يقارن ويعمل exit 1 لو فيه فرق
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const args = process.argv.slice(2);
const argOf = (name) => {
  const i = args.indexOf(name);
  return i > -1 ? args[i + 1] : null;
};
const PKG = argOf('--package');
const CHECK = args.includes('--check');

/* اختبار: باقة مصغّرة في مجلد مؤقت، بنشغّل نفس الـCLI عليها وبنقرا الناتج. */
if (args.includes('--self-test')) {
  const fsx = await import('node:fs');
  const os = await import('node:os');
  const cp = await import('node:child_process');
  const tmp = fsx.mkdtempSync(path.join(os.tmpdir(), 'assemble-'));
  let fail = 0;
  const ok = (cond, name, extra = '') => {
    if (cond) console.log(`✓ ${name}`);
    else { console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); fail = 1; }
  };
  const dir = path.join(tmp, '2027-01-02-daily');
  fsx.mkdirSync(dir, { recursive: true });
  fsx.writeFileSync(path.join(dir, 'manifest.src.json'), JSON.stringify({
    publish_at: '2027-01-02T20:45:00+02:00', arc: { phase: 'نزرع' }, platforms: ['facebook_page'],
    signoffs: { proofreader: { by: 'x' } },
  }));
  fsx.writeFileSync(path.join(dir, 'yt_cover_0102_1080x1920.png'), 'png');
  fsx.writeFileSync(path.join(dir, 'reel.mp4'), 'mp4');
  fsx.writeFileSync(path.join(dir, 'voice.wav'), 'wav');
  fsx.writeFileSync(path.join(dir, 'cap_2045_reel.txt'), 'كابشن');
  fsx.writeFileSync(path.join(dir, 'cap_2200_tiktok.txt'), 'كابشن تاني');
  fsx.writeFileSync(path.join(dir, 'drawn_text.json'), JSON.stringify({ 'yt_cover_0102_1080x1920.png': ['باقي ٣٦ يوم على رمضان'] }));
  fsx.writeFileSync(path.join(dir, 'drawn_reel.json'), JSON.stringify({ 'reel.mp4': ['باقي', '٣٦', 'يوم على رمضان'] }));

  const run = () => cp.execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--package', dir], { encoding: 'utf8' });
  let out = '';
  try { out = run(); } catch (e) { out = `${e.stdout || ''}${e.stderr || ''}`; }
  const man = JSON.parse(fsx.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  ok(/^✓/m.test(out), 'الـassembler بيكتب المانيفست', out.slice(0, 200));
  ok(man.package_id === 'daily-2027-01-02', 'package_id من التاريخ', man.package_id);
  ok(man.files.length === 3, 'files[] = الملفات الميديا بس (٣)', JSON.stringify(man.files.map((f) => f.path)));
  ok(man.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256)), 'كل ملف له بصمة sha256');
  ok(Object.keys(man.caption_files).length === 2, 'caption_files = الكابشنات (٢)');
  ok(man.caption_file === 'cap_2045_reel.txt', 'caption_file = كابشن الريل');
  ok(Number.isInteger(man.counter.days) && man.counter.days >= 0, 'counter.days رقم محسوب', String(man.counter.days));
  ok(man.counter.publish_at === '2027-01-02T20:45:00+02:00', 'counter.publish_at من المانيفست');
  ok(man.screen_text.length === 4 && man.screen_text.includes('٣٦') && man.screen_text.includes('باقي ٣٦ يوم على رمضان'), 'screen_text من drawn_*.json (الاتنين، بلا تكرار)', JSON.stringify(man.screen_text));
  ok(man.arc?.phase === 'نزرع' && man.signoffs?.proofreader?.by === 'x', 'الحقول التحريرية محفوظة زي ما هي');
  ok(man.assets.reel && man.assets.audio && man.assets.counter, 'assets من الملفات', JSON.stringify(man.assets));
  ok(man.assets.story === false && man.assets.card === false, 'assets بتقول false لملف مش موجود');

  // --check: بعد ما يتكتب، لازم يقول متزامن؛ ولو الملف اتغيّر لازم يمسك الفرق
  let chk = '';
  try { chk = cp.execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--package', dir, '--check'], { encoding: 'utf8' }); } catch (e) { chk = `${e.stdout || ''}`; }
  ok(/^✓/m.test(chk), '--check بيقول متزامن بعد التجميع', chk.slice(0, 200));
  fsx.writeFileSync(path.join(dir, 'cap_2045_reel.txt'), 'كابشن متغيّر');
  let bad = '';
  try { cp.execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--package', dir, '--check'], { encoding: 'utf8', stdio: 'pipe' }); bad = 'no-fail'; } catch (e) { bad = `${e.stdout || ''}`; }
  ok(bad !== 'no-fail' && /caption_files/.test(bad), '--check بيمسك كابشن اتغيّر', bad.slice(0, 200));

  fsx.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? 'فيه اختبار فشل' : 'كل الاختبارات عدّت');
  process.exit(fail);
}
if (!PKG) {
  console.error('استخدم: node tools/delivery/assemble.mjs --package deliveries/<date>-daily [--check]');
  process.exit(2);
}
const dir = path.isAbsolute(PKG) ? PKG : path.join(ROOT, PKG);
if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
  console.error(`✗ مفيش مجلد باقة: ${PKG}`);
  process.exit(2);
}

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJson = (file, fallback = null) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
};

const KIND_BY_EXT = {
  '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image',
  '.mp4': 'video', '.mov': 'video',
  '.wav': 'audio', '.mp3': 'audio', '.m4a': 'audio',
};

/* ١) المصدر: manifest.src.json (تحريري) وإلا manifest.json الموجود */
const srcPath = path.join(dir, 'manifest.src.json');
const manPath = path.join(dir, 'manifest.json');
const base = readJson(srcPath) || readJson(manPath);
if (!base) {
  console.error(`✗ مفيش ${path.basename(srcPath)} ولا ${path.basename(manPath)} — مفيش publish_at ولا الحقول التحريرية`);
  process.exit(2);
}
const publishAt = base.publish_at || base.counter?.publish_at;
if (!publishAt || Number.isNaN(Date.parse(publishAt))) {
  console.error('✗ publish_at مطلوب في المانيفست المصدر (ISO بتوقيت القاهرة)');
  process.exit(2);
}

const dirName = path.basename(dir);
const date = /^\d{4}-\d{2}-\d{2}/.test(dirName) ? dirName.slice(0, 10) : publishAt.slice(0, 10);

/* ٢) عدّاد الأيام من countdown-core.js نفسه */
function loadDaysLeft() {
  const ctx = { window: {}, Intl, Date, Math };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'countdown-core.js'), 'utf8'), ctx);
  const RK = ctx.window.RK;
  if (!RK || typeof RK.daysLeft !== 'function') throw new Error('countdown-core.js مش بيطلّع RK.daysLeft');
  return (ts) => RK.daysLeft(ts);
}
let daysLeft;
try { daysLeft = loadDaysLeft(); } catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(2);
}
const days = daysLeft(Date.parse(publishAt));

/* ٣) الملفات: ميديا ببصمة، وكابشنات ببصمة */
const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort();
const SKIP = new Set(['manifest.json', 'manifest.src.json', 'gate_result.json', 'qc_result.json']);
const files = [];
const captionFiles = {};
for (const name of entries) {
  if (SKIP.has(name)) continue;
  const full = path.join(dir, name);
  const ext = path.extname(name).toLowerCase();
  if (/^cap_.*\.txt$/.test(name) || /^m25_.*\.txt$/.test(name)) {
    captionFiles[name] = sha256(full);
    continue;
  }
  if (name.endsWith('.txt')) continue; // ملاحظات/خرايط مش أصول
  const kind = KIND_BY_EXT[ext];
  if (!kind) continue;
  files.push({ path: name, kind, sha256: sha256(full) });
}

/* ٤) النص المرسوم من drawn_*.json */
const drawnByAsset = {};
for (const name of entries) {
  if (!/^drawn_.*\.json$/.test(name)) continue;
  const part = readJson(path.join(dir, name), null);
  if (!part || typeof part !== 'object') continue;
  for (const [asset, lines] of Object.entries(part)) {
    if (!Array.isArray(lines)) continue;
    drawnByAsset[asset] = drawnByAsset[asset] ? [...drawnByAsset[asset], ...lines] : [...lines];
  }
}
const screenText = [];
for (const lines of Object.values(drawnByAsset)) {
  for (const line of lines) {
    const t = String(line).trim();
    if (t && !screenText.includes(t)) screenText.push(t);
  }
}

/* ٥) assets من الملفات اللي موجودة */
const has = (re) => entries.some((n) => re.test(n));
const assets = {
  reel: has(/\.(mp4|mov)$/i),
  story: has(/^story\.(png|jpg|jpeg|webp)$/i),
  card: has(/^page_card\.(png|jpg|jpeg|webp)$/i),
  counter: Number.isInteger(days),
  audio: has(/\.(wav|mp3|m4a)$/i),
};

/* ٦) المانيفست النهائي: التحريري زي ما هو + المحسوب */
const reelCaption = captionFiles['cap_2045_reel.txt'] ? 'cap_2045_reel.txt'
  : Object.keys(captionFiles).find((n) => /reel/.test(n)) || base.caption_file || null;

const out = {
  ...base,
  package_id: base.package_id && !CHECK ? base.package_id : `daily-${date}`,
  publish_at: publishAt,
  assets,
  files,
  caption_files: captionFiles,
  ...(reelCaption ? { caption_file: reelCaption } : {}),
  screen_text: screenText,
  screen_text_by_asset: drawnByAsset,
  screen_text_source: 'drawn_*.json — كل سطر اتسجل من نفس دالة الرسم اللي رسمته',
  /* الاعتماد (قرار Main ١ يناير ٢٠٢٧ ٦:٢٥م): البناء بيكتب false دايمًا.
     مفيش طريق تبقى true غير tools/delivery/approve.mjs بأثر كلمة حمادة.
     أي إعادة بناء = محتوى جديد = اعتماد جديد. */
  approved: false,
  counter: {
    ...(base.counter || {}),
    publish_at: publishAt,
    days,
    rule: 'countdown-core.js: يوم القاهرة + لو عدّى مغربها يزوّد يوم، ثم يطرح من ٧ فبراير ٢٠٢٧',
  },
};

/* حقول الاعتماد مش من البناء — بتتمسح عشان إعادة البناء ما تورّثش اعتماد قديم */
for (const k of ['approved_by', 'approved_at', 'approval_message_id', 'approval_quote']) delete out[k];

if (CHECK) {
  const current = readJson(manPath, null);
  if (!current) { console.error(`✗ مفيش ${manPath} أقارن بيه`); process.exit(1); }
  const drift = [];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const key of ['package_id', 'publish_at', 'assets', 'files', 'caption_files', 'caption_file', 'screen_text', 'screen_text_by_asset', 'platforms', 'delivery_items', 'credits']) {
    if (!same(current[key], out[key])) drift.push(key);
  }
  if (current.counter?.days !== days) drift.push(`counter.days (${current.counter?.days} ≠ ${days})`);
  if (drift.length) {
    for (const d of drift) console.log(`- فرق في ${d}`);
    console.log('✗ المانيفست مش متزامن مع الملفات — شغّل من غير --check');
    process.exit(1);
  }
  console.log(`✓ المانيفست متزامن مع الملفات (${date} · ${days} يوم · ${files.length} ملف · ${Object.keys(captionFiles).length} كابشن)`);
  process.exit(0);
}

fs.writeFileSync(manPath, `${JSON.stringify(out, null, 2)}\n`);
console.log(`✓ ${path.relative(ROOT, manPath)} — ${date} · عدّاد ${days} · ${files.length} ملف · ${Object.keys(captionFiles).length} كابشن · ${Object.keys(drawnByAsset).length} أصل بنص مسجّل`);
if (!Object.keys(captionFiles).length) console.log('⚠ مفيش كابشنات cap_*.txt في الباقة');
if (!Object.keys(drawnByAsset).length) console.log('⚠ مفيش drawn_*.json — screen_text فاضي');
