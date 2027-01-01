# -*- coding: utf-8 -*-
"""اختبارات حارس العدّاد في مولّد الأغلفة.

الحارس اتولد من غلطة حقيقية (١ يناير ٢٠٢٧): عيّنة اتعملت بـ"٣٦" لوحدها فطلعت
من غير «باقي» و«يوم». وأول نسخة من الحارس كانت بتتأكد من الكلمتين بس، فـ
«باقي يوم» و«باقي يومين» كانوا بيعدّوا ويطلّعوا أربع أغلفة من غير أي رقم.
الاختبار ده بيثبّت الحالتين: الكلمتين **و** رقم، وبيتشغّل في preflight.

    python3 tools/covers/mk_cover_band_selftest.py
"""
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GEN = HERE / "mk_cover_band.py"
GOOD = ["قبل المغرب", "الحارة كلها بتقوم", "فوأنيس وتمر، من إيد لإيد", "صحيح مسلم"]
ON = "على رمضان ٢٠٢٧"

# أي عدّاد من دول لازم يترفض: ناقص «باقي» أو ناقص «يوم» أو ناقص الرقم نفسه.
BAD = ["٣٦", "باقي ٣٦", "٣٦ يوم", "باقي يوم", "باقي يومين", ""]
# ودول عدّادين سليمين شكلهم مختلف — لازم يعدّوا.
OK = ["باقي ٣٦ يوم", "باقي ٣٦ يومًا", "باقي ٣٦ يوم على رمضان"]

fail = 0


def run(num, out):
    return subprocess.run(
        [sys.executable, str(GEN), *GOOD, num, ON, str(out)],
        capture_output=True, text=True)


with tempfile.TemporaryDirectory(prefix="cover_selftest_") as tmp:
    for i, num in enumerate(BAD):
        r = run(num, Path(tmp) / f"bad{i}")
        made = list(Path(tmp).glob(f"bad{i}*.png"))
        if r.returncode == 0:
            print(f"✗ عدّاد مرفوض عدّى: {num!r}")
            fail = 1
        elif made:
            print(f"✗ عدّاد مرفوض طلّع ملفات: {num!r} -> {[p.name for p in made]}")
            fail = 1
        else:
            print(f"✓ مرفوض: {num!r}")

    for i, num in enumerate(OK):
        r = run(num, Path(tmp) / f"ok{i}")
        made = sorted(p.name for p in Path(tmp).glob(f"ok{i}*.png"))
        want = sorted(f"ok{i}_{s}.png" for s in
                      ("1280x720", "1080x1920", "1080x1350", "1080x1080"))
        if r.returncode != 0:
            print(f"✗ عدّاد سليم اترفض: {num!r} — {r.stderr.strip()[:120]}")
            fail = 1
        elif made != want:
            print(f"✗ عدّاد سليم ما طلّعش الأربع مقاسات: {num!r} -> {made}")
            fail = 1
        else:
            print(f"✓ عدّاد سليم وطلّع الأربع مقاسات: {num!r}")

if fail:
    print("mk_cover_band self-test: FAIL")
    raise SystemExit(1)
print("mk_cover_band self-test: PASS")
