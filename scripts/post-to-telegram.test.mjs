import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, arNum, countdownText, countdownImage, fitCaption, isOurCounter, pinnedDecision, cairoDate } from './post-to-telegram.mjs';

const CAIRO = (iso) => new Date(iso).getTime();

test('the number drops at Cairo maghrib, the same rule the site uses', () => {
  // 18 Dec 2026: maghrib in Cairo is a little before 17:00, so the count is one lower
  // after it. The day's card says «باقي ٥٠ يوم», which is the after-maghrib number.
  assert.equal(daysLeft(CAIRO('2026-12-18T16:00:00+02:00')), 51);
  assert.equal(daysLeft(CAIRO('2026-12-18T18:00:00+02:00')), 50);
  assert.equal(arNum(50), '٥٠');
});

test('it reaches zero when the site does, and never goes negative', () => {
  // The site's own rule: the count drops at Cairo maghrib and hits zero at the maghrib
  // of 6 Feb 2027, the last full day before the first night. The channel must not show a
  // different number from the counter, so this follows the site, not an ideal calendar.
  assert.equal(daysLeft(CAIRO('2027-02-05T18:00:00+02:00')), 1);
  assert.equal(daysLeft(CAIRO('2027-02-06T18:00:00+02:00')), 0);
  assert.equal(daysLeft(CAIRO('2027-02-07T12:00:00+02:00')), 0);
  assert.equal(daysLeft(CAIRO('2027-03-01T12:00:00+02:00')), 0);
});

test('the countdown text carries the Arabic number and falls back to the zero wording', () => {
  const cd = { text: 'باقي {n} يوم', zero_text: 'رمضان كريم' };
  assert.equal(countdownText(cd, CAIRO('2026-12-18T18:00:00+02:00')), 'باقي ٥٠ يوم');
  assert.equal(countdownText(cd, CAIRO('2027-02-08T12:00:00+02:00')), 'رمضان كريم');
});

test('a long caption is cut in the body, never in the tail', () => {
  const tail = '👇\n🔗 https://ramadankarym.github.io/\n#رمضان_كريم #عداد_رمضان #كم_باقي';
  const text = `${'كلمة '.repeat(400)}\n${tail}`;
  const out = fitCaption(text);
  assert.ok(out.length <= 1024, `caption is ${out.length} chars`);
  assert.ok(out.endsWith(tail), 'the arrow line, link and hashtags stay whole at the end');
  assert.ok(out.includes('…'), 'the cut is visible');
});

test('the pinned image is the brand cover by default, the day card on request', () => {
  const data = {
    site_base_url: 'https://ramadankarym.github.io',
    posts: [{ id: 'a', when: '2026-12-18T21:20', kind: 'photo', image: 'schedule-images/card.png', telegram: true }],
  };
  assert.equal(countdownImage({}, data, '2026-12-18', 'Africa/Cairo'),
    'https://ramadankarym.github.io/social-card-v2.png');
  assert.equal(countdownImage({ image: 'card' }, data, '2026-12-18', 'Africa/Cairo'),
    'https://ramadankarym.github.io/schedule-images/card.png');
  assert.equal(countdownImage({ image: 'none' }, data, '2026-12-18', 'Africa/Cairo'), null);
});

// ---------------------------------------------------------------- the pinned-message guard

const CD = {
  text: '🌙 باقي {n} يوم على رمضان ١٤٤٨\n\nالعداد بيعدّ معاك ثانية بثانية\n👇\n🔗 https://ramadankarym.github.io/',
  zero_text: '🌙 رمضان كريم — النهاردة أول ليلة في رمضان ١٤٤٨\n👇\n🔗 https://ramadankarym.github.io/',
};
// Message 7 as Telegram actually returned it: sent 20 Dec 2026 19:00 Cairo, a channel post
// (no "from", the channel sits in sender_chat), photo with the counter as its caption.
const PINNED = {
  message_id: 7,
  date: 1797786001,
  caption: '🌙 باقي ٤٨ يوم على رمضان ١٤٤٨\n\nالعداد بيعدّ معاك ثانية بثانية\n👇\n🔗 https://ramadankarym.github.io/',
};

test('the pinned date is read in Cairo, not UTC', () => {
  assert.equal(cairoDate(PINNED.date, 'Africa/Cairo'), '2026-12-20');
});

test('a pinned counter from today stops the run before it can pin a second message', () => {
  // The state file said pinned_message_id: null when this message was already up — the
  // case that made a second pinned post possible. The channel is what decides.
  assert.deepEqual(pinnedDecision(PINNED, CD, '2026-12-20', 'Africa/Cairo'),
    { adopt: 7, postedToday: true });
});

test('a pinned counter from an earlier day is adopted, then edited in place', () => {
  assert.deepEqual(pinnedDecision(PINNED, CD, '2026-12-21', 'Africa/Cairo'),
    { adopt: 7, postedToday: false });
});

test('the zero-day wording is ours too', () => {
  const zero = { message_id: 9, date: PINNED.date, caption: CD.zero_text };
  assert.equal(isOurCounter(zero, CD), true);
  assert.deepEqual(pinnedDecision(zero, CD, '2026-12-20', 'Africa/Cairo'),
    { adopt: 9, postedToday: true });
});

test('anything that is not our counter is left alone', () => {
  assert.deepEqual(pinnedDecision(null, CD, '2026-12-20', 'Africa/Cairo'), { adopt: null, postedToday: false });
  assert.deepEqual(pinnedDecision({ message_id: 3, date: PINNED.date, text: 'كلام من حد تاني' }, CD, '2026-12-20', 'Africa/Cairo'),
    { adopt: null, postedToday: false });
  // Our opening words but no site link: not the counter, so it must not be adopted.
  assert.deepEqual(pinnedDecision({ message_id: 4, date: PINNED.date, text: '🌙 باقي ٤٨ يوم' }, CD, '2026-12-20', 'Africa/Cairo'),
    { adopt: null, postedToday: false });
});
