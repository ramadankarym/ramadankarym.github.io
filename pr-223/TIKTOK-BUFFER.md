# TikTok publishing through Buffer

The daily 22:00 reel goes to TikTok through Buffer, scheduled by
`scripts/post-to-buffer-tiktok.mjs` and the `schedule-tiktok.yml` workflow.

## Why not TikTok's own API

TikTok's Content Posting API publishes publicly only for an **audited** app:

- Unaudited clients: every direct post is `SELF_ONLY` (private), at most **5
  users** may post per 24 hours, and every posting account must be set to
  private.
- Audited clients are still capped at roughly **15 posts per 24h per creator**,
  shared across all API clients.
- The audit requires a public multi-user product (website, privacy policy,
  terms, demo video, sandbox walkthrough) and the guidelines list "a utility
  tool to help upload contents to the account(s) you or your team manages" as
  not acceptable.

So a Ramadan-Kareem-only app cannot post publicly, whatever we build.
Sources:
- https://developers.tiktok.com/doc/content-sharing-guidelines/
- https://developers.tiktok.com/doc/content-posting-api-get-started/
- https://developers.tiktok.com/doc/content-posting-api-reference-direct-post/
- https://developers.tiktok.com/doc/app-review-guidelines/

Buffer is an audited TikTok API client, so the free Buffer account plus one
OAuth connection publishes publicly with no per-day human step.

## Buffer free plan limits (buffer.com/pricing, developers.buffer.com)

- 3 channels, 1 user, **10 scheduled posts per channel at a time** (a queue,
  not a daily cap: it refills as posts go out).
- API: 1 key, 150 requests/15 min, 600/24h, **1,000 per channel per 30 days**.
  One daily post costs 2-3 requests.
- TikTok via Buffer: **15 posts/24h**, **max 5 hashtags** per post, no access to
  TikTok's music library (our audio is baked into the video), video 3s-10min,
  <=1GB, >=360px, MP4/MOV/WEBM/M4V.
- Cover: no separate cover image. `assets[].video.metadata.thumbnailOffset`
  picks a frame (in ms) from the video itself.

## What the script does

1. Reads the day's reel from `schedule/posts.json` (`<date>-2045-reel`).
2. Uploads the mp4 to Buffer's asset service.
3. Creates a Buffer post on the TikTok channel with `dueAt` = 22:00 Cairo
   (converted to UTC with the tz database, not a fixed offset).
4. Records the Buffer post id in `schedule/tiktok_state.json`, which the
   workflow keeps on the unprotected `state/tiktok` branch so a run cannot post
   the same reel twice.

## Open items

- The workflow is **dispatch-only**. Add the cron line (17:45 UTC) only after a
  manual run has been checked on TikTok.
- The API key currently carries Buffer's default full scope set and expires
  2027-12-23; narrow it to `posts:read/write` + `assets:read/write` once
  publishing is proven.
- `BUFFER_API_KEY` (repo secret) and `TIKTOK_CHANNEL_ID` (repo variable) must be
  added by the repository owner.
