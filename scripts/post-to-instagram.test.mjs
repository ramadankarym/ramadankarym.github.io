// Unit tests for the Instagram publisher's pure logic. No network, no fixtures
// on disk: everything here is a small object built in the test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instagramEntries, mediaUrl, dueAt, zonedToUtc } from './post-to-instagram.mjs';

const doc = {
  timezone: 'Africa/Cairo',
  site_base_url: 'https://ramadankarym.github.io',
  posts: [
    {
      id: '2026-12-29-2045-reel',
      when: '2026-12-29T20:45',
      kind: 'reel',
      video: 'schedule-videos/reel_39_2026-12-29.mp4',
      text: 'كابشن الفيسبوك',
      instagram: { when: '2026-12-29T20:45', kind: 'reel', caption: 'كابشن إنستجرام' },
    },
    {
      id: '2026-12-29-2120-card',
      when: '2026-12-29T21:20',
      kind: 'photo',
      image: 'schedule-images/Page_card_1229_39.png',
      text: 'كابشن الفيسبوك',
      instagram: { when: '2026-12-29T22:15', kind: 'image' },
    },
    { id: '2026-12-29-1900-story', when: '2026-12-29T19:00', kind: 'story', image: 'x.png', text: 'ستوري' },
  ],
};

test('only entries that opt in are Instagram entries', () => {
  const got = instagramEntries(doc).map((e) => e.id);
  assert.deepEqual(got, ['2026-12-29-2045-reel', '2026-12-29-2120-card']);
});

test('a reel falls back to the entry video and the entry text', () => {
  const [reel] = instagramEntries(doc);
  assert.equal(reel.media, 'schedule-videos/reel_39_2026-12-29.mp4');
  assert.equal(reel.caption, 'كابشن إنستجرام');
});

test('a card takes its own Instagram time, its image, and the entry text', () => {
  const card = instagramEntries(doc)[1];
  assert.equal(card.when, '2026-12-29T22:15');
  assert.equal(card.media, 'schedule-images/Page_card_1229_39.png');
  assert.equal(card.caption, 'كابشن الفيسبوك');
  assert.equal(card.stateKey, '2026-12-29-2120-card-ig');
});

test('media URLs are joined without doubling or dropping a slash', () => {
  assert.equal(mediaUrl('https://a.example/', '/schedule-images/x.png'), 'https://a.example/schedule-images/x.png');
  assert.equal(mediaUrl('https://a.example', 'schedule-images/x.png'), 'https://a.example/schedule-images/x.png');
});

test('Cairo local time maps to the right UTC instant, winter and summer', () => {
  // Cairo is UTC+2 in winter, UTC+3 under Egyptian summer time.
  assert.equal(zonedToUtc('2026-12-29T20:45', 'Africa/Cairo').toISOString(), '2026-12-29T18:45:00.000Z');
  assert.equal(zonedToUtc('2027-07-01T20:45', 'Africa/Cairo').toISOString(), '2027-07-01T17:45:00.000Z');
});

test('an unreadable "when" is refused instead of guessed', () => {
  assert.equal(zonedToUtc('tomorrow evening', 'Africa/Cairo'), null);
  assert.equal(dueAt({ when: 'nope' }, 'Africa/Cairo'), null);
});
