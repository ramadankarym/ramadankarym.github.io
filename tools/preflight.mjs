#!/usr/bin/env node
/* فحص شامل قبل أي «خلصت» أو PR.
   بيجمع كل الحراس اللي عندنا في أمر واحد، وبيضيف الفحوص اللي كانت بتفوت:
   - كل صفحة HTML في الموقع معدودة ومعروفة (مفيش صفحة بتنسى)
   - كل ملف ستايل/سكريبت مشترك بيوصل لكل صفحة في عيلته بنفس النسخة
   - كل لينك داخلي بيوصل لملف موجود
   - كل صفحة قابلة للفهرسة موجودة في sitemap.xml، وكل لينك في الـ sitemap بيوصل لصفحة

   الاستخدام:
     node tools/preflight.mjs            فحص كامل، كود الخروج 1 لو فيه فشل
     node tools/preflight.mjs --pages    كشف الصفحات بس (العدد والعيلات)
     node tools/preflight.mjs --json     نفس الفحص بمخرجات JSON
*/
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validatePublished } from './sitemap/check-published.mjs';
import { checkReelCovers } from './lib/reel-cover.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'vendor']);
const JSON_OUT = process.argv.includes('--json');
const PAGES_ONLY = process.argv.includes('--pages');

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (e.name.endsWith('.html')) out.push(path.join(dir, e.name));
  }
  return out;
};
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const read = (p) => fs.readFileSync(p, 'utf8');

/* ---------- الصفحات وعيلاتها ---------- */
function familyOf(relPath) {
  const seg = relPath.split('/');
  if (seg.length === 1) return '(root)';
  if (seg[0] === 'en' && seg.length > 2) return `en/${seg[1]}`;
  if (seg[0] === 'imsakiyya' || seg[0] === 'days') return seg[0];
  return seg[0];
}

/* صفحات التمبلت في tools/ مش بتتنشر، فمش داخلة في الفحص */
const pages = walk(ROOT).filter((abs) => !rel(abs).startsWith('tools/')).map((abs) => {
  const r = rel(abs);
  const raw = read(abs);
  return { abs, rel: r, family: familyOf(r), html: raw.replace(/<!--[\s\S]*?-->/g, ''), raw };
});

/* كل ملف ستايل/سكريبت محلي في صفحة: {name, ver} */
function assetsOf(html) {
  const out = [];
  for (const m of html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"[^>]*>/gi)) {
    const url = m[1];
    if (!/\.(css|js)(\?|$)/i.test(url)) continue;
    if (/^[a-z]+:/i.test(url) || url.startsWith('//')) continue;
    const clean = url.split('#')[0];
    const [p, q] = clean.split('?');
    const ver = (q || '').match(/(?:^|&)v=([^&]+)/)?.[1] ?? '';
    out.push({ name: path.posix.basename(p), path: p, ver });
  }
  return out;
}

const results = [];
const add = (id, title, ok, details = []) => results.push({ id, title, ok, details });

/* ---------- ١) الحراس الموجودين ---------- */
function runGuard(id, title, cmd, args) {
  try {
    execFileSync(cmd, args, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' });
    add(id, title, true);
  } catch (e) {
    const out = `${e.stdout || ''}${e.stderr || ''}`.trim().split('\n').filter(Boolean);
    add(id, title, false, out.slice(0, 12));
  }
}

// حارس «لازم يفشل»: بيتأكد إن الفحص بيمسك العيب فعلًا، مش إنه بيرجع 0 بس.
function runGuardExpectFail(id, title, cmd, args) {
  try {
    execFileSync(cmd, args, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' });
    add(id, title, false, ['الفحص طلع أخضر على حالة مكسورة — يعني مش بيمسك العيب']);
  } catch (e) {
    const out = `${e.stdout || ''}${e.stderr || ''}`.trim();
    if (e.status === 1) add(id, title, true);
    else add(id, title, false, out.split('\n').filter(Boolean).slice(0, 12));
  }
}

if (!PAGES_ONLY) {
  runGuard('share-wa', 'سطر زر واتساب في كل صفحة', process.execPath, ['tools/share/apply.mjs', '--check']);
  runGuard('countdown', 'رقم العدّاد المخبوز = المحسوب من countdown-core.js', process.execPath, ['tools/static/check-countdown.mjs']);
  runGuard('countdown-selftest', 'فحص العدّاد بيقرا كل شكل عدّاد وبيقع على الرقم القديم (fixture)', process.execPath, ['tools/static/check-countdown.mjs', '--self-test']);
  // ١ يناير ٢٠٢٧: الغلاف طلع ٣٣ والريل ٣٦ والموقع ٣٧. الفحص ده بيقارن رقم
  // العدّاد على كل أصل في الباقة بالمانيفست وباللي countdown-core.js بيحسبه
  // للحظة النشر — فالاختلاف بين الأصول ما يعديش تاني.
  runGuard('countdown-assets', 'رقم العدّاد على الغلاف = اللي على الريل = اللي العدّاد بيحسبه', process.execPath, ['tools/lib/countdown-assets.mjs']);
  runGuard('countdown-assets-selftest', 'فحص رقم الغلاف/الريل بيمسك اختلاف الرقم (fixture)', process.execPath, ['tools/lib/countdown-assets-selftest.mjs']);
  // ٢ يناير ٢٠٢٧: المولّدات كانت متأخرة عن المخرَج الملتزم — إعادة التوليد كانت
  // بتمسح gtag.js و cannon-fx.js ولينك المدونة من صفحات اللغات. الحارس ده بيشغّل
  // المولّدات على نسخة نضيفة ويقارن، فأي فرق بيمنع الدمج بدل ما يمسح حاجة شغالة.
  runGuard('generator-sync', 'المولّدات بتعيد إنتاج المخرَج الملتزم بالحرف', 'python3', ['tools/guards/generator-sync.py']);
  runGuard('generator-sync-selftest', 'حارس المولّدات بيمسك الفرق المزروع والملف الناقص (fixture)', 'python3', ['tools/guards/generator-sync.py', '--self-test']);
  runGuard('imsakiyya-guard', 'حارس الإمساكية', process.execPath, ['tools/imsakiyya/guard.mjs']);
  runGuard('render-coverage', 'كل صفحة فيها رقم عدّاد بيمشي عليها الرندر', process.execPath, ['tools/static/render-coverage.mjs']);
  runGuard('render-coverage-selftest', 'فحص تغطية الرندر بيمسك صفحة عدّاد برّه الرندر (fixture)', process.execPath, ['tools/static/render-coverage.mjs', '--self-test']);
  runGuard('review-signature-selftest', 'قراءة توقيع المراجع من الكومنت بتمسك التوقيع الغلط والقديم (fixture)', process.execPath, ['tools/review-signature.mjs', '--self-test']);
  // أداة رفع يوتيوب: الاختبار السالب بيغطي منع الرفع العلني بالغلط، ورفض قناة
  // مش متوقعة، وتصنيف أخطاء التوكن (invalid_grant/invalid_client) — من غير شبكة.
  runGuard('youtube-upload-selftest', 'أداة رفع يوتيوب: الافتراضي unlisted والقناة بتتحقق',
    process.execPath, ['tools/youtube/upload.mjs', '--self-test']);
  // نشر الشورت على يوتيوب: الحارس هو الاعتماد. الاختبار السالب بيغطي منع الرفع
  // قبل الاعتماد أو قبل PASS، ومنع التكرار، وإلزام sha256، وإن العنوان والوصف
  // من ملفات الشورت مش من كابشن فيسبوك.
  runGuard('youtube-publish-selftest', 'نشر الشورت: مفيش رفع قبل الاعتماد وPASS', process.execPath,
    ['tools/youtube/publish.mjs', '--self-test']);

  // قاعدة حمادة ١ يناير ٢٠٢٧: الدليل قبل الكلام. الفحص بيمسك كلمة «شغال/تمام/خلص»
  // في سطر من غير لينك أو رقم تشغيل أو sha أو مسار سكرين، وبيتأكد إن سطر
  // [evidence] في وصف الـPR فيه دليل حقيقي مش كلمة.
  // الـself-test لوحده مش كفاية: العيب اللي عدّى في #402 كان `require` جوه ESM،
  // والـself-test بيرجع قبل السطر اللي فيه require. فالحارس بيشغّل **استدعاء
  // حقيقي** على fixture، وحالة مكسورة لازم تفشل، وحالة سليمة لازم تعدّي.
  runGuard('claim-check-selftest', 'فحص الدليل قبل الكلام (اختبار الوحدات)', process.execPath,
    ['tools/reports/claim-check.mjs', '--self-test']);
  runGuard('claim-check-real-ok', 'claim-check: ملف فيه دليل بيعدّي (استدعاء حقيقي)', process.execPath,
    ['tools/reports/claim-check.mjs', 'tools/reports/fixtures/claim-ok.md']);
  runGuardExpectFail('claim-check-real-bad', 'claim-check: ادعاء من غير دليل بيتمسك (استدعاء حقيقي)',
    process.execPath, ['tools/reports/claim-check.mjs', 'tools/reports/fixtures/claim-bad.md']);
  runGuardExpectFail('claim-check-evidence-section', 'claim-check: [evidence] تحت مش بيغطي ادعاءً فوقه',
    process.execPath, ['tools/reports/claim-check.mjs', 'tools/reports/fixtures/claim-bad-but-evidence-section.md']);
  runGuardExpectFail('claim-check-dead-evidence', 'claim-check: دليل مساره مش موجود = FAIL مش دليل',
    process.execPath, ['tools/reports/claim-check.mjs', 'tools/reports/fixtures/claim-dead-path.md']);
  runGuard('claim-check-pr-quoted', 'claim-check: وصف PR بيقتبس القاعدة في بلوك كود بيعدّي', process.execPath,
    ['tools/reports/claim-check.mjs', '--pr-body', 'tools/reports/fixtures/pr-body-quoted-rule.md']);
  runGuardExpectFail('claim-check-pr-word', 'claim-check: [evidence] مكتوب في نص مش في تشيك ليست بيتمسك',
    process.execPath, ['tools/reports/claim-check.mjs', '--pr-body', 'tools/reports/fixtures/pr-body-evidence-word-only.md']);
  runGuard('claim-check-pr-ok', 'claim-check: وصف PR فيه [evidence] بدليل بيعدّي', process.execPath,
    ['tools/reports/claim-check.mjs', '--pr-body', 'tools/reports/fixtures/pr-body-ok.md']);
  runGuardExpectFail('claim-check-pr-bad', 'claim-check: [evidence] من غير دليل بيتمسك', process.execPath,
    ['tools/reports/claim-check.mjs', '--pr-body', 'tools/reports/fixtures/pr-body-no-evidence.md']);
  // عريضة الاعتمادات اليومية (طلب حمادة ٢ يناير ٢٠٢٧ ٤:١٦ م): كل اعتماد مكتوب في يومه.
  runGuard('approvals-ledger', 'العريضة اليومية: كل اعتماد معتمد ومكتوب في يومه', process.execPath, ['tools/approvals/ledger.mjs']);
  runGuard('approvals-ledger-selftest', 'حارس العريضة بيمسك الاعتماد من غير بند (fixture)', process.execPath, ['tools/approvals/ledger.mjs', '--self-test']);
  runGuard('errorlog-summary', 'ملخص ERROR-LOG مطابق لبنوده (مش رقم مكتوب بإيد)', process.execPath, ['tools/errorlog/summary.mjs', '--check']);
  runGuard('errorlog-summary-selftest', 'مولّد ملخص ERROR-LOG بيمسك العدّ الغلط (fixture)', process.execPath, ['tools/errorlog/summary.mjs', '--self-test']);
  // قاعدة حمادة ٢ يناير ٢٠٢٧: كل خطأ بيتصلح بيتحول لاختبار دائم.
  runGuard('errorlog-test-guard', 'كل بند ERROR-LOG وراه اختبار (والجديد لازم اختبار موجود)', process.execPath, ['tools/errorlog/test-guard.mjs']);
  runGuard('errorlog-test-guard-selftest', 'حارس اختبار الأخطاء بيمسك البند من غير اختبار (fixture)', process.execPath, ['tools/errorlog/test-guard.mjs', '--self-test']);
  runGuard('tests-inventory', 'مفيش اختبار اتشال أو اتغيّر اسمه', process.execPath, ['tools/guards/test-inventory.mjs']);
  runGuard('tests-inventory-selftest', 'حارس مخزون الاختبارات بيمسك الحذف (fixture)', process.execPath, ['tools/guards/test-inventory.mjs', '--self-test']);
  runGuard('slot-date-selftest', 'حساب «ليلة السلوت» بيمسك الرن اللي بعد نص الليل (fixture)', process.execPath, ['tools/lib/slot-date.mjs', '--self-test']);
  runGuard('clock-date-guard', 'مفيش سكربت بيحسب تاريخ سلوت من ساعة الرن', process.execPath, ['tools/workflows/clock-date-guard.mjs', '--check']);
  runGuard('clock-date-guard-selftest', 'حارس التاريخ بيمسك السكربت الغلط وبيسمح بالمعلّم (fixture)', process.execPath, ['tools/workflows/clock-date-guard.mjs', '--self-test']);
  runGuard('sitemap-html', 'خريطة HTML فيها كل لينك في sitemap.xml', process.execPath, ['tools/sitemap/html.mjs', '--check']);
  runGuard('sitemap-single-selftest', 'فحص «خريطة واحدة» بيمسك رجوع الـindex والتكرار والـlastmod (fixture)', process.execPath, ['tools/sitemap/check-single.mjs', '--self-test']);
  runGuard('ru-pages', 'فحص صفحات روسيا', process.execPath, ['tools/ru/check.mjs']);
  runGuard('cron-timezone', 'كل وركفلو بوقت بيقول توقيته صريح (timezone أو تعليق UTC)', process.execPath, ['tools/workflows/cron-timezone.mjs']);
  runGuard('cron-timezone-selftest', 'فحص توقيت الكرون بيمسك وركفلو بلا توقيت معلن (fixture)', process.execPath, ['tools/workflows/cron-timezone.mjs', '--self-test']);
  runGuard('wordmark-font', 'كلمة البراند «رمضان كريم» على خط واحد (Lalezar)', process.execPath, ['tools/brand/wordmark-font.mjs']);
  runGuard('wordmark-font-selftest', 'فحص خط البراند بيمسك خط تاني وصفحة من غير قاعدة (fixture)', process.execPath, ['tools/brand/wordmark-font.mjs', '--self-test']);
  runGuard('caption-approved', 'الكابشن المجدول لازم يطابق النص المعتمد بالبصمة (fixture)', process.execPath, ['tools/caption/approved.mjs', '--self-test']);
  runGuard('link-block-selftest', 'بلوك اللينكات: المدونة في وسط اللستة ومش في الآخر (fixture)', 'python3', ['tools/caption/link_block.py', '--self-test']);
  runGuard('output-files', 'كل ملف معلن في الطابور موجود وحجمه > ٠ وامتداده صح', process.execPath, ['tools/delivery/output-files.mjs']);
  runGuard('output-files-selftest', 'فحص الملفات الناتجة بيمسك المفقود والفاضي والامتداد الغلط (fixture)', process.execPath, ['tools/delivery/output-files.mjs', '--self-test']);
  // ١ يناير ٢٠٢٧: خطوة تجميع الباقة كانت يدوية فوقفت ٣ أيام. دول اللي بيمنعوا
  // يوم يعدي من غير بوابة: مجمّع المانيفست، وحارس «مفيش باقة = مفيش نشر».
  runGuard('package-assemble-selftest', 'مجمّع الباقة بيكتب مانيفست مقروء و--check بيمسك الفرق (fixture)', process.execPath, ['tools/delivery/assemble.mjs', '--self-test']);
  runGuard('require-package-selftest', 'حارس الباقة بيمسك اليوم اللي ملوش باقة وبيسمح بقبل تاريخ الإلزام (fixture)', process.execPath, ['tools/delivery/require-package.mjs', '--self-test']);
  runGuard('slot-number-selftest', 'رقم السلوت بيفرّق بين وقت البناء ووقت النشر وبيسمك الرقم الغلط (fixture)', process.execPath, ['tools/delivery/slot-number.mjs', '--self-test']);
  // ١ يناير ٢٠٢٧: الدفع على main بقى مسارين — كود PR، وباقة دفع مباشر بمسارات محدودة.
  // الفحص ده هو المرجع الوحيد للمسارات، والاختبار بيثبت إنه بيلقط الدفع المباشر
  // بكود وبيعدّي دمج PR (ريبو git مؤقت، مش قايمة مسارات مكتوبة).
  runGuard('push-scope-selftest', 'نطاق الرفع على main بيمسك الكود في الدفع المباشر وبيعدّي دمج PR (fixture)', 'bash', ['tools/delivery/push-scope.sh', '--self-test']);
  // ١ يناير ٢٠٢٧: ريل بثبات ٠٫٨٦ ث اتجدول ونزل، لأن البوابة بتفحص والجدولة ما بتسألهاش.
  // الحارس ده بيمنع الجدولة نفسها، وبيرفض أي فيديو مش معلن ببصمته في مانيفست باقة.
  runGuard('reel-hold-selftest', 'حارس ثبات كارت النهاية بيمنع الريل القصير والريل المش معلن (fixture)', process.execPath, ['tools/delivery/reel-hold.mjs', '--self-test']);
  runGuard('verify-live-selftest', 'فحص ما بعد النشر بيمسك ٤٠٤ وnoindex وفشل الشبكة (fixture)', process.execPath, ['tools/deploy/verify-live.mjs', '--self-test']);
  runGuard('ayah-meta', 'بيانات كارت الآية (مكان النزول) مطابقة لمولّدها', process.execPath, ['tools/quran/build-ayah-meta.mjs', '--check']);
  runGuard('ayah-place-complete', 'ملف مكان النزول فيه ١١٤ سورة بلا نقص ولا زيادة (fixture)', process.execPath, ['tools/quran/build-ayah-meta.mjs', '--self-test']);
  runGuard('card-meta-slot', 'سطر مكان النزول في مكانه الثابت على الكارت', process.execPath, ['tools/quran/card-meta-test.mjs']);
  runGuard('logo-presentation', 'اللوجو: مفيش قص دايرة ومفيش صورة من رابط مطلق', process.execPath, ['tools/logo/presentation.mjs', '--check']);
  runGuard('logo-presentation-selftest', 'حارس عرض اللوجو بيمسك القص والرابط المطلق (fixture)', process.execPath, ['tools/logo/presentation.mjs', '--self-test']);
  runGuard('logo-generator', 'مولّد اللوجو: كل مشتق معتمد مطابق لبصمته ومش أفتح من الماستر', 'python3', ['tools/logo/build.py', '--check']);
  runGuard('logo-generator-selftest', 'مولّد اللوجو بيمسك المشتق المختلف والأيقونة بلا إدراج (fixture)', 'python3', ['tools/logo/build.py', '--self-test']);
  // قاعدة حمادة ١ يناير ٢٠٢٧: اللوجو في الأركان + ضربة المدفع مع «رمضان كريم».
  runGuard('image-gate-selftest', 'بوابة الصور بتمسك اللوجو المقصوص والمدفع الغلط والصورة اللي مش في المكتبة (fixture)', 'python3', ['tools/images/gate.py', '--self-test']);
  runGuard('no-names-selftest', 'بوابة الأسماء بتمسك الاسم بره About وبتسمح بيه جوه About (fixture)', 'python3', ['tools/guards/no-names.py', '--self-test']);
  runGuard('no-names', 'مفيش اسم شخص في أي ملف بره استثناء About', 'python3', ['tools/guards/no-names.py']);
  // قاعدة ٧: التليفون والعنوان والسكن. الفحص تحذيري لحد ما الإيجاب الكاذب يتنضف،
  // وبعد كده يتحول FAIL بـ--strict (قرار Main ٢ يناير ٢٠٢٧).
  runGuard('pii-selftest', 'فحص التليفون والعنوان بيمسك الرقم والعنوان ويسيب رقم المشروع (fixture)', 'python3', ['tools/guards/pii.py', '--self-test']);
  runGuard('pii', 'تحذير: مفيش رقم تليفون أو عنوان أو سكن في أي ملف عام (قاعدة ٧)', 'python3', ['tools/guards/pii.py']);
  runGuard('rules-page-selftest', 'مولّد صفحة القواعد بيمسك قسم مش ممثل ومصدر مش موجود (fixture)', 'python3', ['tools/rules/build.py', '--self-test']);
  runGuard('rules-page-sync', 'صفحة /rules/ متزامنة مع AGENTS.md وكل قسم ممثل فيها', 'python3', ['tools/rules/build.py', '--check']);
  runGuard('blog-latest-selftest', 'فحص المدونة بيمسك الأحدث المش ظاهر والحالة الفاضية (fixture)', 'python3', ['tools/guards/blog-latest.py', '--self-test']);
  runGuard('package-gates-selftest', 'بوابات الباقة بتمسك الباقة اللي ناقصة سجل تسليم أو مقاسها غلط (fixture)', 'python3', ['tools/guards/package-gates.py', '--self-test']);
  runGuard('card-render-selftest', 'بوابة رندر الكارت بتمسك المقاس الغلط والحرف المقطوع وسجل المعاينة الناقص (fixture)', 'python3', ['tools/guards/card-render.py', '--self-test']);
  runGuard('text-diff-selftest', 'مقارنة النص الظاهر بالمصدر بتمسك الحرف والتشكيل والترقيم (fixture)', 'python3', ['tools/guards/text-diff.py', '--self-test']);
  runGuard('delivery-evidence-selftest', 'بوابة التسليم بتمسك السجل الناقص والبصمة الغلط والملف اللي اتغير (fixture)', 'python3', ['tools/guards/delivery-evidence.py', '--self-test']);
  runGuard('mapping-hashes-selftest', 'فحص بصمات MAPPING بيمسك البصمة الغلط والملف المفقود (fixture)', 'python3', ['tools/delivery/mapping-check.py', '--self-test']);
  runGuard('mapping-hashes', 'بصمات MAPPING.txt في كل باقة مطابقة للملفات فعلًا', 'python3', ['tools/delivery/mapping-check.py', '--check-all']);
  runGuard('cannon-signoff-selftest', 'ضربة المدفع بتظهر عند الفم وبتختفي بعد وقتها واللوجو في الأركان (fixture)', 'python3', ['tools/reel/cannon_signoff.py', '--self-test']);
  runGuard('image-license', 'ترخيص الصور: ImageObject مستقل بالحقول الأربعة لكل صورة أساسية', process.execPath, ['tools/seo/image-license.mjs', '--check']);
}

/* ---------- ٢) الستايل المشترك: نفس الملف بنفس النسخة في كل صفحة ---------- */
if (!PAGES_ONLY) {
  /* داخل العيلة الواحدة بس: لو الملف نفسه بيتحمّل بنسختين مختلفتين، صفحة منهم قديمة */
  const verDrift = [];
  const famPages = new Map();
  for (const p of pages) {
    if (!famPages.has(p.family)) famPages.set(p.family, []);
    famPages.get(p.family).push(p);
  }
  for (const [fam, list] of famPages) {
    const perName = new Map();
    for (const p of list) {
      const seen = new Map();
      for (const a of assetsOf(p.html)) {
        const prev = seen.get(a.name);
        if (!prev || (!prev.ver && a.ver)) seen.set(a.name, a); // النسخة المرقّمة هي الصح
      }
      for (const a of seen.values()) {
        if (!perName.has(a.name)) perName.set(a.name, []);
        perName.get(a.name).push({ rel: p.rel, ver: a.ver });
      }
    }
    for (const [name, uses] of perName) {
      const versions = [...new Set(uses.map((u) => u.ver))];
      if (versions.length < 2) continue;
      verDrift.push(`${fam}: ${versions.map((v) => {
        const where = uses.filter((u) => u.ver === v).map((u) => u.rel);
        return `${name}${v ? `?v=${v}` : ' (من غير نسخة)'} في ${where.length} (${where.slice(0, 3).join(', ')}${where.length > 3 ? ' …' : ''})`;
      }).join(' مقابل ')}`);
    }
  }
  add('asset-versions', 'نفس نسخة الملف المشترك في كل الصفحات', verDrift.length === 0, verDrift.slice(0, 20));

  /* ٣) الصفحات اللي فاتت عليها حاجة عيلتها كلها فيها */
  const drift = [];
  const families = new Map();
  for (const p of pages) {
    if (!families.has(p.family)) families.set(p.family, []);
    families.get(p.family).push(p);
  }
  for (const [fam, listAll] of families) {
    /* صفحة الهَب في العيلة بتختلف بشكلها عن صفحاتها، فهي مش مقياس */
    const hubRel = fam === '(root)' ? 'index.html' : `${fam}/index.html`;
    const list = listAll.filter((p) => p.rel !== hubRel);
    if (list.length < 3) continue;
    const count = new Map();
    for (const p of list) for (const a of new Set(assetsOf(p.html).map((x) => x.name))) count.set(a, (count.get(a) || 0) + 1);
    for (const [name, n] of count) {
      if (n / list.length < 0.8) continue;
      const missing = list.filter((p) => !assetsOf(p.html).some((a) => a.name === name)).map((p) => p.rel);
      if (missing.length) drift.push(`${fam}: ${missing.length} صفحة من غير ${name} (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''})`);
    }
  }
  add('family-drift', 'كل صفحة واخدة ملفات عيلتها', drift.length === 0, drift.slice(0, 20));
}

/* ---------- ٤) اللينكات الداخلية ---------- */
if (!PAGES_ONLY) {
  const broken = [];
  for (const p of pages) {
    const dir = path.dirname(p.abs);
    for (const m of p.html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      let url = m[1].split('#')[0].split('?')[0];
      if (!url || /^([a-z]+:|\/\/)/i.test(url)) continue;
      const target = url.startsWith('/') ? path.join(ROOT, url) : path.resolve(dir, url);
      let exists = fs.existsSync(target);
      if (!exists && !path.extname(target)) exists = fs.existsSync(path.join(target, 'index.html'));
      if (!exists) broken.push(`${p.rel} → ${m[1]}`);
    }
  }
  add('local-links', 'كل لينك داخلي بيوصل لملف موجود', broken.length === 0, broken.slice(0, 25));
}

/* ---------- ٥) الـ sitemap ---------- */
const sitemapPath = path.join(ROOT, 'sitemap.xml');
const locs = [...read(sitemapPath).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const fileForUrl = (u) => {
  let p = u.replace(/^https?:\/\/[^/]+/, '');
  p = decodeURIComponent(p.split('#')[0].split('?')[0]);
  if (p === '' || p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p)) p += '/index.html';
  return p.replace(/^\//, '');
};
const sitemapBroken = locs.filter((u) => !fs.existsSync(path.join(ROOT, fileForUrl(u))));

const NOINDEX_DIRS = ['parked/', 'tools/', 'embed/', 'schedule-images/', 'schedule-videos/'];
const indexable = pages.filter((p) => {
  if (NOINDEX_DIRS.some((d) => p.rel.startsWith(d))) return false;
  if (/en\/embed\//.test(p.rel) || /\/(ur|tr|id|fr)\/embed\//.test(p.rel)) return false;
  return !/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(p.html);
});
const locSet = new Set(locs.map(fileForUrl));
const missingFromSitemap = indexable.filter((p) => !locSet.has(p.rel)).map((p) => p.rel);

if (!PAGES_ONLY) {
  const details = [];
  if (sitemapBroken.length) details.push(`لينكات في الـ sitemap من غير صفحة: ${sitemapBroken.slice(0, 10).join(', ')}`);
  if (missingFromSitemap.length) details.push(`صفحات قابلة للفهرسة ومش في الـ sitemap: ${missingFromSitemap.length} (${missingFromSitemap.slice(0, 10).join(', ')}${missingFromSitemap.length > 10 ? ' …' : ''})`);
  add('sitemap', 'الـ sitemap والصفحات متطابقين', details.length === 0, details);
}

/* ---------- ٦) خريطة واحدة ---------- */
{
  const details = [];
  const out = spawnSync(process.execPath, ['tools/sitemap/check-single.mjs'], {cwd: ROOT, encoding: 'utf8'});
  if (out.status !== 0) {
    for (const l of String(out.stdout || '').split('\n')) {
      const m = l.match(/^\s*✗\s+(.*)$/);
      if (m && !/^خريطة واحدة/.test(m[1])) details.push(m[1]);
    }
    if (!details.length) details.push('tools/sitemap/check-single.mjs رجع فشل من غير تفاصيل');
  }
  add('sitemap-single', 'خريطة واحدة: sitemap.xml بس، سطر Sitemap واحد في robots.txt، وبلا lastmod', details.length === 0, details);
}

/* ---------- ٧) robots.txt لازم يوصل لملف حقيقي (بند ٦٧) ---------- */
if (!PAGES_ONLY) {
  const errs = validatePublished(ROOT);
  add('robots-sitemap', 'robots.txt بيشاور على خرايط موجودة وكل رابط في الخرايط ليه صفحة', errs.length === 0, errs.slice(0, 10));
}

/* ---------- ٨) كابشن كل ريل في الطابور ---------- */
{
  const details = [];
  const qPath = path.join(ROOT, 'schedule/posts.json');
  if (!fs.existsSync(qPath)) details.push('schedule/posts.json مش موجود');
  else {
    let q = null;
    try { q = JSON.parse(read(qPath)); } catch (e) { details.push('schedule/posts.json مش JSON سليم: ' + e.message); }
    if (q) {
      const posts = Array.isArray(q) ? q : (q.posts || []);
      const noCaption = posts
        .filter((e) => e && e.kind === 'reel')
        .filter((e) => !String(e.text || '').trim() && !String(e.description || '').trim())
        .map((e) => e.id || '(بدون id)');
      if (noCaption.length) details.push(`ريل من غير كابشن في text ولا description: ${noCaption.slice(0, 10).join(', ')}`);
    }
  }
  add('reel-caption', 'كل ريل في الطابور عنده كابشن (text أو description)', details.length === 0, details);
}

/* ---------- كل ريل/ريل انستجرام لسه ما اتنشرش لازم يكون له غلاف موجود ---------- */
// `when` في posts.json بتوقيت القاهرة — فالمقارنة بتوقيت القاهرة كمان (مش UTC+3 ثابتة)
const NOW_MIN = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date()).replace(' ', 'T'); // clock-date-ok: الساعة الحالية لمقارنة مواعيد posts.json، مش تاريخ سلوت
{
  let posts = [];
  try { const q = JSON.parse(read('schedule/posts.json')); posts = Array.isArray(q) ? q : (q.posts || []); } catch (e) { /* الفحص اللي فوق بيبلّغ عنه */ }
  // المنطق في tools/lib/reel-cover.mjs عشان الاختبارات تشغّله قبل ما يوصل main.
  const details = checkReelCovers(posts, { root: ROOT, nowMin: NOW_MIN });
  add('reel-cover', 'كل ريل لسه ما اتنشرش عنده غلاف معتمد موجود', details.length === 0, details);
}

/* ---------- نسخ اللوجو في كيت البراند مطابقة للموقع ---------- */
{
  const details = [];
  let ok = true;
  try {
    const out = execFileSync('python3', ['brand/check.py', '--logos'], { encoding: 'utf8', cwd: ROOT });
    const logoLines = out.split('\n').filter((l) => l.includes('لوجو:'));
    if (logoLines.length) { ok = false; for (const l of logoLines.slice(0, 6)) details.push(l.trim()); }
  } catch (e) {
    const out = `${e.stdout || ''}${e.stderr || ''}`;
    const logoLines = out.split('\n').filter((l) => l.includes('لوجو:'));
    if (logoLines.length) { ok = false; for (const l of logoLines.slice(0, 6)) details.push(l.trim()); }
    else if (!out.trim()) { ok = false; details.push('brand/check.py ما اشتغلش'); }
    // فشل بسبب الألوان/الخطوط القديمة مش شغلنا هنا — البوابة ليها baseline بتاعها
  }
  add('brand-logos', 'نسخ اللوجو في brand/assets/logo مطابقة للموقع', ok, details);
}

/* ---------- المخرجات ---------- */
const familyCount = new Map();
for (const p of pages) familyCount.set(p.family, (familyCount.get(p.family) || 0) + 1);
const inventory = [...familyCount.entries()].sort((a, b) => b[1] - a[1]);

if (JSON_OUT) {
  console.log(JSON.stringify({
    ok: results.every((r) => r.ok),
    checks: results,
    pages: { total: pages.length, indexable: indexable.length, sitemap_urls: locs.length, families: Object.fromEntries(inventory) },
  }, null, 2));
} else {
  const bad = results.filter((r) => !r.ok);
  console.log(`صفحات HTML: ${pages.length} — قابلة للفهرسة: ${indexable.length} — لينكات sitemap: ${locs.length}`);
  console.log('العيلات: ' + inventory.map(([f, n]) => `${f} ${n}`).join(' · '));
  if (!PAGES_ONLY) {
    console.log('');
    for (const r of results) {
      console.log(`${r.ok ? '✓' : '✗'} ${r.title}`);
      if (!r.ok) for (const d of r.details) console.log(`    - ${d}`);
    }
    console.log('');
    console.log(bad.length ? `فشل ${bad.length} فحص من ${results.length}` : `كله تمام — ${results.length} فحص عدّوا`);
  }
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
