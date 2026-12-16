# AGENTS.md: rules for anyone working on «رمضان كريم»

This file is the only rulebook for this repo. `CLAUDE.md` and `.github/copilot-instructions.md` are stubs that send you here. Change a rule here, never in the stubs.

If a rule blocks what you were asked to do, stop and ask. Do not work around it.

## What this project is

A static site: no build step, no server, no framework, no npm. GitHub Pages serves `main` at https://ramadankarym.github.io/ (Arabic) and `/en/`, with a Pi Browser copy at https://ramadankarym2985.pinet.com. Everything runs in the visitor's browser and nothing is uploaded anywhere.

So: no backend, no database, no sign-up of our own, no paid service. One third-party script is allowed: the Pi SDK, and only when a visitor taps the Pi sign-in button (see Privacy). A change that needs anything else is the wrong change.

## Brand

- The name is «رمضان كريم» / "Ramadan Kareem". Never a personal name, never "Ramadan1448", never a variant spelling.
- The owner's real name appears in two places only: the author's structured data, the `Person` JSON-LD (`"name": "Hamada Zakaria Dawod"`, with his GitHub profile as `sameAs`), and the «من نحن» page at `/about/`, where he is named as the project's owner (his decision, Dec 16, 2026). Anywhere else a visitor can see it, it stays off: page text, design, images, videos, posts and visible metadata. The public name everywhere else stays «رمضان كريم». It also stays off the repo and commits. The copyright line is "جميع الحقوق محفوظة رمضان كريم" / "All rights reserved Ramadan Kareem".
- The logo is his original drawing: brass cannon and wheels sitting outside the gold ring. Use the file as it is. Never redraw it, restyle it in 3D, extend the barrel, crop the ring, or recolour it. Only the favicon and the share image use the circle-cropped version.
- The repo deliberately has no code license. Do not add one.

## Look

- Green night background, gold foreground. The site's own tokens: `--night:#071b17`, `--gold:#e4c783`, `--gold-soft:#f5deb0`, `--cream:#fff9e9`. Gold carries the numbers, the word رمضان, the crescent, lanterns, the frame and the progress bar; the background stays green. No all-green version, no second accent colour.
- Arabic-Indic digits only (٠١٢٣٤٥٦٧٨٩), equal-width boxes, zero drawn as a clear gold dot. Never Western digits in the counter.
- Fonts are self-hosted (Amiri, Cairo, Tajawal, Amiri Quran, Aref Ruqaa, Reem Kufi; OFL). No Google Fonts request, no new font without adding it to `CREDITS.md`.
- Check every change at phone and laptop width: text inside the frame with side margins, no overlap, no clipped logo, no empty hole in the layout.
- Reduced motion: every animation stops when the OS asks, and all content stays readable. New motion obeys this too.

## Voice and video

- One fixed voice: the Egyptian male voice used in the countdown, street and iftar videos. Don't swap it, don't add a second narrator, don't change it without his OK.
- Every spoken line appears on screen as text, in sync with the words.
- Background music is "Desert City" (Kevin MacLeod, CC BY 4.0), quietly under the voice, with the credit line at the end of the video and in the caption. Any other track must be free-licensed and listed in `CREDITS.md` before it ships.
- No third-party footage, song or voice in our videos. A reference reel is read for its format only; its clips, audio and words are never reused.
- Videos close on the logo end card with the link inside it, then the Facebook and TikTok buttons under the link.

## Religion and facts

- Official sources only: دار الإفتاء المصرية (Dar al-Ifta) and الأزهر الشريف (Al-Azhar). No news sites, no blogs, no fatwa of our own, no claim we can't source.
- Moon-dependent dates are announced, not predicted. Until Dar al-Ifta announces, the date is "تقديري" and the source is named. Never present an unconfirmed start day as fact; ask the audience instead.
- No folk etymology or weak narration dressed as fact. A hadith or a dua goes out only with a source and grade we can defend.
- Quran text is Tanzil Uthmani, stored unaltered with its notice. Never retype, edit or reorder it.

## Numbers

- Every number in a post matches the live counter at the moment it posts: never from memory, never from a fixed clock time. The counter drops one number a day at Cairo maghrib, computed for that date.
- Anything publishing within five minutes of maghrib is checked on the live page, not by a script.
- Wording is "باقي" ("باقي على رمضان ٥٧ يوم"), never "فضل".

## Posts and captions

- Every post points at the counter and one of its services, and at all four places: the site, the Facebook page, the Facebook group, TikTok `@ramadankarym`.
- Every caption ends with the arrow line 👇 then 🔗 https://ramadankarym.github.io/, then the hashtag set. Keep it short: Meta flags long captions with many tags, which is why the set went from 8 to 5 in December 2026.
- Nothing is published or posted without his explicit approval. Deliver the file and the caption, show a preview, and wait for his yes.

## Money

- Zero spend until the project earns. Free tools, free tiers and free licences only: no subscription, no paid API, no custom domain, no "small" upgrade.

## Privacy

- No accounts of our own, no sign-up forms, no payments, no uploads, no cookie beyond the cookie-free GoatCounter counter. Pi sign-in is the one exception and it is optional: it works inside Pi Browser only, Pi hands the site the visitor's Pi username and an app-local uid, and the site keeps them on the visitor's device. No access token is stored, no server of ours is involved, and signing in unlocks nothing. Video, audio, names and location stay on the visitor's device.

## The repo and the site

- The live site and this repo stay in sync. Nothing is changed live without landing here.
- `main` is protected by a ruleset: no force pushes and no deletions. Direct commits are still allowed, so the web editor and the automated commits keep working.
- Arabic and English stay in step: a new page or feature ships in Arabic and gets its `/en/` counterpart.
- `CREDITS.md` is updated with every asset added.
- Don't delete a page the site links to or Google has indexed; redirect instead.
