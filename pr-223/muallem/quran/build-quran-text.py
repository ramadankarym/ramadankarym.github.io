#!/usr/bin/env python3
"""Build the per-surah Quran text files used by /muallem/.

Source: Tanzil Quran Text (Uthmani, Version 1.1), https://tanzil.net/download/
        file "quran-uthmani.txt" (format: surah|ayah|text, one ayah per line).
        License: Creative Commons Attribution 3.0. See COPYRIGHT.txt.

Run:
    python3 build-quran-text.py quran-uthmani.txt

What it does:
  * splits every surah's first ayah into the basmala (stored once as "b") and
    the first ayah proper, so the page can show the basmala as a heading;
  * writes quran/001.json ... quran/114.json;
  * verifies the result: every file is read back and reassembled, and the
    reassembly must equal the source file line for line. Nothing in the text
    is altered, added or dropped.

Data shape: {"n":<surah>,"b":<basmala>,"a":[<ayah 1>, ...]}
  "b" is omitted for al-Fatiha (its basmala IS ayah 1) and at-Tawbah (no basmala).
"""
import hashlib
import json
import os
import re
import sys

EXPECTED_AYAT = 6236

# The copyright notice that has to travel with the text. Taken from COPYRIGHT.txt
# (the block shipped with the Tanzil file) and reproduced in every data file.
def notice():
    here = os.path.dirname(os.path.abspath(__file__))
    lines = []
    for raw in open(os.path.join(here, "COPYRIGHT.txt"), encoding="utf-8"):
        line = raw.rstrip("\n")
        if line.startswith("#"):
            line = line[1:].strip()
        if not line or set(line) <= set("="):
            continue
        if line.upper().startswith("PLEASE DO NOT REMOVE"):
            continue
        lines.append(line)
    return "\n".join(lines)


def parse(path):
    ayat = {}
    order = []
    for raw in open(path, encoding="utf-8"):
        m = re.match(r"^(\d+)\|(\d+)\|(.*)$", raw.rstrip("\n"))
        if not m:
            continue  # trailing copyright block and blank lines
        s, a, text = int(m.group(1)), int(m.group(2)), m.group(3)
        ayat[(s, a)] = text
        order.append((s, a))
    return ayat, order


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    raw_bytes = open(src, "rb").read()
    print("source:", src)
    print("sha256:", hashlib.sha256(raw_bytes).hexdigest())

    ayat, order = parse(src)
    if len(ayat) != EXPECTED_AYAT:
        sys.exit("expected %d ayat, parsed %d" % (EXPECTED_AYAT, len(ayat)))
    counts = {}
    for (s, a) in ayat:
        counts[s] = max(counts.get(s, 0), a)
    if sorted(counts) != list(range(1, 115)):
        sys.exit("expected 114 surahs, got %d" % len(counts))

    out_dir = os.path.dirname(os.path.abspath(__file__))
    NOTICE = notice()
    data = {}
    for s in range(1, 115):
        n = counts[s]
        texts = [ayat[(s, a)] for a in range(1, n + 1)]
        entry = {"n": s,
                 "src": "Tanzil Quran Text (Uthmani) v1.1 \u2014 https://tanzil.net/ \u2014 CC BY 3.0",
                 "notice": NOTICE}
        if s not in (1, 9):
            first = texts[0]
            marker = "\u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650"  # ٱلرَّحِيمِ
            cut = first.find(marker)
            if cut < 0:
                sys.exit("surah %d: no basmala found in ayah 1" % s)
            cut += len(marker)
            entry["b"] = first[:cut]
            texts[0] = first[cut:].strip()
            if not texts[0]:
                sys.exit("surah %d: ayah 1 is empty after the basmala" % s)
        entry["a"] = texts
        data[s] = entry
        with open(os.path.join(out_dir, "%03d.json" % s), "w", encoding="utf-8") as fh:
            json.dump(entry, fh, ensure_ascii=False, separators=(",", ":"))
            fh.write("\n")

    # verify: reassemble and compare with the source, ayah by ayah
    bad = 0
    for s in range(1, 115):
        back = json.load(open(os.path.join(out_dir, "%03d.json" % s), encoding="utf-8"))
        if back["n"] != s or len(back["a"]) != counts[s]:
            sys.exit("surah %d: shape mismatch" % s)
        for a in range(1, counts[s] + 1):
            got = back["a"][a - 1]
            want = ayat[(s, a)]
            if a == 1 and "b" in back:
                got = back["b"] + " " + got
            if got != want:
                bad += 1
                if bad < 6:
                    print("MISMATCH %d:%d\n  want %r\n  got  %r" % (s, a, want, got))
    if bad:
        sys.exit("%d ayat did not reassemble" % bad)

    total = sum(len(v["a"]) for v in data.values())
    size = sum(os.path.getsize(os.path.join(out_dir, "%03d.json" % s)) for s in range(1, 115))
    print("wrote 114 files, %d ayat, %.1f KB" % (total, size / 1024.0))
    print("all 114 surahs reassemble to the source exactly")


if __name__ == "__main__":
    main()
