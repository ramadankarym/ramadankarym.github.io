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

const since = new Date(Date.now() - DAYS * 86400_000);
/* التواريخ بتتعرض بتوقيت القاهرة (مصر من غير توقيت صيفي) */
const cairo = (d) => new Date(d.getTime() + 2 * 3600_000);
const iso = (d) => cairo(d).toISOString().slice(0, 10);
const AR = '٠١٢٣٤٥٦٧٨٩';
const arDigits = (s) => String(s).replace(/[0-9]/g, (d) => AR[+d]);
const arDate = (d) => {
  const [y, m, day] = iso(d).split('-');
  return `${arDigits(day)}/${arDigits(m)}`;
};

/* ---------- ١) سجل الأخطاء — قسم «أخطاؤنا» في AGENTS.md ---------- */
const MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'أغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
const unAr = (s) => String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
const agentsPath = path.join(ROOT, 'AGENTS.md');
const agentsRaw = fs.existsSync(agentsPath) ? fs.readFileSync(agentsPath, 'utf8') : '';
const mistakesSection = agentsRaw.split(/^## /m).find((b) => b.startsWith('أخطاؤنا')) || '';
const incidents = [];
for (const line of mistakesSection.split('\n')) {
  const m = line.match(/^- ([0-9٠-٩]{1,2}) (\S+) ([0-9٠-٩]{4})\s+—\s+(.+)$/);
  if (!m) continue;
  const mo = MONTHS[m[2]];
  if (!mo) continue;
  const day = unAr(m[1]).padStart(2, '0');
  const isoDate = `${unAr(m[3])}-${String(mo).padStart(2, '0')}-${day}`;
  const when = new Date(`${isoDate}T12:00:00Z`);
  if (when < since) continue;
  const body = m[4].trim();
  const cut = body.indexOf('القاعدة:');
  const what = (cut > -1 ? body.slice(0, cut) : body).trim().replace(/،\s*$/, '');
  const rule = cut > -1 ? body.slice(cut + 'القاعدة:'.length).trim() : '';
  incidents.push({ date: isoDate, what, rule });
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
lines.push(`# تقرير أخطاء الأسبوع — من ${arDate(since)} لـ ${arDate(new Date())}`);
lines.push('');
if (!incidents.length) {
  lines.push('مفيش غلط وصل لحمادة الأسبوع ده. لو ده مش حقيقي، يعني الغلط مش بيتسجل — وده أكبر غلط.');
} else {
  lines.push(`## أخطاء وصلت (${arDigits(incidents.length)})`);
  lines.push('');
  for (const i of incidents) {
    lines.push(`### ${arDate(new Date(i.date))} — ${i.what}`);
    if (i.rule) lines.push(`- **القاعدة:** ${i.rule}`);
    lines.push('');
  }
}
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
lines.push('الملف ده بيتولد من قسم «أخطاؤنا» في `AGENTS.md` و`git log` وGitHub Actions: `node tools/weekly-report.mjs`.');

const report = lines.join('\n');
if (OUT) { fs.writeFileSync(OUT, report); console.log(`اتكتب: ${OUT}`); }
else console.log(report);
