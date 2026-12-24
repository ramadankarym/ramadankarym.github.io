#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اختبارات البوابة — بتشتغل من غير أي باقة ومن غير numpy/PIL.

    python3 tools/gate-tests.py

كل حالة ليها النتيجة المتوقعة، ولو حاجة اختلفت الأمر بيرجع بكود غير صفري.
"""

import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("gate", HERE / "gate.py")
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


class Opts:
    gate_config = None
    pace_reference = None


CAPTION = "حديث اليوم\nرواه الترمذي ٧٤٧ — حسن\nباقي ٤٥ يوم على رمضان\n"

BASE = {
    "files": [{"kind": "video", "path": "reel.mp4"}],
    "counter": {"days": 45},
    "screen_text": ["رواه الترمذي ٧٤٧ — حسن"],
}

CASES = []
SKIPPED = []


def case(name, expected_ok, fn):
    CASES.append((name, expected_ok, fn, "bool", False))


def value_case(name, expected, fn, media=False):
    CASES.append((name, expected, fn, "value", media))


def needs_media(name, fn):
    """حالة محتاجة ffmpeg + numpy + PIL — بتتخطى بسببها لو مش موجودين."""



def with_voice(**voice):
    manifest = dict(BASE)
    manifest["voice"] = voice
    return manifest


# ---- أرقام الإسناد: الاختبار الإلزامي ----

case("فويس بيقول رقم الإسناد بالحروف = FAIL", False, lambda: gate.check_refnums(
    Path("."), with_voice(script="رواه الترمذي سبع مية سبعة وأربعين وقال حسن\nباقي ٤٥ يوم على رمضان"),
    CAPTION))

case("نفس الفويس من غير جملة الإسناد = PASS", True, lambda: gate.check_refnums(
    Path("."), with_voice(script="وقال حسن\nباقي ٤٥ يوم على رمضان"), CAPTION))

case("رقم إسناد معلن في allowed_numbers برضه FAIL", False, lambda: gate.check_refnums(
    Path("."), with_voice(script="رواه الترمذي سبع مية سبعة وأربعين",
                          allowed_numbers=[{"number": 747, "reason": "إسناد معلن"}]),
    CAPTION))

case("رقم معلن من غير سبب مكتوب = FAIL", False, lambda: gate.check_refnums(
    Path("."), with_voice(script="باقي ٤٥ يوم على رمضان", allowed_numbers=[747]), CAPTION))

case("رقم تاني معلن بسبب مكتوب = PASS", True, lambda: gate.check_refnums(
    Path("."), with_voice(script="باقي ٤٥ يوم على رمضان",
                          allowed_numbers=[{"number": 500, "reason": "سنة في العنوان"}]), CAPTION))

case("voice.lines بدل voice.script = PASS", True, lambda: gate.check_refnums(
    Path("."), with_voice(lines=[{"text": "باقي ٤٥ يوم على رمضان", "start": 0, "end": 2}]), CAPTION))

case("باقة من غير صوت = مش منطبق (مش FAIL)", True, lambda: gate.check_refnums(
    Path("."), {"files": [{"kind": "photo", "path": "x.jpg"}], "counter": {"days": 45}}, CAPTION))


# ---- الحروف الممنوعة ----

case("كابشن فيه ھ = FAIL", False, lambda: gate.check_charset(
    Path("."), {"voice": {"script": "وابعتھا"}}, "وابعتھا لأصحابك", Opts()))

case("كابشن بحرف ه = PASS", True, lambda: gate.check_charset(
    Path("."), {"voice": {"script": "وابعتها"}}, "وابعتها لأصحابك", Opts()))

case("حرف ک في النص المنطوق = FAIL", False, lambda: gate.check_charset(
    Path("."), {"voice": {"script": "کتاب"}}, "كتاب", Opts()))


# ---- التشكيل جوه الاقتباس (بند ٤٤) ----

class CaptionOpts:
    follow_word = "تابعونا"
    pace_reference = None
    gate_config = None


def _tashkeel_reported(manifest, caption):
    r = gate.check_caption(Path("."), manifest, caption, CaptionOpts())
    return any("تشكيل في كلامنا" in d for d in r.details)


# الاقتباس مش مطابق حرفيًا لـquoted_text (كسرة زيادة) — لازم يتعرف إنه اقتباس
case("تشكيل جوه «» مش مطابق لـquoted_text = مش بيتحسب تشكيل", False, lambda: _tashkeel_reported(
    {"quoted_text": ["الِاثْنَيْنِ"]},
    "قال ﷺ: «الاثْنَيْنِ»\nتابعونا #رمضان\nhttps://ramadankarym.github.io/\n"
    "كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal"))

# ونفس الكلام من غير أقواس = تشكيل في كلامنا
case("تشكيل بره الاقتباس = بيتحسب", True, lambda: _tashkeel_reported(
    {"quoted_text": []},
    "قال ﷺ الاثْنَيْنِ\nتابعونا #رمضان\nhttps://ramadankarym.github.io/\n"
    "كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal"))


# ---- اللوجو: مش بيتخطى في صمت ----

def _logo_fails_without_template():
    r = gate.check_logo(Path("."), {"files": [{"kind": "image", "path": "x.jpg"}]}, Opts())
    return r.ok is False and r.fatal is True


def _logo_na_without_media():
    r = gate.check_logo(Path("."), {"files": []}, Opts())
    return r.ok is True and r.fatal is False


case("باقة فيها صورة واللوجو المرجعي ناقص = FAIL (مش تحذير)", True, _logo_fails_without_template)
case("باقة من غير وسائط = فحص اللوجو مش منطبق", True, _logo_na_without_media)


# ---- اللوجو المرجعي مثبّت ببصمة (بند ٥٧) ----

def _logo_wrong_template():
    pkg = Path(tempfile.mkdtemp(prefix="gate_logo_"))
    (pkg / "assets").mkdir()
    (pkg / "assets" / "logo_template.png").write_bytes(b"not the approved logo")
    manifest = {"files": [{"kind": "image", "path": "card.png"}],
                "visuals": {"logo_template": "assets/logo_template.png"}}
    return gate.check_logo(pkg, manifest, Opts())


case("اللوجو المرجعي ببصمة مختلفة = FAIL", False, lambda: _logo_wrong_template().ok)
value_case("رسالة الفشل بتقول إن المرجع اتغيّر", True,
           lambda: any("بصمته مختلفة عن المعتمدة" in d for d in _logo_wrong_template().details))


# ---- الإعلان بيمشي في كل الفحوصات (check_numbers) ----

_NUM_CAP = "باقي ٤٥ يوم على رمضان\nكلمة واحدة ترجعك\n"
_NUM_BASE = {"counter": {"days": 45, "publish_at": "2026-12-24T19:00:00+02:00"}, "voice": {}}


def _spelled_blocked(voice):
    manifest = dict(_NUM_BASE)
    manifest["voice"] = voice
    r = gate.check_numbers(Path("."), manifest, _NUM_CAP)
    return any("أرقام مكتوبة بالحروف" in d for d in r.details)


case("«واحدة» معلنة بسبب = مش مخالفة", False,
     lambda: _spelled_blocked({"allowed_numbers": [{"number": 1, "reason": "كلمة عدد في جملة عادية — مراجَعة"}]}))
case("«واحدة» من غير إعلان = مخالفة", True, lambda: _spelled_blocked({}))
case("«واحدة» معلنة من غير سبب = مخالفة", True, lambda: _spelled_blocked({"allowed_numbers": [1]}))


# ---- كشف القطع (بندان ٤٣ و٤٥) وفحص الوقفة (بند ٤٩) ----

import shutil
import subprocess
import tempfile

MEDIA_READY = True
MEDIA_REASON = ""
try:
    import numpy  # noqa: F401
    from PIL import Image, ImageDraw  # noqa: F401
    if not shutil.which("ffmpeg"):
        MEDIA_READY, MEDIA_REASON = False, "ffmpeg مش موجود"
except Exception as exc:  # noqa: BLE001
    MEDIA_READY, MEDIA_REASON = False, f"numpy/PIL مش موجودين ({exc})"

# أزواج ألوان بنفس الإضاءة الرمادية وبفرق RGB كبير — الرمادي القديم مش بيشوفها
_CUT_PAIRS = [
    ((130, 220, 170), (170, 220, 70)),
    ((100, 180, 170), (230, 140, 40)),
    ((200, 90, 200), (90, 200, 120)),
    ((240, 140, 90), (90, 160, 240)),
    ((160, 120, 220), (220, 190, 90)),
    ((120, 200, 200), (230, 130, 130)),
    ((210, 210, 90), (90, 210, 170)),
]
_CUT_VIDEO = None


def cuts_video():
    """فيديو ٧ كروت، كل كارت ١.٦ ث، وفي كارت ٣ فلاش فريم واحد."""
    global _CUT_VIDEO
    if _CUT_VIDEO:
        return _CUT_VIDEO
    from PIL import Image, ImageDraw
    w, h = 360, 640
    tmp = Path(tempfile.mkdtemp(prefix="gate_cuts_"))
    idx = 0
    for s in range(7):
        a, b = _CUT_PAIRS[s]
        img = Image.new("RGB", (w, h), (10, 31, 24))
        d = ImageDraw.Draw(img)
        d.rounded_rectangle([40, 180, w - 40, 460], radius=18, outline=(228, 199, 131), width=2)
        for line in range(6):
            y = 220 + line * 36
            d.rectangle([60, y, 60 + 120 + ((s * 31 + line * 17) % 110), y + 18],
                        fill=(a if line % 2 == 0 else b))
        for f in range(16):
            frame = img
            if s == 3 and f == 8:  # فلاش فريم واحد
                frame = Image.new("RGB", (w, h), (250, 250, 250))
            frame.save(tmp / f"f{idx:05d}.png")
            idx += 1
    out = tmp / "cuts.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-framerate", "10",
         "-i", str(tmp / "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", str(out)],
        check=True)
    _CUT_VIDEO = str(out)
    return _CUT_VIDEO


value_case("كشف القطع: ٧ كروت = ٦ قطع (بند ٤٣)", 6,
           lambda: len(gate.detect_cuts(cuts_video())[0]), media=True)
value_case("كشف القطع: الفلاش مش قطع (بند ٤٥)", [],
           lambda: [c for c in gate.detect_cuts(cuts_video())[0] if 5.45 <= c <= 5.75], media=True)


def _pace_with(avg_pause, wps_words=45, speech=30.0):
    """بيحقن قياس السرعة عشان نختبر حكم الوقفة من غير فيديو حقيقي."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_pace_"))
    (pkg / "x.mp4").write_bytes(b"0")
    original = gate.measure_pace
    gate.measure_pace = lambda *a, **k: {
        "speech": speech, "duration": speech + 4, "pauses": 4,
        "avg_pause": avg_pause, "longest_pause": max(avg_pause, 0.6), "bed_mean_db": -40.0,
    }
    try:
        manifest = {
            "files": [{"kind": "video", "path": "x.mp4"}],
            "voice": {"script": " ".join(["كلمة"] * wps_words)},
        }
        return gate.check_pace(pkg, manifest, Opts())
    finally:
        gate.measure_pace = original


case("وقفة ٠.٤٤ برّه المرجع = تحذير مش رفض (بند ٤٩)", True, lambda: _pace_with(0.44).ok)
case("pace = ١.٩٢ بالظبط = FAIL (السقف مرفوض)", False,
     lambda: _pace_with(0.8, wps_words=48, speech=25.0).ok)
case("pace = ١.٩١٩ = PASS (تحت السقف)", True,
     lambda: _pace_with(0.8, wps_words=1919, speech=1000.0).ok)
case("pace = ١.٦٢ بالظبط = PASS (الحد الأدنى داخل النطاق)", True,
     lambda: _pace_with(0.8, wps_words=162, speech=100.0).ok)
case("سرعة ٢.٥ أسرع من المرجع = FAIL", False, lambda: _pace_with(0.8, wps_words=75, speech=30.0).ok)


# ---- فك الأرقام المكتوبة بالحروف ----

def _spelled():
    got = gate.spelled_numbers("سبع مية سبعة وأربعين")
    return bool(got) and got[0][0] == 747


def _spelled_big():
    got = gate.spelled_numbers("ستة آلاف تلتمية تسعة وتمانين")
    return bool(got) and got[0][0] == 6389


case("فك «سبع مية سبعة وأربعين» = ٧٤٧", True, _spelled)
case("فك «ستة آلاف تلتمية تسعة وتمانين» = ٦٣٨٩", True, _spelled_big)


def main():
    failed = 0
    for name, expected, fn, kind, media in CASES:
        if media and not MEDIA_READY:
            print(f"• {name} — اتخطت: {MEDIA_REASON}")
            SKIPPED.append(name)
            continue
        try:
            result = fn()
        except Exception as exc:  # noqa: BLE001
            print(f"✗ {name} — استثناء: {exc}")
            failed += 1
            continue
        if kind == "value":
            ok = (result == expected)
            print(f"{'✓' if ok else '✗'} {name} — النتيجة {result} (المتوقع {expected})")
            if not ok:
                failed += 1
            continue
        ok = result.ok if hasattr(result, "ok") else bool(result)
        mark = "✓" if ok == expected else "✗"
        print(f"{mark} {name} — {'PASS' if ok else 'FAIL'} (المتوقع {'PASS' if expected else 'FAIL'})")
        if ok != expected:
            failed += 1
            for detail in getattr(result, "details", []) or []:
                print(f"     • {detail}")
    print()
    if failed:
        print(f"{failed} حالة مختلفة عن المتوقع")
        return 1
    print(f"كل الحالات ({len(CASES)}) زي المتوقع")
    return 0


if __name__ == "__main__":
    sys.exit(main())
