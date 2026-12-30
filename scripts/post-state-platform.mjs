#!/usr/bin/env node
// Shared rules for the two publishing paths that read schedule/posts.json.
//
// Why this file exists (30 Dec 2026): a Page post id was recorded under an
// Instagram entry. The Facebook scheduler treated `ig_reel` / `ig_post` entries
// as Page posts whenever they carried a `video` or `image` field, so the same
// reel went out on the Page twice and a Page post id landed in the Instagram
// entry's record. The Instagram script then saw "already published" and skipped
// its slot — Instagram was dead from 28 Dec with a green run saying
// "خلص: ٠ منشور". Excluding the kinds is only half the fix: a record now says
// which platform produced it, and each path honours only its own records.

/** True for the kinds the Instagram workflow owns (`ig_reel`, `ig_post`, …). */
export function isInstagramKind(kind) {
  return String(kind || '').toLowerCase().startsWith('ig_');
}

/**
 * Does this recorded id belong to the platform asking?
 *
 * Records written before this rule carry no `platform`. They came from the Page
 * scheduler, so they are treated as Facebook's and never block an Instagram
 * entry. A record is only allowed to stop a publish on the platform that wrote
 * it.
 */
export function recordOwnedBy(rec, platform) {
  if (!rec || !rec.post_id) return false;
  const owner = String(rec.platform || 'facebook').toLowerCase();
  return owner === String(platform || '').toLowerCase();
}

/** True when a recorded id must stop this platform from publishing the entry. */
export function blockedByRecord(rec, platform) {
  if (!rec) return false;
  if (recordOwnedBy(rec, platform)) return true;
  // A record with no id but an explicit published/canceled status on our own
  // platform still means "done": the ids for those came from the publish reply.
  const status = String(rec.status || '').toLowerCase();
  const owner = String(rec.platform || 'facebook').toLowerCase();
  return !rec.post_id && owner === String(platform || '').toLowerCase()
    && (status === 'published' || status === 'canceled');
}
