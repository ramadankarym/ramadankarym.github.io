import test from 'node:test';
import assert from 'node:assert/strict';
import { isInstagramKind, recordOwnedBy, blockedByRecord } from './post-state-platform.mjs';

test('isInstagramKind matches only the Instagram-owned kinds', () => {
  for (const kind of ['ig_reel', 'ig_post', 'IG_REEL', 'ig_story']) {
    assert.equal(isInstagramKind(kind), true, kind);
  }
  for (const kind of ['reel', 'photo', 'story', 'feed', '', null, undefined]) {
    assert.equal(isInstagramKind(kind), false, String(kind));
  }
});

test('a Facebook id recorded under an Instagram entry does not block Instagram', () => {
  // The exact shape that killed the 30 Dec Instagram slot.
  const rec = { post_id: '1219906770391478', status: 'scheduled' };
  assert.equal(blockedByRecord(rec, 'instagram'), false);
  assert.equal(blockedByRecord({ ...rec, platform: 'facebook' }, 'instagram'), false);
  assert.equal(blockedByRecord({ ...rec, platform: 'facebook' }, 'facebook'), true);
});

test('a record stops only the platform that wrote it', () => {
  const ig = { post_id: '18006326859032213', platform: 'instagram', status: 'published' };
  assert.equal(blockedByRecord(ig, 'instagram'), true);
  assert.equal(blockedByRecord(ig, 'facebook'), false);
  const fb = { post_id: '1219906083724880', platform: 'facebook' };
  assert.equal(blockedByRecord(fb, 'facebook'), true);
  assert.equal(blockedByRecord(fb, 'instagram'), false);
});

test('a status-only record blocks its own platform and nothing else', () => {
  assert.equal(blockedByRecord({ status: 'published', platform: 'instagram' }, 'instagram'), true);
  assert.equal(blockedByRecord({ status: 'published', platform: 'instagram' }, 'facebook'), false);
  assert.equal(blockedByRecord({ status: 'pending', platform: 'instagram' }, 'instagram'), false);
});

test('an empty or id-less record blocks nothing', () => {
  assert.equal(blockedByRecord(null, 'instagram'), false);
  assert.equal(blockedByRecord({}, 'instagram'), false);
  assert.equal(recordOwnedBy({}, 'instagram'), false);
  assert.equal(recordOwnedBy({ post_id: '1' }, 'facebook'), true);
});
