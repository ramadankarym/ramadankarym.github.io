# Credits

## Music

- **"Desert City"** — Kevin MacLeod (incompetech.com)
  - Source: https://incompetech.com/music/royalty-free/mp3-royaltyfree/Desert%20City.mp3
  - License: Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
  - Files in this repo: `music-00.b64` ... `music-04.b64` (base64 text chunks of the MP3; the page joins and decodes them on first play)

## Fonts

All fonts are self-hosted in this repo (files copied from Google Fonts) and licensed under the SIL Open Font License 1.1 (https://openfontlicense.org/):

- **Amiri**, **Cairo**, **Tajawal**: Arabic text (page and video).
- **Amiri Quran**: the Quran text on the mushaf page, self-hosted as `amiri-quran-ar.woff2`.
- **Aref Ruqaa** (bold) and **Reem Kufi** (variable 400-900): Arabic display faces for the greeting-card generator, self-hosted as `card-arefruqaa-bold.woff2` and `card-reemkufi.woff2`.
- Source: https://fonts.google.com/ (license text in `OFL-fonts.txt`)

## Quran text

- **Tanzil Quran Text (Uthmani, Version 1.1)** — the written text on https://ramadankarym.github.io/muallem/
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

## Radio

- **Holy Quran Radio from Cairo** (إذاعة القرآن الكريم من القاهرة): the live stream button on the page plays the station's own broadcast.
  - Official source: https://misrquran.gov.eg/
  - License: none is published on the official site, so none is claimed. This is source attribution only. Rights belong to their owners, and this site is not affiliated with the radio.
  - No audio from the radio is stored in this repo.

## Terms of use for this site

Ramadan Kareem content (videos, images, designs and the countdown) is free to share and repost with credit to "Ramadan Kareem" and a link to ramadankarym.github.io. No claiming it as your own and no implied sponsorship or endorsement. Code and site are provided as is, without warranty. Full page: https://ramadankarym.github.io/terms/
