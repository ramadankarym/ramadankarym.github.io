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


def case(name, expected_ok, fn):
    CASES.append((name, expected_ok, fn))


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
    for name, expected, fn in CASES:
        try:
            result = fn()
            ok = result.ok if hasattr(result, "ok") else bool(result)
        except Exception as exc:  # noqa: BLE001
            print(f"✗ {name} — استثناء: {exc}")
            failed += 1
            continue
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
