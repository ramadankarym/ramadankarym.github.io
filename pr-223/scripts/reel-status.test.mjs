import test from 'node:test';
import assert from 'node:assert/strict';
import { statusRefused, verdictFromPagePosts, reelCaption } from './reel-status.mjs';

// The message Meta really sent on 20 Dec for the 2026-12-20-2045-reel entry.
const REAL = { error: { message: '(#12) singular statuses API is deprecated for versions v2.4 and higher', code: 12 } };

test('a refused status read is recognised', () => {
  assert.equal(statusRefused(REAL), true);
  assert.equal(statusRefused({ error: { message: "Unsupported get request. Object with ID '2042549226421563' does not exist, cannot be loaded due to missing permissions" } }), true);
});

test('a different Meta error is not treated as a refusal', () => {
  assert.equal(statusRefused({ error: { message: '(#200) Permissions error' } }), false);
  assert.equal(statusRefused({}), false);
  assert.equal(statusRefused(null), false);
});

test('the Page posts list gives a real verdict', () => {
  assert.deepEqual(verdictFromPagePosts({ post: { permalink_url: 'https://facebook.com/reel/1/' } }, true), { ok: true, line: 'published https://facebook.com/reel/1/' });
  assert.equal(verdictFromPagePosts({ post: { id: '9' } }, false).ok, true);
  assert.equal(verdictFromPagePosts({}, true).ok, false);
  assert.match(verdictFromPagePosts({}, true).line, /did not go out/);
  assert.equal(verdictFromPagePosts({ error: 'boom' }, true).ok, null);
});

test('an entry without a caption is not matchable', () => {
  assert.equal(reelCaption({ text: '  كابشن  ' }), 'كابشن');
  assert.equal(reelCaption({}), null);
  assert.equal(reelCaption(null), null);
});
