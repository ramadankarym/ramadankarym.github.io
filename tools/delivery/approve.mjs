#!/usr/bin/env node
/* اعتماد الباقة — الخطوة الوحيدة في المنظومة اللي بتخلي `approved: true`.
 *
 * ليه موجود (قرار Main ١ يناير ٢٠٢٧ ٦:٢٥م): البناء كان بيولّد المحتوى،
 * والباقة بتوصل main، والسلوتات بتنشر — **من غير أي فحص إن حمادة اعتمد**.
 * الاعتماد كان عُرف بين Main وحمادة، مش قاعدة في النظام. ريل ١ يناير ٢٠٢٧
 * اتحجز على فيسبوك ٤:٢٦م قبل أي اعتماد وكان هينشر ٨:٤٥ زي ما هو.
 *
 * السكربت ده مش بيقرر حاجة. بيطلب أثر الكلمة اللي اتقالت: الـmessage id
 * ونصها، وبيتحقق إن البوابة عدّت، وبعدها بيكتب الحقول. مفيش بناء ولا workflow
 * بيكتبها — لو لقيت طريق تاني، ده عيب.
 *
 * الاستخدام:
 *   node tools/delivery/approve.mjs --date 2027-01-02 --by hamada \
 *        --message-id agentmsg-XXXX --quote "اعتماد"
 *   node tools/delivery/approve.mjs --date 2027-01-02 --show
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const argOf = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };

const date = argOf('--date');
if (!date) { console.log('✗ محتاج --date YYYY-MM-DD'); process.exit(2); }

const dir = path.join(ROOT, 'deliveries', `${date}-daily`);
const man = path.join(dir, 'manifest.json');
if (!fs.existsSync(man)) { console.log(`✗ مفيش باقة ${date} — ${path.relative(ROOT, man)} مش موجود`); process.exit(1); }
const doc = JSON.parse(fs.readFileSync(man, 'utf8'));

if (args.includes('--show')) {
  console.log(JSON.stringify({
    date, approved: doc.approved ?? null, approved_by: doc.approved_by ?? null,
    approved_at: doc.approved_at ?? null, approval_message_id: doc.approval_message_id ?? null,
    approval_quote: doc.approval_quote ?? null,
  }, null, 2));
  process.exit(0);
}

/* ١) البوابة عدّت — مفيش اعتماد لباقة فاشلة */
const gatePath = path.join(dir, 'gate_result.json');
if (!fs.existsSync(gatePath)) { console.log(`✗ مفيش gate_result.json في باقة ${date} — مفيش اعتماد من غير بوابة`); process.exit(1); }
const gate = JSON.parse(fs.readFileSync(gatePath, 'utf8'));
if (gate.verdict !== 'PASS') { console.log(`✗ بوابة ${date} حكمها ${gate.verdict || 'مقروءش'} — مفيش اعتماد لباقة مش PASS`); process.exit(1); }

/* ٢) أثر الكلمة — من غيره ده مجرد كتابة رأي */
const by = argOf('--by');
const messageId = argOf('--message-id');
const quote = argOf('--quote');
const missing = [];
if (!by) missing.push('--by');
if (!messageId) missing.push('--message-id');
if (!quote) missing.push('--quote');
if (missing.length) {
  console.log(`✗ ناقص ${missing.join(' · ')} — الاعتماد لازم يفضل مربوط بالكلمة اللي اتقالت ومين قالها`);
  process.exit(2);
}

/* ٣) مفيش اعتماد فوق اعتماد تاني بأثر مختلف */
if (doc.approved === true && doc.approval_message_id && doc.approval_message_id !== messageId) {
  console.log(`✗ ${date} معتمدة خلاص بالأثر ${doc.approval_message_id} — اعتماد تاني بأثر مختلف مش بيغطي القديم`);
  process.exit(1);
}

doc.approved = true;
doc.approved_by = String(by);
doc.approved_at = new Date().toISOString();
doc.approval_message_id = String(messageId);
doc.approval_quote = String(quote);
fs.writeFileSync(man, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`✓ ${date} معتمدة — ${doc.approved_by} · ${doc.approved_at} · الأثر ${doc.approval_message_id}`);
console.log(`  الخطوة اللي بعدها: دفع المانيفست على main، وبعدها node tools/delivery/require-package.mjs --date ${date}`);
