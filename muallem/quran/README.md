# Quran text data for /muallem/

One JSON file per surah, loaded by `../index.html` on demand when the reader opens a surah.

## Where the text comes from

- Source: **Tanzil Quran Text (Uthmani, Version 1.1)** — https://tanzil.net/download/
- File: `quran-uthmani.txt` (lines of `surah|ayah|text`)
- SHA-256 of the file this data was built from: `bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8`
- License: Creative Commons Attribution 3.0. The full copyright notice is in `COPYRIGHT.txt` in this folder and is reproduced in full inside every data file as the `notice` field, so a copy of any single file carries it. The text itself is not changed.

## Shape

```json
{"n":2,"src":"…","notice":"…","b":"بِسْمِ ٱللَّهِ …","a":["الٓمٓ","ذَٰلِكَ ٱلْكِتَٰبُ …"]}
```

- `n` — surah number
- `src`, `notice` — the source and the full Tanzil copyright notice (see `COPYRIGHT.txt`)
- `a` — the ayat, in order, exactly as in the source
- `b` — the basmala, present only where the source puts it at the start of the first ayah (all surahs except al-Fatiha, where the basmala is ayah 1 itself, and at-Tawbah, which has none)

`b` plus a single space plus `a[0]` is the source's first line, character for character. The page shows `b` as a heading above the text; nothing is added, dropped or reordered.

## Rebuilding

```sh
curl -O https://tanzil.net/pub/download/index.php?quranType=uthmani\&outType=txt-2\&agree=true
mv index.php* quran-uthmani.txt
python3 build-quran-text.py quran-uthmani.txt
```

The script refuses to write anything unless it parses 6236 ayat across 114 surahs, and it re-reads every file it wrote, reassembles the text and compares it with the source line by line. It printed `all 114 surahs reassemble to the source exactly` for the files in this folder.

## How the text was checked

The whole text was compared, ayah by ayah, against a second independent source: the King Fahd Complex Uthmani text served by the Quran.com API (`https://api.quran.com/api/v4/quran/verses/uthmani`), 6236 verses.

Result: after removing two editorial conventions, **all 6236 ayat agree on every letter and every diacritic, with 0 mismatches**. The conventions are:

- the King Fahd text additionally carries the waqf (pause) signs ۖ ۗ ۘ ۙ ۚ ۛ ۜ and the sajda sign ۩, and the rub-el-hizb mark ۞;
- it writes the superscript alef in ٱلرَّحْمَـٰنِ over a tatweel (U+0640) instead of on its own.

Both are orthographic/punctuation conventions of that edition, not differences in the words or the harakat.

## How these files were committed

The 114 files in this folder were built and committed by the one-off workflow
`.github/workflows/quran-text.yml` (Actions → "build quran text data" → Run workflow).
It downloads `quran-uthmani.txt`, checks its SHA-256 against the value above, runs
`build-quran-text.py`, and commits the result, so the files in this folder are the
script's output for exactly that source file.
