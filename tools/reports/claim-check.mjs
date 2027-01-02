#!/usr/bin/env node
// حارس «الدليل قبل الكلام» — قاعدة حمادة ١ يناير ٢٠٢٧:
// «اللي يوصل لحمادة يا إما قرار مش ليه بديل، يا إما حاجة خلصت وجاهزة.
//  أي مشكلة بنصلحها بنفسنا مبتوصلوش.» والسبب: «إحنا كل يوم بنلاقي مشاكل».
//
// قرار (١ يناير ٢٠٢٧): الدليل لازم يكون **في نفس سطر الادعاء**. سطر [evidence]
// في آخر الوصف مش بيغطي ادعاءً فوقه — الحارس بيتأكد من الاتنين كل واحد لوحده.
//
// الفحص ده بيمسك الحالة اللي زعّلته بالظبط: كلمة «شغال» أو «تمام» أو «خلص»
// في سطر من غير دليل (لينك، رقم تشغيل، مسار سكرين، أو sha). مفيش فحص يقدر
// يحكم «ده قرار ولا مشكلة» — الحكم ده إنساني — بس الدليل ميكانيكي وبيتفحص.
//
// الاستخدام:
//   node tools/reports/claim-check.mjs <file>            نص حر (تقرير/رسالة)
//   node tools/reports/claim-check.mjs --pr-body <file>  وصف PR (بيتأكد من [evidence])
//   node tools/reports/claim-check.mjs --self-test
// كود الخروج: 0 سليم · 1 فيه ادعاء من غير دليل

import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CLAIMS = ['شغال', 'تمام', 'خلص', 'خلصت', 'اتعمل', 'اتصلح', 'نجح', 'نجحت', 'بيمسك', 'مظبوط', 'زي الفل'];
const EVIDENCE = [
  /https?:\/\/\S+/,                       // لينك
  /\b\d{8,}\b/,                           // رقم run
  /\/downloads\/\S+\.(png|jpg|jpeg|mp4)/i, // سكرين/فيديو
  /\b[0-9a-f]{7,40}\b/,                    // sha
  /`[^`]*\.(mjs|py|sh|json)`/,             // مسار ملف بامتداد
];

export function hasEvidence(line) { return EVIDENCE.some((re) => re.test(line)); }

// دليل شكله دليل ومش موجود = أسوأ من مفيش دليل: بيدي ثقة كدابة.
// (بند ٥٥ في ERROR-LOG: «ادعاء اتعمل من غير التحقق من الملف الناتج».)
export function deadEvidence(rawLine, root = process.cwd()) {
  const bad = [];
  for (const m of String(rawLine || '').matchAll(/`([^`\s]+\.(mjs|py|sh|json|md|png|jpg|mp4))`/g)) {
    const p = m[1];
    if (/^https?:/.test(p) || p.includes('::')) continue;
    if (!existsSync(path.join(root, p))) bad.push(p);
  }
  return bad;
}

export function claimLines(text) {
  const out = [];
  let fenced = false;
  for (const raw of String(text || '').split('\n')) {
    const line0 = raw.trim();
    // الكتل المقتبسة مش ادعاء: بلوك كود أو اقتباس بيوصف القاعدة نفسها
    if (/^```/.test(line0)) { fenced = !fenced; continue; }
    if (fenced) continue;
    if (line0.startsWith('>') || line0.startsWith('|')) continue;
    // الكود المضمّن (`شغال`) اقتباس لكلمة، مش ادعاء
    const line = line0.replace(/`[^`]*`/g, ' ');
    if (!line || line.startsWith('#')) continue;
    const hit = CLAIMS.find((w) => line.includes(w));
    if (!hit) continue;
    // سطر فيه نفي مش ادعاء: «مش شغال» / «لسه ما اشتغلتش»
    if (/مش\s|مفيش|لسه|قبل ما|ما\s?اشتغل|مابقاش/.test(line)) continue;
    const dead = deadEvidence(raw);
    if (dead.length) out.push({ word: hit, line: line0, dead });
    else if (!hasEvidence(line)) out.push({ word: hit, line });
  }
  return out;
}

// سطر [evidence] المقصود هو بند في التشيك ليست، مش كلمة في نص.
export function evidenceSection(text) {
  const m = String(text || '').match(/^[ \t]*-[ \t]*\[[ xX]\][ \t]*\[evidence\][^\n]*/m);
  return m ? m[0].trim() : '';
}

function selfTest() {
  let fail = 0;
  const ok = (l, c) => { console.log(`${c ? '✓' : '✗'} ${l}`); if (!c) fail++; };
  ok('ادعاء من غير دليل بيتمسك', claimLines('الفحص شغال').length === 1);
  ok('ادعاء مع لينك بيعدي', claimLines('الفحص شغال — https://github.com/x/y/actions/runs/1').length === 0);
  ok('ادعاء مع رقم تشغيل بيعدي', claimLines('الفحص شغال — run 53168245551').length === 0);
  ok('ادعاء مع sha بيعدي', claimLines('اتصلح في 8481cd75').length === 0);
  ok('ادعاء مع مسار سكرين بيعدي', claimLines('الشكل تمام — /downloads/shot.png').length === 0);
  ok('دليل مساره مش موجود = مخالفة', claimLines('الملف اتعمل — `tools/reports/ghost.mjs`').length === 1);
  ok('دليل مش موجود بيقول المسار', (claimLines('الملف اتعمل — `tools/reports/ghost.mjs`')[0] || {}).dead?.[0] === 'tools/reports/ghost.mjs');
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'claim-'));
  writeFileSync(path.join(tmp, 'real.mjs'), 'x');
  ok('دليل مساره موجود بيعدي', deadEvidence(`اتعمل \`${path.join(tmp, 'real.mjs')}\``, '/').length === 0);
  ok('النفي مش ادعاء', claimLines('الحارس مش شغال').length === 0);
  ok('«لسه ما اشتغلتش» مش ادعاء', claimLines('الكتابة لسه ما اشتغلتش').length === 0);
  ok('سطر عنوان بيتجاهل', claimLines('## شغال').length === 0);
  ok('كلمة في كود مضمّن مش ادعاء', claimLines('القاعدة بتمنع كلمة `شغال` من غير دليل').length === 0);
  ok('بلوك كود بيتجاهل', claimLines('```\nالرفع شغال\n```').length === 0);
  ok('سطر مقتبس بيتجاهل', claimLines('> الرفع شغال').length === 0);
  ok('سطرين: واحد بدليل وواحد من غيره', claimLines('التقرير تمام\nالرفع شغال — run 12345678').length === 1);
  ok('قسم evidence موجود', evidenceSection('- [x] [evidence] الاختبار ١٦/١٦').includes('[evidence]'));
  ok('قسم evidence غايب', evidenceSection('مفيش حاجة') === '');
  console.log(fail ? `claim-check self-test: FAIL (${fail})` : 'claim-check self-test: PASS');
  process.exit(fail ? 1 : 0);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const prBody = args[0] === '--pr-body';
  const file = prBody ? args[1] : args[0];
  if (!file) { console.error('الاستخدام: claim-check.mjs <file> | --pr-body <file> | --self-test'); process.exit(2); }
  const text = readFileSync(file, 'utf8');

  let bad = 0;
  if (prBody) {
    const ev = evidenceSection(text);
    if (!ev) { console.error('✗ مفيش سطر [evidence] في وصف الـPR'); bad++; }
    else if (!hasEvidence(ev)) { console.error(`✗ سطر [evidence] من غير دليل حقيقي (لينك/run/sha/سكرين): ${ev}`); bad++; }
  }
  for (const c of claimLines(text)) {
    if (c.dead) console.error(`✗ دليل مش موجود (${c.dead.join(' · ')}) مع ادعاء «${c.word}»: ${c.line.slice(0, 120)}`);
    else console.error(`✗ ادعاء من غير دليل («${c.word}»): ${c.line.slice(0, 120)}`);
    bad++;
  }
  if (bad) { console.error(`claim-check: ${bad} مشكلة`); process.exit(1); }
  console.log('claim-check: سليم — كل ادعاء معاه دليله');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
