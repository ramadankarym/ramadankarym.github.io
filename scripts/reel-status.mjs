// 22 Dec 2026: the readiness check reads a reel's state with `/{id}?fields=status`.
// Meta answers "(#12) singular statuses API is deprecated" for an entry whose stored
// id is not a video object (one entry in schedule/posts.json points at the photo from
// the same night, not at the reel), and the run went red while the reel had gone out.
// The status read stays the first choice. When Meta refuses it, the entry is checked
// against the Page's own posts list — the same read the cards already use — so the
// verdict stays a real answer and is never an inference.
export function statusRefused(body) {
  const msg = String((body && body.error && body.error.message) || '');
  if (!msg) return false;
  return /singular statuses API is deprecated/i.test(msg)
    || /Unsupported get request/i.test(msg)
    || /does not exist, cannot be loaded/i.test(msg);
}

// What the Page's posts list says about the entry.
//   { ok: true,  line }  the caption is there: it went out (or is queued)
//   { ok: false, line }  the caption is not there: it did not go out
//   { ok: null,  line }  the list itself could not be read: unknown, not a failure
export function verdictFromPagePosts(state, published) {
  if (!state || state.error) return { ok: null, line: `Page posts read failed: ${(state && state.error) || 'no answer'}` };
  if (state.post) return { ok: true, line: `${published ? 'published' : 'queued'} ${state.post.permalink_url || state.post.id || ''}`.trim() };
  return { ok: false, line: `not in the Page's ${published ? 'published posts' : 'scheduled queue'} — it did not go out` };
}

// That list is matched by caption, so an entry without one can only be reported as
// unverifiable — honest, and not a red run.
export function reelCaption(post) {
  const text = String((post && post.text) || '').trim();
  return text || null;
}
