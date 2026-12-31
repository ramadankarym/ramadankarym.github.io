# The Telegram channel @ramadankarym_eg

«رمضان كريم» has a public channel: https://t.me/ramadankarym_eg. It is his channel, created
18 Dec 2026. A bot posts to it, so nothing there is typed by hand.

There are two ways to fill it, and only one runs at a time:

| | Version A — mirror | Version B — this branch |
| --- | --- | --- |
| File | `verify-telegram-mirror.yml` + `scripts/mirror-confirmed-facebook-to-telegram.mjs` | `telegram-channel.yml` + `scripts/post-to-telegram.mjs` |
| What it posts | the caption of a Facebook post that Meta confirms is published, plus its Facebook link, as text | the day's card as a picture, one pinned counter message, and the imsakiyya |
| When | +6 min after each Facebook slot (14:00, 19:00, 20:45, 21:20) | 19:00 Cairo |
| Switch | `schedule/telegram_mirror.json` → `"enabled": true` | `TELEGRAM_RICH_ENABLED = true` |

## Where the Facebook ids come from

Version A needs the Facebook post id of the entry it is about to mirror. `schedule/posts.json`
on `main` still says `pending` with no id, because the workflow's write-back is rejected by the
branch ruleset (GH013). The ids are on the `state/post-ids` branch, written by the Facebook
workflow, and `verify-telegram-mirror.yml` restores that file before the mirror runs. Meta is
still asked to confirm the post before anything is sent, so a stale id can stop a send but
never cause one.

## What version B posts

| What | When | How |
| --- | --- | --- |
| The pinned counter | edited every day | one message: the brand cover with the number under it, so the counter always sits at the top of the channel |
| The day's card | 19:00 Cairo | the same entry that goes to the Facebook page, marked `"telegram": true`, sent as a picture |
| The imsakiyya | switched off until Ramadan | the same path, with a `telegram_deadline` so a late suhoor time is never posted |

## How it runs

`scripts/post-to-telegram.mjs` runs in its own workflow, `telegram-channel.yml`. Telegram has
no scheduled messages, so the run that lands before 19:00 Cairo holds for the slot and posts
then. The crons sit at 16:00 and 18:45 Cairo on purpose (written as `0 14` and `45 16` UTC,
because GitHub reads cron in UTC and ignores a `timezone` key): a fire that arrives two to
four hours late still lands before 19:00 and posts on time.

State lives in `schedule/telegram.json`: the chat, the pinned message id, and what already
went out. The workflow records it on the **`state/telegram` branch**, not on `main`: `main`
is protected by a ruleset that requires two status checks, and a bot push cannot satisfy them
(GH013), so the record used to be rejected and the file on `main` stayed stale. The job
restores the file from that branch at the start, so a run reads the latest record, and pushes
it back at the end. That record is also what stops a second run from posting the same card
twice.

## Setup, once

1. Bot: @ramadankarym_pub_bot, made by him with @BotFather. Its token is in the Vault as
   «تليجرام رمضان كريم», password field. It is never written into this repo, a commit, a
   message or a log.
2. The bot is an administrator of the channel with **Post Messages** and **Edit Messages**.
   Edit Messages is not optional: in a channel, Telegram gates pinning a message behind it.
3. The repo secret `TELEGRAM_BOT_TOKEN` holds the same token, added by him in
   Settings > Secrets and variables > Actions. Nothing in the repo reads it any other way.
4. The repo variable `TELEGRAM_CHAT_ID` holds `@ramadankarym_eg` (or `-1005839262063`).
5. The repo variable `TELEGRAM_RICH_ENABLED` turns version B on. Leave it unset while
   version A is on.

## Marking an entry for the channel

In `schedule/posts.json`, on the entry that already goes to the page:

```json
{ "id": "2026-12-18-2120-card", "telegram": true }
```

Optional keys:

- `"telegram_text"`: a caption written for the channel instead of the page's text. A caption
  is capped at 1024 characters; longer text is cut in the body, never in the tail (the arrow
  line, the link and the hashtags stay whole).
- `"telegram_deadline": "23:00"`: never post it after this Cairo time. Used by the imsakiyya,
  because a suhoor time that arrives late is worse than none.

An entry only ever posts on its own Cairo date, so a failed run never pushes yesterday's card.
An entry that misses its day is recorded as missed and the run goes red, so an empty channel
is never silent.

## The number

The pinned counter shows the same number as the site: it drops at Cairo maghrib, computed with
the same astronomy as `countdown-core.js`, and it reaches zero when the site does. If a run
lands within five minutes of maghrib the script says so in the log, because `AGENTS.md` asks
for the number to be checked on the live page in that case.

## Turning the imsakiyya on

It stays off until he says the imsakiyya is public (he wants it close to Ramadan, with the
imsak minutes fixed on the sighting night). When that happens: queue the imsakiyya entry with
`"telegram": true` and `"telegram_deadline": "23:00"`, and it goes out the evening before the
day it covers, saying which day it is for.
