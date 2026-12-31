# Credits

## Music

- **"Desert City"** — Kevin MacLeod (incompetech.com)
  - Source: https://incompetech.com/music/royalty-free/mp3-royaltyfree/Desert%20City.mp3
  - License: Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
  - Files in this repo: `music-00.b64` ... `music-04.b64` (base64 text chunks of the MP3). Since Dec 2026 they are used only as the background track of the greeting-video maker (`tool.js`), which joins and decodes them when a video is created with music; the site's own music button was parked in `parked/music/`.

## Fonts

All fonts are self-hosted in this repo (files copied from Google Fonts) and licensed under the SIL Open Font License 1.1 (https://openfontlicense.org/):

- **Amiri**, **Cairo**, **Tajawal**: Arabic text (page and video).
- **Noto Naskh Arabic** (Bold): hadith and ayah text on the reel cards. Self-hosted twice: the variable font under `tools/episode-frames/fonts/NotoNaskhArabic/`, and the Bold cut the daily reel generator uses at `reel/assets/fonts/NotoNaskhArabic-Bold.ttf`. Source: https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic
- **Amiri Quran**: the Quran text on the mushaf page, self-hosted as `amiri-quran-ar.woff2`.
- **Aref Ruqaa** (bold) and **Reem Kufi** (variable 400-900): Arabic display faces for the greeting-card generator, self-hosted as `card-arefruqaa-bold.woff2` and `card-reemkufi.woff2`.
- **Plus Jakarta Sans** (variable 200-800, latin subset): Latin text of the Indonesian edition under `/id/`, self-hosted as `fonts/plusjakartasans/plus-jakarta-sans-latin.woff2` (licence: `fonts/plusjakartasans/OFL.txt`). «رمضان كريم» keeps Lalezar in the same pages.
- Source: https://fonts.google.com/ (license text in `OFL-fonts.txt`)

## Quran text

- **Tanzil Quran Text (Uthmani, Version 1.1)** — the written text in the Quran reader and the Ramadan days series
  - Source: https://tanzil.net/download/ (file `quran-uthmani.txt`)
  - Files in this repo: `muallem/quran/001.json` ... `114.json` (one file per surah, loaded on demand). How they were built and checked: `muallem/quran/README.md`.
  - The text is stored unaltered. The copyright notice below is reproduced in `muallem/quran/COPYRIGHT.txt` and in every data file (`notice` field), and is credited with a link to tanzil.net on the page itself.

```
Tanzil Quran Text (Uthmani, Version 1.1)
Copyright (C) 2007-2026 Tanzil Project
License: Creative Commons Attribution 3.0
This copy of the Quran text is carefully produced, highly
verified and continuously monitored by a group of specialists
at Tanzil Project.
TERMS OF USE:
- Permission is granted to copy and distribute verbatim copies
of this text, but CHANGING IT IS NOT ALLOWED.
- This Quran text can be used in any website or application,
provided that its source (Tanzil Project) is clearly indicated,
and a link is made to tanzil.net to enable users to keep
track of changes.
- This copyright notice shall be included in all verbatim copies
of the text, and shall be reproduced appropriately in all files
derived from or containing substantial portion of this text.
Please check updates at: http://tanzil.net/updates/
```

## Quran recitations

- **EveryAyah** (https://everyayah.com/) — the ayah-by-ayah recitations played on https://ramadankarym.github.io/muallem/
  - Reciters used: Mahmoud Khalil Al-Husary (teacher and mujawwad), Mohamed Siddiq El-Minshawi (teacher and mujawwad), Mustafa Ismail (murattal).
  - No audio is stored in this repo. The player streams each ayah from the archive, the reciter is named next to every recitation, and the rights belong to their owners. If a rights holder asks for a recitation to be removed, it is removed immediately.

## Adhkar text

- **«حصن المسلم من أذكار الكتاب والسنة»** — Sa'id bin Ali bin Wahf Al-Qahtani, chapter of morning and evening adhkar: the text on https://ramadankarym.github.io/adhkar/
  - The text is reproduced as it appears in the book, with vowel marks and the repeat counts, and the source is named at the bottom of the page. No changes are made to the wording.

## Prayer times

- The times on the homepage are computed on the visitor's device with the standard solar-position formulas (the same ones the open PrayTimes algorithm uses). No service is called at run time.
- City list and coordinates are bundled statically in `prayer-times.js`, sourced from **Open-Meteo geocoding** (https://open-meteo.com/en/docs/geocoding-api), which is built on **GeoNames** (https://www.geonames.org/), licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
- The times are approximate for the chosen calculation method, and the official announcement of the month comes from the religious authority in each country.

## Libraries

- **hls.js 1.5.17** — Apache License 2.0 (https://github.com/video-dev/hls.js/blob/master/LICENSE)
  - Self-hosted in this repo as `vendor/hls.min.js` (license text: `vendor/hls.js-LICENSE.txt`), copied unmodified from https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js. It is loaded from our own origin only when a visitor starts the Quran radio, because the station's stream is HLS. No request goes to a CDN. Nothing else on the site uses a third-party library.

## Radio

- **Holy Quran Radio from Cairo** (إذاعة القرآن الكريم من القاهرة): the live stream button on the page plays the station's own broadcast.
  - Official source: https://misrquran.gov.eg/
  - License: none is published on the official site, so none is claimed. This is source attribution only. Rights belong to their owners, and this site is not affiliated with the radio.
  - No audio from the radio is stored in this repo.

## Reel assets

- `reel/assets/bg_card.png` · `bg_card45.png` · `bg_end.png` · `bg_end45.png` — the reel card and end-card backgrounds (1080×1920 and 1080×1350), drawn in-house for this project. No third-party artwork.
- `reel/assets/rain.mp3` — a 60-second excerpt of «Gentle Rain 01» by DRAGON-STUDIO, downloaded from https://pixabay.com/sound-effects/nature-gentle-rain-01-437305/ under the Pixabay Content License (free for commercial use). The full 10-minute original is not in the repo.
- `reel/assets/signoff_ramadan_kareem.wav` — the project's own recording of «رمضان كريم» (Achird voice) from the approved 17 December reel. **Retired 1 January 2027:** no longer used in any reel ending. The sign-off is now recorded in the same continuous voice-over file as the body (`reel/rules/voice_rules.md`). Kept as a historical asset only.
- `reel/video-in-video/plate.png` — the clean card plate for the video-in-video template, drawn in-house.

## Brand type

- **Lalezar Regular** (Arabic and Latin WOFF2), by Borna Izadpanah. Self-hosted in `fonts/lalezar/`, under the SIL Open Font License 1.1. See the bundled `OFL.txt` and the [upstream source](https://github.com/BornaIz/Lalezar).

## Greeting card crescent

- `brand/assets/crescent/crescent.svg` is the previously rendered homepage hero crescent, selected as the reusable project asset.

## Terms of use for this site

Ramadan Kareem content (videos, images, designs and the countdown) is free to share and repost with credit to "Ramadan Kareem" and a link to ramadankarym.github.io. No claiming it as your own and no implied sponsorship or endorsement. Code and site are provided as is, without warranty. Full page: https://ramadankarym.github.io/terms/
