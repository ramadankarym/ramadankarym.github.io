#!/usr/bin/env node
/* حارس ثبات كارت النهاية في مسار الجدولة — مش في البوابة بس.
 *
 * القاعدة (Main، ١ يناير ٢٠٢٧): «أي ريل ثباته < ١٫٩ ث ما يتجدولش».
 * البوابة عندها الفحص ده (`endhold` في tools/gate.py) — بس الجدولة بتقرا
 * الفيديو من `schedule-videos/` وبتنشره من غير ما تسأل البوابة. فريل بثبات
 * ٠٫٨٦ ث (٣١ ديسمبر) عدّى ونزل، وريل ١ يناير اتصلّح بالإيد بعد ما اتجدول.
 *
 * الحارس هنا بيمنع الجدولة نفسها، وبيدور على الحقيقة من مكانين:
 *   ١) بصمة الفيديو لازم تكون معلنة في مانيفست باقة على main — يعني الفيديو
 *      اللي بيتجدول هو نفسه اللي عدّى المراجعة والبوابة، مش نسخة تانية.
 *   ٢) الثبات = مدة الريل − نهاية آخر كلمة منطوقة (`voice.lines` في نفس
 *      المانيفست). نفس حساب البوابة بالظبط: HOLD_MIN = ١٫٩، HOLD_TOL = ٠٫٠٥.
 *
 * لو مفيش مانيفست بيعلن البصمة، أو المانيفست مالوش voice.lines → الحارس
 * بيرفض، مش بيعدّي على العمياني.
 *
 * الاستخدام:
 *   node tools/delivery/reel-hold.mjs --video schedule-videos/reel_0102.mp4
 *   node tools/delivery/reel-hold.mjs --video … --json
 *   node tools/delivery/reel-hold.mjs --self-test
 *
 * أكواد الخروج: 0 الثبات كفاية · 1 الثبات قليل أو مفيش دليل · 2 استخدام غلط
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOLD_MIN = 1.9;
export const HOLD_TOL = 0.05;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function seconds(file) {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
  ], { encoding: 'utf8' }).trim();
  const d = Number.parseFloat(out);
  if (!Number.isFinite(d) || d <= 0) throw new Error(`ffprobe رجّع مدة غير مفهومة: "${out}"`);
  return d;
}

/* كل مانيفستات الباقات على main، الأحدث الأول. */
function packageManifests(root) {
  const dir = path.join(root, 'deliveries');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d))
    .sort()
    .reverse()
    .map((d) => path.join(dir, d, 'manifest.json'))
    .filter((p) => fs.existsSync(p))
    .map((p) => {
      try {
        return { path: p, manifest: JSON.parse(fs.readFileSync(p, 'utf8')) };
      } catch (e) {
        return null;
      }
    })
    .filter(Boolean);
}

/* الباقة اللي بتعلن الفيديو ده ببصمته. */
function findDeclaring(manifests, hash) {
  for (const item of manifests) {
    const files = item.manifest.files || [];
    const hit = files.find((f) => String(f.sha256 || '').toLowerCase() === hash);
    if (hit) return { ...item, entry: hit };
  }
  return null;
}

export function checkHold({ video, root = ROOT, duration = null }) {
  if (!video) return { ok: false, why: 'مفيش مسار فيديو' };
  const abs = path.isAbsolute(video) ? video : path.resolve(root, video);
  if (!fs.existsSync(abs)) return { ok: false, why: `${video} مش موجود على القرص` };

  const hash = sha256(abs);
  const found = findDeclaring(packageManifests(root), hash);
  if (!found) {
    return {
      ok: false,
      hash,
      why: `${video}: مفيش مانيفست باقة على main بيعلن البصمة ${hash.slice(0, 12)} — `
        + 'الفيديو اللي بيتجدول لازم يكون هو نفسه اللي عدّى المراجعة والبوابة',
    };
  }

  const lines = ((found.manifest.voice || {}).lines) || [];
  const ends = lines
    .filter((ln) => Array.isArray(ln) && ln.length >= 2)
    .map((ln) => Number.parseFloat(ln[1]))
    .filter((n) => Number.isFinite(n));
  if (!ends.length) {
    return {
      ok: false,
      hash,
      manifest: found.path,
      why: `${found.path}: مالوش voice.lines — مش قادر أقيس ثبات كارت النهاية`,
    };
  }

  let dur = duration;
  if (dur == null) {
    try {
      dur = seconds(abs);
    } catch (e) {
      return { ok: false, hash, manifest: found.path, why: `${video}: مش قادر أقيس المدة (${e.message})` };
    }
  }

  const lastEnd = Math.max(...ends);
  const hold = Math.round((dur - lastEnd) * 1000) / 1000;
  const ok = hold + HOLD_TOL >= HOLD_MIN;
  return {
    ok,
    hash,
    manifest: found.path,
    duration: Math.round(dur * 1000) / 1000,
    lastWordEnd: lastEnd,
    hold,
    why: ok
      ? `${video}: المدة ${dur.toFixed(2)} ث · آخر كلمة ${lastEnd.toFixed(2)} ث · الثبات ${hold.toFixed(2)} ث ✓`
      : `${video}: الثبات ${hold.toFixed(2)} ث أقل من ${HOLD_MIN} ث (المدة ${dur.toFixed(2)} · آخر كلمة ${lastEnd.toFixed(2)}) — الريل ده ما يتجدولش`,
  };
}

/* ---------------- الاختبار الذاتي: ريبو مؤقت وفيديو حقيقي ---------------- */
function selfTest() {
  const os = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'hold-'));
  const pkg = path.join(os, 'deliveries', '2027-01-02-daily');
  fs.mkdirSync(pkg, { recursive: true });
  const video = path.join(os, 'schedule-videos', 'reel.mp4');
  fs.mkdirSync(path.dirname(video), { recursive: true });

  let fail = 0;
  const check = (name, got, want) => {
    const ok = got === want;
    console.log(`${ok ? '✓' : '✗'} ${name} — ${got}${ok ? '' : ` (المتوقع ${want})`}`);
    if (!ok) fail += 1;
  };

  // فيديو حقيقي ١٠ ثواني — الثبات بيتقاس على مدة حقيقية مش رقم مكتوب.
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=10:d=10',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video]);
  } catch (e) {
    console.log(`• اتخطى: ffmpeg مش متاح (${e.message})`);
    return 0;
  }
  const hash = sha256(video);
  const writeManifest = (lines) => {
    fs.writeFileSync(path.join(pkg, 'manifest.json'), JSON.stringify({
      package_id: 'daily-2027-01-02',
      files: [{ path: 'reel.mp4', kind: 'video', sha256: hash }],
      voice: lines === null ? {} : { lines },
    }), 'utf8');
  };

  writeManifest([[0.2, 4.1], [4.4, 7.9]]);
  check('ثبات ٢٫١ ث → مسموح', checkHold({ video, root: os }).ok, true);

  writeManifest([[0.2, 4.1], [4.4, 9.14]]);
  check('ثبات ٠٫٨٦ ث → مرفوض', checkHold({ video, root: os }).ok, false);

  // الحد الفعلي = ١٫٩ − التسامح ٠٫٠٥ = ١٫٨٥ (نفس حساب gate.py بالحرف)
  writeManifest([[0.2, 4.1], [4.4, 8.16]]);
  check('ثبات ١٫٨٤ ث → مرفوض (تحت الحد)', checkHold({ video, root: os }).ok, false);

  writeManifest([[0.2, 4.1], [4.4, 8.15]]);
  check('ثبات ١٫٨٥ ث → مسموح (على الحد بالتسامح، زي البوابة)', checkHold({ video, root: os }).ok, true);

  writeManifest([[0.2, 4.1], [4.4, 8.05]]);
  check('ثبات ١٫٩٥ ث → مسموح', checkHold({ video, root: os }).ok, true);

  writeManifest(null);
  check('مانيفست بلا voice.lines → مرفوض', checkHold({ video, root: os }).ok, false);

  // فيديو تاني بنفس الاسم بس محتوى مختلف: البصمة مش معلنة → مرفوض
  fs.writeFileSync(video, Buffer.concat([fs.readFileSync(video), Buffer.from('x')]));
  check('فيديو اتغيّر بعد المانيفست → مرفوض', checkHold({ video, root: os }).ok, false);

  // مفيش deliveries خالص
  fs.rmSync(path.join(os, 'deliveries'), { recursive: true, force: true });
  check('مفيش أي مانيفست → مرفوض', checkHold({ video, root: os }).ok, false);

  fs.rmSync(os, { recursive: true, force: true });
  if (fail) {
    console.log(`\nself-test: ${fail} فشل`);
    return 1;
  }
  console.log('\nself-test: كل الحالات عدّت');
  return 0;
}

// الملف ده بيتستورد كمان (scripts/schedule-posts.mjs بياخد checkHold منه).
// قبل كده الكود اللي تحت كان بيشتغل عند الاستيراد، فكان بيطبع سطر الاستخدام
// ويخرج بكود ٢ — والجدولة كلها كانت بتقع (١ يناير ٢٠٢٧). دلوقتي بيشتغل بس
// لما الملف يكون هو اللي اتنفّذ من سطر الأوامر.
const isEntry = (() => {
  try {
    return !!process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
  } catch {
    return false;
  }
})();

const args = isEntry ? process.argv.slice(2) : [];
if (isEntry && args.includes('--self-test')) {
  process.exit(selfTest());
}
const argOf = (n) => {
  const i = args.indexOf(n);
  return i > -1 ? args[i + 1] : null;
};
if (isEntry) {
  const video = argOf('--video');
  if (!video) {
    console.error('الاستخدام: node tools/delivery/reel-hold.mjs --video <path> [--json]');
    process.exit(2);
  }
  const result = checkHold({ video, root: argOf('--root') || ROOT });
  if (args.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(result.why);
  }
  process.exit(result.ok ? 0 : 1);
}
