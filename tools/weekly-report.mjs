#!/usr/bin/env node
/* تقرير أخطاء الأسبوع: بيجمع من سجل الأخطاء + الكوميتات اللي دخلت main +
   الـ workflows اللي فشلت، وبيطلع تقرير ماركداون جاهز يتبعت لحمادة.

   الاستخدام:
     node tools/weekly-report.mjs                 آخر ٧ أيام
     node tools/weekly-report.mjs --days 14
     node tools/weekly-report.mjs --out report.md
   في CI: بيقرا GH_TOKEN وREPO من البيئة علشان يجيب الـ runs اللي فشلت.
*/
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const DAYS = Number(arg('--days', '7'));
const OUT = arg('--out', '');
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
const REPO = process.env.REPO || 'ramadankarym/ramadankarym.github.io';

/* نهاية التقرير = آخر سلوت جمعة ٩ م القاهرة اللي فات، مش ساعة الرن.
   الكرون بيتأخر ساعات (رن ١ يناير طلع ١٢:٥٢ ص السبت) — والتقرير لازم يفضل
   «تقرير الجمعة» مهما اتأخر، مش يتحول لتقرير السبت. */
function lastFridaySlot(now = new Date()) { // clock-date-ok: المرساة محسوبة من اليوم لآخر جمعة، مش تاريخ سلوت
  const CAIRO_MS = 2 * 3600_000; // مصر من غير توقيت صيفي في الفترة دي
  const cairo = new Date(now.getTime() + CAIRO_MS);
  const day = cairo.getUTCDay();           // 0=الأحد … 5=الجمعة
  let back = (day - 5 + 7) % 7;
  const slotToday = new Date(Date.UTC(cairo.getUTCFullYear(), cairo.getUTCMonth(), cairo.getUTCDate(), 21, 0, 0));
  if (back === 0 && cairo.getTime() < slotToday.getTime()) back = 7;
  const end = new Date(Date.UTC(cairo.getUTCFullYear(), cairo.getUTCMonth(), cairo.getUTCDate() - back, 21, 0, 0) - CAIRO_MS);
  return end;
}
const UNTIL = arg('--until', '') ? new Date(arg('--until')) : lastFridaySlot();
const since = new Date(UNTIL.getTime() - DAYS * 86400_000);
/* التواريخ بتتعرض بتوقيت القاهرة (مصر من غير توقيت صيفي) */
const cairo = (d) => new Date(d.getTime() + 2 * 3600_000);
const iso = (d) => cairo(d).toISOString().slice(0, 10);
const AR = '٠١٢٣٤٥٦٧٨٩';
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);
const arDate = (d) => {
  const [y, m, day] = iso(d).split('-');
  return `${arDigits(day)}/${arDigits(m)}`;
};

/* ---------- ١) سجل الأخطاء ---------- */
const incidentsRaw = fs.existsSync(path.join(ROOT, 'INCIDENTS.md')) ? fs.readFileSync(path.join(ROOT, 'INCIDENTS.md'), 'utf8') : '';
const blocks = incidentsRaw.split(/^## /m).slice(1);
const incidents = [];
for (const b of blocks) {
  const head = b.split('\n')[0];
  const m = head.match(/^(\d{4}-\d{2}-\d{2})\s*—\s*(.+)$/);
  if (!m) continue;
  const when = new Date(`${m[1]}T12:00:00Z`);
  if (when < since) continue;
  const field = (name) => (b.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*(.+)`)) || [])[1]?.trim() || '—';
  incidents.push({ date: m[1], title: m[2].trim(), reached: field('اللي وصل'), truth: field('الحقيقة'), cause: field('السبب'), changed: field('اللي اتغير') });
}

/* ---------- ٢) اللي دخل main ---------- */
let commits = [];
try {
  const out = execFileSync('git', ['log', `--since=${iso(since)}`, '--pretty=%h\t%ad\t%s', '--date=short', 'main'], { cwd: ROOT, encoding: 'utf8' });
  commits = out.trim().split('\n').filter(Boolean).map((l) => { const [sha, date, ...rest] = l.split('\t'); return { sha, date, subject: rest.join(' ') }; });
} catch { /* مش في ريبو */ }

/* ---------- ٣) الـ workflows اللي فشلت ---------- */
let failed = [];
if (TOKEN) {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?status=failure&per_page=50`, {
      headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'weekly-report' },
    });
    if (res.ok) {
      const data = await res.json();
      failed = (data.workflow_runs || [])
        .filter((r) => new Date(r.created_at) >= since)
        .map((r) => ({ name: r.name, branch: r.head_branch, at: r.created_at.slice(0, 10), url: r.html_url }));
    }
  } catch { /* نتجاهل */ }
}

/* ---------- التقرير ---------- */
const lines = [];
lines.push(`# تقرير أخطاء الأسبوع — من ${arDate(since)} لـ ${arDate(UNTIL)}`);
lines.push('');
if (!incidents.length) {
  lines.push('مفيش غلط وصل لحمادة الأسبوع ده. لو ده مش حقيقي، يعني الغلط مش بيتسجل — وده أكبر غلط.');
} else {
  lines.push(`## أخطاء وصلت (${arDigits(incidents.length)})`);
  lines.push('');
  for (const i of incidents) {
    lines.push(`### ${arDate(new Date(i.date))} — ${i.title}`);
    lines.push(`- **اللي وصل:** ${i.reached}`);
    lines.push(`- **الحقيقة:** ${i.truth}`);
    lines.push(`- **السبب:** ${i.cause}`);
    lines.push(`- **اللي اتغير:** ${i.changed}`);
    lines.push('');
  }
}
/* ---------- ١ب) دين الاختبارات: أخطاء اتحلت من غير اختبار ---------- */
const errlogPath = path.join(ROOT, 'docs/ERROR-LOG.md');
const debt = [];
if (fs.existsSync(errlogPath)) {
  const src = fs.readFileSync(errlogPath, 'utf8');
  const blocks = src.split(/^## /m).slice(1);
  for (const b of blocks) {
    const head = b.split('\n')[0].trim();
    const tm = b.match(/\*\*الاختبار:\*\*\s*(.+)/);
    const val = tm ? tm[1].trim() : '';
    const cleaned = val.replace(/[`*]/g, '').trim();
    const hasTest = /^[\w./-]+\.(mjs|js|py|sh)::\S/.test(cleaned);
    const excused = /^مش قابل للأتمتة:\s*\S{20,}/.test(cleaned);
    if (!hasTest && !excused) debt.push(head);
  }
}
lines.push(`## أخطاء اتحلت من غير اختبار (${arDigits(debt.length)})`);
lines.push('');
if (!debt.length) {
  lines.push('كل خطأ في السجل وراه اختبار أو سبب مكتوب. مفيش دين.');
} else {
  lines.push('الدين ده لازم ينزل لصفر. كل بند هنا محتاج اختبار حقيقي أو «مش قابل للأتمتة: <سبب>».');
  for (const d of debt.slice(0, 30)) lines.push(`- ${d}`);
  if (debt.length > 30) lines.push(`- … و${arDigits(debt.length - 30)} غيرهم`);
}
lines.push('');
lines.push(`## شغل دخل main (${arDigits(commits.length)} كوميت)`);
lines.push('');
if (!commits.length) lines.push('مفيش.');
for (const c of commits.slice(0, 40)) lines.push(`- \`${c.sha}\` ${c.date} — ${c.subject}`);
lines.push('');
lines.push(`## فحوصات فشلت (${arDigits(failed.length)})`);
lines.push('');
if (!failed.length) lines.push('مفيش.');
for (const f of failed.slice(0, 20)) lines.push(`- ${f.at} · ${f.name} على \`${f.branch}\` — ${f.url}`);
lines.push('');
lines.push('---');
lines.push('الملف ده بيتولد من `INCIDENTS.md` و`git log` وGitHub Actions: `node tools/weekly-report.mjs`.');

const report = lines.join('\n');
if (OUT) { fs.writeFileSync(OUT, report); console.log(`اتكتب: ${OUT}`); }
else console.log(report);
