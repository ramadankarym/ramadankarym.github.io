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



def _vision_fail_closed():
    """البوابة ممنوع تعدّي وهي مش قادرة تفحص.

    نحاكي: الموديل موجود في الريبو (الفحص متوقّع) وonnxruntime مش مثبت.
    لازم check_props ترجع أحمر — مش «مش منطبق» ومش أخضر.
    """
    import builtins
    import json
    import os
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "spec.json").write_text(
        json.dumps([{"key": "a", "time_of_day": "maghrib",
                     "props": ["table"], "drinks": []}], ensure_ascii=False),
        encoding="utf-8")
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    real_import = builtins.__import__

    def fake_import(name, *a, **k):
        if name == "onnxruntime":
            raise ImportError("محاكاة: onnxruntime مش مثبت")
        return real_import(name, *a, **k)

    saved = {k: os.environ.pop(k, None) for k in
             ("AZURE_VISION_ENDPOINT", "AZURE_VISION_KEY", "AZURE_VISION_KEY_FILE",
              "YOLO_ONNX_PATH", "VISION_PROVIDER")}
    os.environ["VISION_PROVIDER"] = "yolo"
    builtins.__import__ = fake_import
    try:
        res = gate.check_props(tmp, {})
    finally:
        builtins.__import__ = real_import
        for k, v in saved.items():
            if v is not None:
                os.environ[k] = v
    return res.ok


case("الرؤية: onnxruntime ناقص = فشل مغلق (مش تعدية)", False, _vision_fail_closed)


def _vision_default_fail_closed():
    """الافتراضي «افحص»: من غير VISION_PROVIDER، والموديل موجود، والمكتبة ناقصة → أحمر."""
    import builtins
    import json
    import os
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "spec.json").write_text(
        json.dumps([{"key": "a", "time_of_day": "maghrib",
                     "props": ["table"], "drinks": []}], ensure_ascii=False),
        encoding="utf-8")
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    real_import = builtins.__import__

    def fake_import(name, *a, **k):
        if name == "onnxruntime":
            raise ImportError("محاكاة: onnxruntime مش مثبت")
        return real_import(name, *a, **k)

    saved = {k: os.environ.pop(k, None) for k in
             ("AZURE_VISION_ENDPOINT", "AZURE_VISION_KEY", "AZURE_VISION_KEY_FILE",
              "YOLO_ONNX_PATH", "VISION_PROVIDER")}
    builtins.__import__ = fake_import
    try:
        res = gate.check_props(tmp, {})
    finally:
        builtins.__import__ = real_import
        for k, v in saved.items():
            if v is not None:
                os.environ[k] = v
    return res.ok


def _timeofday_closed_vocab():
    """وقت برّه القايمة المقفولة = أحمر، مش «مش منطبق»."""
    import json
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "spec.json").write_text(
        json.dumps([{"key": "a", "time_of_day": "magrib"}], ensure_ascii=False),
        encoding="utf-8")
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    return gate.check_timeofday(tmp, {}).ok


def _no_spec_is_red():
    """باقة بتعلن سلايدات ومن غير spec.json = أحمر (props + وقت اليوم)."""
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    m = {"assets": {"slides": True}, "files": [{"path": "a.png"}]}
    return gate.check_props(tmp, m).ok or gate.check_timeofday(tmp, m).ok


def _image_without_verdict_is_red():
    """باقة مش سلايدات: صورة من غير حكم props في المكتبة = أحمر، مش تحذير."""
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    m = {"assets": {"slides": False}, "files": [{"path": "a.png"}]}
    saved = gate.image_library
    gate.image_library = lambda: {}
    try:
        return gate.check_props(tmp, m).ok
    finally:
        gate.image_library = saved


def _image_with_clean_verdict_passes():
    """نفس الباقة لما الصورة لها حكم clean مسجّل → أخضر."""
    import hashlib
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    m = {"assets": {"slides": False}, "files": [{"path": "a.png"}]}
    h = hashlib.sha256(b"not-a-real-image").hexdigest()
    saved = gate.image_library
    gate.image_library = lambda: {h: {"props": {"verdict": "clean"}}}
    try:
        return gate.check_props(tmp, m).ok
    finally:
        gate.image_library = saved


case("الرؤية: الافتراضي (من غير VISION_PROVIDER) والمكتبة ناقصة = فشل مغلق", False,
     _vision_default_fail_closed)
case("وقت اليوم: قيمة برّه القايمة المقفولة = FAIL", False, _timeofday_closed_vocab)
case("باقة سلايدات من غير spec.json = FAIL (مفيش فحص على العمياني)", False, _no_spec_is_red)

def _empty_spec_is_red():
    """spec.json فاضي = أحمر (ملف فاضي مش تهرّب)."""
    import json
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    (tmp / "spec.json").write_text("[]", encoding="utf-8")
    (tmp / "a.png").write_bytes(b"not-a-real-image")
    m = {"assets": {"slides": True}, "files": [{"path": "a.png"}]}
    return gate.check_props(tmp, m).ok or gate.check_timeofday(tmp, m).ok


def _spec_count_mismatch_is_red():
    """الـspec معلن ٥ سلايدات والباقة فيها ٢ صور = أحمر."""
    import json
    import tempfile
    tmp = Path(tempfile.mkdtemp())
    for i in range(2):
        (tmp / f"a{i}.png").write_bytes(b"not-a-real-image" + bytes([i]))
    items = [{"key": f"a{i}", "time_of_day": "maghrib",
              "props": ["table"], "drinks": []} for i in range(5)]
    (tmp / "spec.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
    m = {"assets": {"slides": True}, "files": [{"path": "a0.png"}, {"path": "a1.png"}]}
    return gate.check_props(tmp, m).ok


case("spec.json فاضي = FAIL (ملف فاضي مش تهرّب)", False, _empty_spec_is_red)
case("عدد السلايدات المعلنة ≠ عدد الصور = FAIL", False, _spec_count_mismatch_is_red)
case("صورة من غير حكم props في المكتبة = FAIL (مش تحذير)", False, _image_without_verdict_is_red)
case("صورة لها حكم clean مسجّل = PASS", True, _image_with_clean_verdict_passes)


def with_voice(**voice):
    manifest = dict(BASE)
    manifest["voice"] = voice
    return manifest


# ---- حتمية القياس: نفس الملف لازم يدّي نفس الرقم، والخوارزمية مكتوبة ----

value_case("خوارزمية القياس موصوفة بثوابتها (تغيير صامت = فشل)",
           "pace-v1 · PCM ١٦ كيلو أحادي · فريم ٢٠ مللي · عتبة النطق = أرضية (شريحة ١٠٪) + ١٥ dB · تجميع فجوات ١٢٠ مللي",
           lambda: gate.pace_algo_line())


def _pace_same_twice():
    """نفس الملف مرتين = نفس الرقم بالظبط، وكل مدخلات القياس موجودة في الناتج."""
    a = gate.measure_pace(_voice_fixture())
    b = gate.measure_pace(_voice_fixture())
    keys = ("speech", "pauses", "duration", "avg_pause", "longest_pause")
    if any(a.get(k) != b.get(k) for k in keys):
        return False
    # المدخلات اللي بيتحاسب عليها الرقم لازم تبقى مطبوعة مش مخفية
    for k in ("speech", "duration", "pauses"):
        if k not in a:
            return False
    return True


value_case("القياس حتمي: نفس الملف مرتين = نفس الرقم", True, _pace_same_twice, media=True)
# ---- مولّد السجل (ledger): فشل بيفتح بند، نجاح بيقفله، والتشغيل مرتين مش بيكرر ----

def _ledger_roundtrip():
    import tempfile, json as _json
    from pathlib import Path as _P
    tmp = _P(tempfile.mkdtemp())
    log = tmp / "ERROR-LOG.md"
    log.write_text("# سجل\n\n## ١ — ٢٠٢٦-١٢-٢٢ — بند يدوي قديم\n- **الفحص:** يدوي.\n- **كود الفحص:** —\n- **الحالة:** مفتوح.\n", encoding="utf-8")
    state_path = tmp / "state.json"

    fail = [gate.Result("logo", "لوجو واحد في كل فريم", False, ["لوجو ناقص في الفريم ٣"])]
    ok = [gate.Result("logo", "لوجو واحد في كل فريم", True, ["اتفحص ١١٩ فريم"])]
    now = gate.datetime(2026, 12, 30, 9, 0, tzinfo=gate.CAIRO)

    st = gate.ledger_load(state_path)
    gate.ledger_update(st, fail, "pkg-a", now)
    text1, ch1 = gate.ledger_apply_to_log(log, st)
    if not ch1 or "لوجو واحد في كل فريم" not in text1:
        return False
    log.write_text(text1, encoding="utf-8")
    # التشغيل التاني بنفس الحالة: مفيش بند جديد
    text1b, ch1b = gate.ledger_apply_to_log(log, st)
    if ch1b or text1b != text1:
        return False
    # نجاح بعد فشل: البند بيتقفل
    gate.ledger_update(st, ok, "pkg-b", now)
    log.write_text(text1b, encoding="utf-8")
    text2, ch2 = gate.ledger_apply_to_log(log, st)
    if "اتصلح" not in text2 or "مفتوح — الفحص واقف" in text2:
        return False
    # البند اليدوي ما اتلمسش
    if "بند يدوي قديم" not in text2:
        return False
    # عدد البنود المولّدة = ١ بس
    if text2.count("(تلقائي: `logo`)") != 1:
        return False
    return True


case("السجل: فشل بيفتح بند · نجاح بيقفله · مش بيتكرر · اليدوي ما اتلمسش", True, _ledger_roundtrip)

def _ledger_preserves_handwritten_body():
    import tempfile
    from pathlib import Path as _P
    tmp = _P(tempfile.mkdtemp())
    log = tmp / "ERROR-LOG.md"
    log.write_text(
        "# سجل\n\n## ١ — ٢٠٢٦-١٢-٢٢ — لوجو متراكب\n"
        "- **السبب الجذري:** التكوين حط لوجو زيادة.\n"
        "- **القاعدة:** لوجو واحد بس في كل فريم.\n"
        "- **كود الفحص:** logo\n"
        "- **الحالة:** اتصلح — الفحص والاختبار في `main`.\n",
        encoding="utf-8")
    st = {"codes": {"logo": {"title": "لوجو واحد في كل فريم", "area": "محتوى", "status": "fail",
                             "last_fail": "2026-12-30", "last_fail_package": "pkg-x",
                             "last_fail_detail": "لوجو ناقص"}}}
    text, ch = gate.ledger_apply_to_log(log, st)
    if not ch:
        return False
    if "التكوين حط لوجو زيادة" not in text:
        return False
    if "لوجو واحد بس في كل فريم" not in text:
        return False
    if "مفتوح — رجع في" not in text:
        return False
    return text.count("## ١") == 1


case("السجل: بند مكتوب بإيد بيتفتح تاني لما الفحص يرجع يقع — ونصه بيفضل زي ما هو", True, _ledger_preserves_handwritten_body)

def _ledger_multi_item_same_code():
    """الكود الواحد حارس على أكتر من بند: الفحص يقع ⇒ كلهم يتفتحوا، مش أول واحد بس."""
    import tempfile
    from pathlib import Path as _P
    tmp = _P(tempfile.mkdtemp())
    log = tmp / "ERROR-LOG.md"
    log.write_text(
        "# سجل\n\n"
        "## ١ — ٢٠٢٦-١٢-٢٢ — لوجو متراكب\n- **كود الفحص:** logo\n- **الحالة:** اتصلح.\n\n"
        "## ٢ — ٢٠٢٦-١٢-٢٢ — لوجو مكرر في كارت الختام\n- **كود الفحص:** logo\n- **الحالة:** اتصلح.\n",
        encoding="utf-8")
    st = {"codes": {"logo": {"title": "لوجو واحد في كل فريم", "area": "محتوى", "status": "fail",
                             "last_fail": "2026-12-30", "last_fail_package": "pkg-x"}}}
    text, ch = gate.ledger_apply_to_log(log, st)
    return text.count("مفتوح — رجع في") == 2


case("السجل: الفحص الواقع بيفتح كل بنوده (مش أول واحد بس)", True, _ledger_multi_item_same_code)


def _ledger_one_way_rule():
    """الفحص واقع والبند «اتصلح» = تناقض ⇒ الـcheck بيفشل. فحص عدّى وبنده مفتوح = عادي."""
    log = ("## ١ — ٢٠٢٦-١٢-٢٢ — لوجو\n- **كود الفحص:** logo\n- **الحالة:** اتصلح — الفحص في main.\n\n"
           "## ٢ — ٢٠٢٦-١٢-٢٢ — كابشن\n- **كود الفحص:** caption\n- **الحالة:** مفتوح.\n\n"
           "## ٣ — ٢٠٢٦-١٢-٢٢ — سينك\n- **كود الفحص:** sync\n- **الحالة:** مفتوح.\n")
    results = [gate.Result("logo", "لوجو واحد", False, ["x"]),
               gate.Result("caption", "كابشن", True, ["ok"]),
               gate.Result("sync", "تزامن", False, ["x"])]
    problems = gate.ledger_check_problems(results, log)
    # logo: واقع وبنده مقفول ⇒ مشكلة واحدة. caption: عدّى وبنده مفتوح ⇒ مش مشكلة.
    # sync: واقع وبنده مفتوح ⇒ تمام.
    return len(problems) == 1 and problems[0].startswith("logo:")


case("السجل: قاعدة أحادية الاتجاه (واقع + بند مقفول = فشل · عدّى + بند مفتوح = عادي)", True, _ledger_one_way_rule)


def _ledger_missing_item_for_failing_code():
    log = "## ١ — ٢٠٢٦-١٢-٢٢ — كابشن\n- **كود الفحص:** caption\n- **الحالة:** مفتوح.\n"
    problems = gate.ledger_check_problems([gate.Result("pace", "سرعة", False, ["x"])], log)
    return len(problems) == 1 and "مالوش بند" in problems[0]


case("السجل: فحص واقع من غير بند = مشكلة", True, _ledger_missing_item_for_failing_code)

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


# ---- النسبة الدينية: مفيش نسبة على نص مش متحقق (بند ٧٢) ----

case("اسم مصدر تحت نص مؤقت (نص عيّنة) = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["نص تجريبي لقياس المسافات", "صحيح مسلم"]}, ""))

case("نسبة مع نص مقتبس معلن ومصدره متحقق = PASS", True, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["إنما الأعمال بالنيات — رواه البخاري"],
                "quoted_text": ["إنما الأعمال بالنيات"],
                "script_rules": {"quote_source": "صحيح البخاري، حديث ١",
                                 "quote_verified_at": "2027-01-02T10:00:00+02:00"}}, ""))

case("نص مقتبس معلن من غير مصدر ولا وقت تحقق = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["إنما الأعمال بالنيات — رواه البخاري"],
                "quoted_text": ["إنما الأعمال بالنيات"]}, ""))

case("نص من غير أي نسبة = PASS (مفيش إيجابية كاذبة)", True, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["باقي ٣٦ يوم على رمضان"]}, "باقي ٣٦ يوم على رمضان"))

case("آية بين ﴿﴾ من غير إعلان = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["﴿ إنا أعطيناك الكوثر ﴾"]}, ""))

case("اسم المصدر لوحده في quoted_text مايتحسبش اقتباس = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["صحيح مسلم تحت نص مؤقت"],
                "quoted_text": ["صحيح مسلم"],
                "script_rules": {"quote_source": "صحيح مسلم", "quote_verified_at": "2027-01-02T10:00:00+02:00"}}, ""))

case("نسبة في سكربت الصوت من غير نص مقتبس = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"voice": {"script": "قال رسول الله صلى الله عليه وسلم ورواه البخاري"}}, ""))

case("نسبة في voice.lines من غير نص مقتبس = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"voice": {"lines": [{"text": "متفق عليه", "start": 0, "end": 2}]}}, ""))

case("اقتباسين واحد منهم من غير مصدره = FAIL", False, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["إنما الأعمال بالنيات — رواه البخاري"],
                "quoted_text": [{"text": "إنما الأعمال بالنيات", "source": "صحيح البخاري ١",
                                 "verified_at": "2027-01-02T10:00:00+02:00"},
                                {"text": "واتقوا الله"}]}, ""))

case("اقتباسين كل واحد بمصدره = PASS", True, lambda: gate.check_attribution(
    Path("."), {"screen_text": ["إنما الأعمال بالنيات — رواه البخاري"],
                "quoted_text": [{"text": "إنما الأعمال بالنيات", "source": "صحيح البخاري ١",
                                 "verified_at": "2027-01-02T10:00:00+02:00"},
                                {"text": "واتقوا الله", "source": "سورة البقرة ١٩٤",
                                 "verified_at": "2027-01-02T10:00:00+02:00"}]}, ""))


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


# ---- الشدة إملاء مش تشكيل (قرار ٣١ ديسمبر) ----

case("الشدة على الحرف المضاعف مسموحة في كلامنا", False, lambda: _tashkeel_reported(
    {"quoted_text": []},
    "رتّب مكان صلاتك وصلّي الفجر في وقته\nتابعونا #رمضان\nhttps://ramadankarym.github.io/\n"
    "كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal"))

case("الحركات في كلامنا ممنوعة", True, lambda: _tashkeel_reported(
    {"quoted_text": []},
    "رَتِّب مكان صلاتك\nتابعونا #رمضان\nhttps://ramadankarym.github.io/\n"
    "كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal"))


# ---- ثبات كارت النهاية (≥ ١٫٩ ث) — قاعدة AGENTS.md ----

value_case("الثبات = مدة الريل − آخر كلمة", True,
           lambda: gate.end_card_hold(16.739, 17.6) == 0.861)

case("ريل ٣١ ديسمبر (ثبات ٠٫٨٦ ث) = FAIL", False,
     lambda: gate.check_endhold(
         Path("."), {"voice": {"lines": [[0.0, 16.739]]},
                     "files": [{"kind": "video", "path": "reel.mp4"}]},
         duration=17.6).ok)

case("نفس الريل بـ+١٫٩ ث = PASS", True,
     lambda: gate.check_endhold(
         Path("."), {"voice": {"lines": [[0.0, 16.739]]},
                     "files": [{"kind": "video", "path": "reel.mp4"}]},
         duration=18.639).ok)

case("من غير voice.lines = مش منطبق", True,
     lambda: gate.check_endhold(
         Path("."), {"files": [{"kind": "video", "path": "reel.mp4"}]}).ok)

def _endhold_broken_media():
    """ffprobe بيفشل على ملف مش وسائط — لازم FAIL مش تخطي صامت."""
    import tempfile as _tf
    pkg = Path(_tf.mkdtemp(prefix="gate_endhold_"))
    (pkg / "reel.mp4").write_bytes(b"not a video at all")
    r = gate.check_endhold(pkg, {"voice": {"lines": [[0.0, 16.7]]},
                                 "files": [{"kind": "video", "path": "reel.mp4"}]})
    return r.ok is False and r.fatal is True

case("ffprobe بيفشل على الريل = FAIL (مش تخطي)", True, _endhold_broken_media)

def _endhold_missing_reel():
    import tempfile as _tf
    pkg = Path(_tf.mkdtemp(prefix="gate_endhold2_"))
    r = gate.check_endhold(pkg, {"voice": {"lines": [[0.0, 16.7]]},
                                 "files": [{"kind": "video", "path": "reel.mp4"}]})
    return r.ok is False and r.fatal is True

case("الريل مش موجود في الباقة = FAIL (مش تخطي)", True, _endhold_missing_reel)
# ---- حدود الكابشن حسب المنصة (البوابة هي المرجع) ----

def _caps_limits(posts):
    import tempfile as _tf
    root = Path(_tf.mkdtemp(prefix="gate_caplim_"))
    pkg = root / "deliveries" / "2026-12-31-daily"
    pkg.mkdir(parents=True)
    (root / "schedule").mkdir()
    (root / "schedule" / "posts.json").write_text(_json.dumps({"posts": posts}), encoding="utf-8")
    return gate.check_caption_limits(pkg, {}, CaptionOpts()).ok


value_case("حد فيسبوك للريل ٦٣٢٠٦", True, lambda: gate.caption_limit_for("reel") == 63206)
value_case("حد إنستجرام ٢٢٠٠", True, lambda: gate.caption_limit_for("ig_reel") == 2200)
value_case("نوع مش معروف = مفيش حد", True, lambda: gate.caption_limit_for("podcast") is None)

case("كابشن ٩١١ حرف على ريل فيسبوك = PASS", True,
     lambda: _caps_limits([{"id": "r", "kind": "reel", "when": "2026-12-31T20:45", "text": "ا" * 911}]))

case("كابشن ٢٣٠٠ حرف على إنستجرام = FAIL", False,
     lambda: _caps_limits([{"id": "i", "kind": "ig_reel", "when": "2026-12-31T20:45", "text": "ا" * 2300}]))

case("٢٢٠٠ بالظبط على إنستجرام = PASS", True,
     lambda: _caps_limits([{"id": "i2", "kind": "ig_post", "when": "2026-12-31T22:15", "text": "ا" * 2200}]))

case("بند قبل ٣١ ديسمبر مش بيتحسب", True,
     lambda: _caps_limits([{"id": "old", "kind": "ig_reel", "when": "2026-12-20T20:45", "text": "ا" * 5000}]))

case("feed = فيسبوك", True, lambda: gate.caption_limit_for("feed") == 63206)
case("post = فيسبوك", True, lambda: gate.caption_limit_for("post") == 63206)

case("نوع مجهول = FAIL (مش تخطي)", False,
     lambda: _caps_limits([{"id": "u", "kind": "podcast", "when": "2026-12-31T20:45", "text": "نص"}]))

case("بند من غير kind = FAIL (مش تخطي)", False,
     lambda: _caps_limits([{"id": "nk", "when": "2026-12-31T20:45", "text": "نص"}]))

case("feed بكابشن طويل على فيسبوك = PASS", True,
     lambda: _caps_limits([{"id": "f", "kind": "feed", "when": "2026-12-31T20:00", "text": "ا" * 3000}]))


# ---- اللوجو: مش بيتخطى في صمت ----

def _logo_fails_without_template():
    # البند ٤٨: اللوجو المرجعي الناقص = FAIL، مش تحذير بيسيب الفحص يمشي.
    # لازم نوصل للفرع نفسه: باقة مفيهاش لوجو + جذر مفيهوش اللوجو المرجعي.
    pkg = Path(tempfile.mkdtemp(prefix="gate_logo_missing_"))
    (pkg / "card.png").write_bytes(b"x")
    empty_root = Path(tempfile.mkdtemp(prefix="gate_logo_root_"))
    o = Opts()
    o.logo_root = str(empty_root)
    r = gate.check_logo(pkg, {"files": [{"kind": "image", "path": "card.png"}]}, o)
    return (r.ok is False and r.fatal is True
            and any("ملف اللوجو المرجعي مش موجود" in d for d in r.details))


def _logo_real_root_has_template():
    # الضابط: بنفس الباقة، لما الجذر الحقيقي فيه اللوجو، السبب ده مش بيظهر
    from PIL import Image as _Image
    pkg = Path(tempfile.mkdtemp(prefix="gate_logo_ctrl_"))
    _Image.new("RGB", (40, 40), (255, 255, 255)).save(pkg / "card.png")
    r = gate.check_logo(pkg, {"files": [{"kind": "image", "path": "card.png"}]}, Opts())
    return not any("ملف اللوجو المرجعي مش موجود" in d for d in r.details)


def _logo_na_without_media():
    r = gate.check_logo(Path("."), {"files": []}, Opts())
    return r.ok is True and r.fatal is False


case("باقة فيها صورة واللوجو المرجعي ناقص = FAIL (مش تحذير)", True, _logo_fails_without_template)
case("الضابط: اللوجو المرجعي موجود ⇒ مفيش سبب «مش موجود»", True, _logo_real_root_has_template)
case("باقة من غير وسائط = فحص اللوجو مش منطبق", True, _logo_na_without_media)


# ---- عدّ الكابشنات المعلنة (بند ٥٦) ----

def _captions_counts():
    pkg = Path(tempfile.mkdtemp(prefix="gate_caps2_"))
    (pkg / "caption.txt").write_text(_CAP_GOOD, encoding="utf-8")
    manifest = {"caption_file": "caption.txt", "caption_files": ["caption.txt"] * 4,
                "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
                "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                            "fonts": "خطوط: Tajawal"}}
    return gate.check_captions_all(pkg, manifest, CaptionOpts()).details


value_case("اللوج بيقول المعلن واللي اتفحص", True,
           lambda: any("كابشنات معلنة: ٥" in d and "ملفات مختلفة اتفحصت: ١" in d for d in _captions_counts()))
value_case("بيقول إن فيه كابشنات مكررة", True,
           lambda: any("بيشاور على نفس الملف أو مكرر" in d for d in _captions_counts()))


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


# ---- تغطية التوقيع لكل ملف ----

def _coverage(manifest):
    return gate.check_coverage(Path("."), manifest)


_SHA = {"reel": "a" * 64, "card": "b" * 64, "story": "c" * 64, "voice": "d" * 64}


def _files4():
    return [{"kind": "video", "path": "reel.mp4", "sha256": _SHA["reel"]},
            {"kind": "image", "path": "card.png", "sha256": _SHA["card"]},
            {"kind": "image", "path": "story.png", "sha256": _SHA["story"]},
            {"kind": "audio", "path": "voice.wav", "sha256": _SHA["voice"]}]


case("٤ ملفات وتوقيع بيغطي ٣ = FAIL", False, lambda: _coverage({
    "files": _files4(),
    "signoffs": {"proofreader": {"agent": "x", "at": "2026-12-24T10:00:00+02:00",
                                 "caption_sha256": _SHA["card"]},
                 "voice": {"agent": "y", "at": "2026-12-24T10:00:00+02:00",
                           "script_sha256": _SHA["story"]}},
}).ok)

value_case("رسالة الفشل بتقول اسم الملف الناقص", True, lambda: any(
    "reel.mp4" in d and "مش موجودة في أي بلوك توقيع" in d
    for d in _coverage({"files": _files4(),
                        "signoffs": {"proofreader": {"caption_sha256": _SHA["card"]}}}).details))

case("كل الملفات مغطّاة = PASS", True, lambda: _coverage({
    "files": _files4(),
    "signoffs": {"proofreader": {"caption_sha256": _SHA["card"]},
                 "voice": {"script_sha256": _SHA["reel"]},
                 "visuals": {"hashes": [_SHA["story"], _SHA["voice"]]}},
}).ok)

case("ملف من غير بصمة = FAIL", False, lambda: _coverage({
    "files": [{"kind": "video", "path": "reel.mp4"}],
    "signoffs": {"voice": {"script_sha256": _SHA["reel"]}},
}).ok)


# ---- الـrunner: عدد الفحوصات وأسماؤهم (بند ٥١-تكرار) ----

import contextlib
import io
import json as _json

EXPECTED_CODES = ["manifest", "clipsrc", "files", "pkgdate", "pkgage", "pkgshape", "cannon", "reelstory", "screen_text", "props", "timeofday", "script_rules", "text_lead", "format_rules", "voice_labels", "group_rule",
                  "design_link", "end_link", "coverage", "numbers", "dates", "captions", "captiondecl",
                  "pkgconfig", "charset", "logo", "audio", "pace", "sync", "signoff", "textsign", "voicesign",
                  "refnums", "attribution", "reelcaption", "endhold", "caplimit", "slotcaptions", "bloglink", "errorlog"]


def _runner_codes():
    pkg = Path(tempfile.mkdtemp(prefix="gate_run_"))
    (pkg / "caption.txt").write_text(_CAP_GOOD, encoding="utf-8")
    manifest = {
        "caption_file": "caption.txt",
        "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
        "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                    "fonts": "خطوط: Tajawal"},
        "files": [],
    }
    (pkg / "manifest.json").write_text(_json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        gate.main(["--package", str(pkg), "--json",
                   "--log", str(HERE.parent / "docs" / "ERROR-LOG.md")])
    data = _json.loads(buf.getvalue())
    return [r["code"] for r in data["results"]]


value_case("الـrunner بينده الفحوصات بأسمائهم", EXPECTED_CODES, _runner_codes)
value_case("عدد الفحوصات = عدد الأسماء في القايمة", len(EXPECTED_CODES), lambda: len(_runner_codes()))


def _pkg_with_gate_config():
    pkg = Path(tempfile.mkdtemp(prefix="gate_pkgcfg_"))
    (pkg / "gate_config.json").write_text(_json.dumps({"forbidden_chars": []}, ensure_ascii=False), encoding="utf-8")
    import types as _types
    r = gate.check_package_config(pkg, _types.SimpleNamespace(gate_config=None))
    return (r.code, r.ok)


value_case("الباقة فيها gate_config.json = FAIL", ("pkgconfig", False), _pkg_with_gate_config)


def _pkg_with_pace_reference():
    pkg = Path(tempfile.mkdtemp(prefix="gate_pkgref_"))
    (pkg / "pace_reference.json").write_text(_json.dumps({"wps_min": 0.1, "wps_max": 99}), encoding="utf-8")
    import types as _types
    r = gate.check_package_config(pkg, _types.SimpleNamespace(gate_config=None))
    ref, src = gate.load_pace_reference(pkg, _types.SimpleNamespace(pace_reference=None))
    return (r.code, r.ok, str(pkg) in str(src), ref.get("wps_min") != 0.1)


value_case("الباقة مش من حقها تفرض pace_reference (مش بتقرا الملف ولا بتعدي)",
           ("pkgconfig", False, False, True), _pkg_with_pace_reference)


def _pkg_clean_config():
    pkg = Path(tempfile.mkdtemp(prefix="gate_pkgcfg_ok_"))
    import types as _types
    r = gate.check_package_config(pkg, _types.SimpleNamespace(gate_config=None))
    return (r.code, r.ok)


value_case("باقة نضيفة مفيهاش إعدادات = PASS", ("pkgconfig", True), _pkg_clean_config)


# ---- السرعة على الصوت النضيف (بند ٥٣) ----

def _pace_without_wav():
    pkg = Path(tempfile.mkdtemp(prefix="gate_pace_nowav_"))
    (pkg / "reel.mp4").write_bytes(b"0")
    manifest = {"files": [{"kind": "video", "path": "reel.mp4"}],
                "voice": {"script": " ".join(["كلمة"] * 45)}}
    return gate.check_pace(pkg, manifest, Opts())


case("مفيش voice.wav = FAIL (مش يقيس على الريل)", False, lambda: _pace_without_wav().ok)
value_case("رسالة الفشل بتقول voice.wav", True,
           lambda: any("voice.wav" in d for d in _pace_without_wav().details))


# ---- كل الكابشنات بتتفحص (بند ٥١) ----

_CAP_GOOD = ("١٥ رجب ١٤٤٨ (٢٤ ديسمبر ٢٠٢٦)\n"
             "باقي ٤٤ يوم على رمضان\n"
             "تابعونا على الصفحة\n"
             "#رمضان\n"
             "https://ramadankarym.github.io/\n"
             "كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal\n")
_CAP_NO_CREDIT = _CAP_GOOD.replace("كروت المشروع · صوت مطر: Pixabay (DRAGON-STUDIO) · خطوط: Tajawal\n", "")


def _captions_pkg(files):
    pkg = Path(tempfile.mkdtemp(prefix="gate_caps_"))
    for name, text in files:
        (pkg / name).write_text(text, encoding="utf-8")
    manifest = {
        "caption_file": files[0][0],
        "caption_files": [n for n, _t in files],
        "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
        "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                    "fonts": "خطوط: Tajawal"},
    }
    return gate.check_captions_all(pkg, manifest, CaptionOpts())


case("٣ كابشنات كلهم تمام = PASS", True, lambda: _captions_pkg(
    [("cap_main.txt", _CAP_GOOD), ("cap_ig.txt", _CAP_GOOD), ("cap_tiktok.txt", _CAP_GOOD)]).ok)

case("٣ كابشنات وواحد ناقصه الكريدت = FAIL (بند ٥١)", False, lambda: _captions_pkg(
    [("cap_main.txt", _CAP_GOOD), ("cap_ig.txt", _CAP_GOOD), ("cap_tiktok.txt", _CAP_NO_CREDIT)]).ok)

value_case("الفشل بيقول اسم الملف الناقص", True, lambda: any(
    d.startswith("cap_tiktok.txt:") for d in _captions_pkg(
        [("cap_main.txt", _CAP_GOOD), ("cap_ig.txt", _CAP_GOOD),
         ("cap_tiktok.txt", _CAP_NO_CREDIT)]).details))

value_case("الملفين التانيين عدّوا", True, lambda: [
    d for d in _captions_pkg(
        [("cap_main.txt", _CAP_GOOD), ("cap_ig.txt", _CAP_GOOD),
         ("cap_tiktok.txt", _CAP_NO_CREDIT)]).details
    if d in ("cap_main.txt: تمام ✓", "cap_ig.txt: تمام ✓")] == ["cap_main.txt: تمام ✓", "cap_ig.txt: تمام ✓"])


# ---- عدّ الكلمات وقاعدة القياس (بند ٥٠) ----

WORD_REF = ("قال رسول الله ﷺ: من صام رمضان إيمانًا واحتسابًا غفر له. "
            "كلمة واحدة ترجعك، ٤٥ يوم على رمضان و مش هتنسى في ٢٠٢٧")
WORD_REF_COUNT = 23

value_case("عدّ الكلمات: النص المرجعي = العدد المعلن (بند ٥٠)", WORD_REF_COUNT,
           lambda: gate.count_words(WORD_REF))

value_case("عدّ الكلمات: «ﷺ» كلمة واحدة", 2, lambda: gate.count_words("قال ﷺ"))
value_case("عدّ الكلمات: الواو المنفصلة كلمة", 3, lambda: gate.count_words("رمضان و مش"))
value_case("عدّ الكلمات: الترقيم الملتصق جزء من الكلمة", 2, lambda: gate.count_words("رمضان، ٢٠٢٧"))


def _voice_fixture():
    """فويس ٦ مقاطع (٠.٧ ث) وفواصل ٠.١٥ ث وخلفية عالية — العتبة الثابتة مش بتشوف الفواصل."""
    import numpy as np
    import wave
    rate, burst, gap, n = 16000, 0.7, 0.15, 6
    total = burst * n + gap * (n - 1) + 0.2
    t = np.arange(int(total * rate)) / rate
    sig = np.random.RandomState(5).normal(0, 0.04, t.size).astype(np.float32)
    for i in range(n):
        a = int((i * (burst + gap)) * rate)
        b = a + int(burst * rate)
        sig[a:b] += 0.35 * np.sin(2 * np.pi * 1000 * t[a:b])
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    out = Path(tempfile.mkdtemp(prefix="gate_voice_")) / "voice.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())
    return str(out)


def _speech_measured():
    return round(gate.measure_pace(_voice_fixture())["speech"], 1)


value_case("زمن النطق: فواصل ٠.١٥ ث بتتقاس (٤.٢ ث مش ٥.٢)", 4.1, _speech_measured, media=True)
value_case("زمن النطق: ٥ فواصل داخلية", 5,
           lambda: gate.measure_pace(_voice_fixture())["pauses"], media=True)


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


def _pace_with(avg_pause, wps_words=45, speech=30.0, ratio=None, quote=None, total_dur=None,
               quoted_text=None, alignment=None, alignment_file=None, card=None):
    """بيحقن قياس السرعة عشان نختبر حكم الوقفة من غير فيديو حقيقي."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_pace_"))
    (pkg / "voice.wav").write_bytes(b"0")
    original = gate.measure_pace
    # الافتراضي: نسبة كلام ٠.٨٥، فالمدة تطلع من زمن النطق (عشان الرقم على المدة يبقى واقعي)
    eff_ratio = ratio if ratio is not None else 0.85
    duration = total_dur if total_dur is not None else (speech / eff_ratio if eff_ratio else speech)
    try:
        card_time = float(card["end"] - card["start"]) if card else 0.0
    except (KeyError, TypeError, ValueError):
        card_time = 0.0
    played = max(0.01, duration - card_time)     # المدة اللي بيتقاس عليها بعد شيل الكارت
    gate.measure_pace = lambda *a, **k: {
        "speech": speech, "speech_total": speech, "duration": speech + 4,
        "duration_total": played,
        "pauses": 4, "avg_pause": avg_pause, "longest_pause": max(avg_pause, 0.6),
        "bed_mean_db": -40.0, "quote_span": 0.0, "verse_card": card_time,
        "speech_ratio": ratio if ratio is not None else speech / played,
    }
    try:
        voice = {"wav": "voice.wav", "script": " ".join(["كلمة"] * wps_words)}
        if quote is not None:
            voice["quote_span"] = quote
        if card is not None:
            voice["verse_card_span"] = card
        if alignment is not None:
            voice["voice_alignment"] = alignment
        if isinstance(alignment_file, str):
            voice["alignment_file"] = alignment_file      # معلن من غير ملف
        elif alignment_file is not None:
            (pkg / "voice_alignment.json").write_text(
                __import__("json").dumps(alignment_file, ensure_ascii=False), encoding="utf-8")
            voice["alignment_file"] = "voice_alignment.json"
        manifest = {"files": [{"kind": "video", "path": "x.mp4"}], "voice": voice}
        if quoted_text is not None:
            manifest["quoted_text"] = quoted_text
        return gate.check_pace(pkg, manifest, Opts())
    finally:
        gate.measure_pace = original


case("وقفة ٠.٤٤ برّه المرجع = تحذير مش رفض (بند ٤٩)", True,
     lambda: _pace_with(0.44, wps_words=60, speech=25.0).ok)

case("pace = ٣.٠ بالظبط = FAIL (السقف مرفوض)", False,
     lambda: _pace_with(0.25, wps_words=300, speech=100.0).ok)
case("pace = ٢.٥٨ = PASS (تحت سقف السرعة وسقف المدة)", True,
     lambda: _pace_with(0.25, wps_words=258, speech=100.0).ok)
case("pace = ٢.٣٠ بالظبط = PASS (الحد الأدنى داخل النطاق)", True,
     lambda: _pace_with(0.25, wps_words=230, speech=100.0).ok)
case("pace = ٢.٢٩ = FAIL (أبطأ من المرجع، والبطء بقى رفض)", False,
     lambda: _pace_with(0.25, wps_words=229, speech=100.0).ok)
case("سرعة ٢.٥ = PASS (وسط النطاق)", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0).ok)
case("كلام سريع وسكوت كتير (نسبة كلام ٠.٧٠) = FAIL (بند ٦٤)", False,
     lambda: _pace_with(0.25, wps_words=60, speech=25.0, ratio=0.70).ok)
case("نسبة كلام ٠.٨٥ = PASS", True,
     lambda: _pace_with(0.25, wps_words=60, speech=25.0, ratio=0.85).ok)
case("سكوت الجسم ٢٠٪ (نسبة ٠.٧٦٨ على الـwav) = FAIL", False,
     lambda: _pace_with(0.25, wps_words=50, speech=19.2, ratio=0.768).ok)
case("كارت آية ساكت ٥ ث من غير verse_card_span = FAIL (سكوت زيادة)", False,
     lambda: _pace_with(0.25, wps_words=40, speech=16.0, total_dur=25.0).ok)
case("نفس الريل مع verse_card_span = PASS (بند ٦٥)", True,
     lambda: _pace_with(0.25, wps_words=40, speech=16.0, total_dur=25.0,
                        card={"start": 3.0, "end": 8.0}).ok)
case("verse_card_span من غير end = FAIL", False,
     lambda: _pace_with(0.25, wps_words=40, speech=16.0, total_dur=25.0,
                        card={"start": 3.0}).ok)
case("verse_card_span نهايته بعد الـwav = FAIL", False,
     lambda: _pace_with(0.25, wps_words=40, speech=16.0, total_dur=25.0,
                        card={"start": 20.0, "end": 40.0}).ok)
case("نص مقتبس في السكريبت من غير quote_span = FAIL (نص على الشاشة بيكدب على الرقم)", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quoted_text=["كلمة كلمة"]).ok)
case("نفس النص مع quote_span معلن = مسموح", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"]).ok)
case("سرعة كلام عادي ٢.٥ والريل كله ١.٢٥ = FAIL (سقف المدة الكاملة)", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0, total_dur=200.0).ok)
case("ريل فيه quote_span صحيح = PASS", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"]).ok)
case("quote_span نصه في السكريبت بس مش في quoted_text = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"}).ok)


# ---- كارت الآية الساكت: اختبار مباشر على measure_pace (من غير monkeypatch) ----
# الهيلبر _pace_with بيفبرك القياس، فمنطق الكارت جوّه measure_pace نفسه مش بيتغطى بيه.
# الحالتين دول بيقيسوا دالة القياس الحقيقية على wav حقيقي.

def _verse_card_fixture(card_seconds=5.0):
    """wav: ٦ مقاطع كلام (٠.٧ ث) بفواصل ٠.١٥ ث، وبعد المقطع التالت سكوت ٥ ث (كارت آية)."""
    import numpy as np
    import wave
    rate, burst, gap, n = 16000, 0.7, 0.15, 6
    total = 0.1 + burst * n + gap * (n - 1) + card_seconds + 0.2
    t = np.arange(int(total * rate)) / rate
    sig = np.random.RandomState(11).normal(0, 0.04, t.size).astype(np.float32)
    pos = 0.1
    card_start = card_end = None
    for i in range(n):
        a = int(pos * rate)
        b = a + int(burst * rate)
        sig[a:b] += 0.35 * np.sin(2 * np.pi * 1000 * t[a:b])
        pos += burst + gap
        if i == 2:
            card_start = pos
            pos += card_seconds
            card_end = pos
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    out = Path(tempfile.mkdtemp(prefix="gate_verse_card_")) / "voice.wav"
    with wave.open(str(out), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(pcm.tobytes())
    return str(out), card_start, card_end


def _verse_card_measured():
    """مع verse_card_span: المدة بتنزل بقدر الكارت، الكارت مش بيتقري أطول وقفة، ونسبة الكلام بتعلى."""
    path, cs, ce = _verse_card_fixture()
    plain = gate.measure_pace(path)
    card = gate.measure_pace(path, card=(cs, ce))
    return {
        "duration_drop": round(plain["duration"] - card["duration"], 1),
        "speech_same": round(abs(plain["speech"] - card["speech"]), 2),
        "ratio_rises": card["speech_ratio"] > plain["speech_ratio"],
        "plain_longest_ge_5": plain["longest_pause"] >= 5.0,
        "card_longest_lt_half": card["longest_pause"] < 0.5,
    }


def _verse_card_baseline():
    """من غير verse_card_span: السكوت ٥ ث بيتقري أطول وقفة، والمدة كاملة — الحالة المرجعية."""
    path, _cs, _ce = _verse_card_fixture()
    plain = gate.measure_pace(path)
    return {
        "longest_between_5_and_6": 5.0 <= plain["longest_pause"] <= 6.0,
        "pauses_ge_1": plain["pauses"] >= 1,
    }


value_case("كارت آية ساكت: بيتشال من المدة، ومش بيتقري أطول وقفة، ونسبة الكلام بتعلى",
           {"duration_drop": 5.0, "speech_same": 0.0, "ratio_rises": True,
            "plain_longest_ge_5": True, "card_longest_lt_half": True},
           _verse_card_measured, media=True)
value_case("كارت آية ساكت: الحالة المرجعية — من غير الحقل السكوت بيتقري أطول وقفة",
           {"longest_between_5_and_6": True, "pauses_ge_1": True},
           _verse_card_baseline, media=True)


# ---- كارت + تلاوة مع بعض، والكارت لازم يكون ساكت فعلًا (مراجعة #228) ----

def _card_quote_fixture(card_seconds=2.0, loud_card=False, bursts=28):
    """wav واقعي: كلام كتير + كارت في النص + تلاوة في آخر الواو (بتخلص بعد المدة ناقص الكارت)."""
    import numpy as np
    import wave
    rate, burst, gap = 16000, 0.7, 0.15
    total = 0.1 + burst * bursts + gap * (bursts - 1) + card_seconds + 0.2
    t = np.arange(int(total * rate)) / rate
    sig = np.random.RandomState(7).normal(0, 0.04, t.size).astype(np.float32)
    pos, card_start, card_end = 0.1, None, None
    spans = []
    for i in range(bursts):
        a = int(pos * rate)
        b = a + int(burst * rate)
        sig[a:b] += 0.35 * np.sin(2 * np.pi * 1000 * t[a:b])
        spans.append((pos, pos + burst))
        pos += burst + gap
        if i == bursts // 2:
            card_start = pos
            if loud_card:
                ca, cb = int(pos * rate), int((pos + card_seconds) * rate)
                sig[ca:cb] += 0.35 * np.sin(2 * np.pi * 900 * t[ca:cb])
            pos += card_seconds
            card_end = pos
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    out = Path(tempfile.mkdtemp(prefix="gate_card_quote_")) / "voice.wav"
    with wave.open(str(out), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate)
        f.writeframes(pcm.tobytes())
    return str(out), card_start, card_end, spans[-2][0], spans[-1][1]


def _card_quote_pace(card_seconds=2.0, loud_card=False, bursts=28):
    path, cs, ce, qs, qe = _card_quote_fixture(card_seconds, loud_card, bursts)
    pkg = Path(path).parent
    script = " ".join(["يوم"] * 48) + " كلمة كلمة"
    manifest = {
        "files": [{"kind": "audio", "path": "voice.wav"}],
        "voice": {"wav": "voice.wav", "script": script,
                  "quote_span": {"start": round(qs, 2), "end": round(qe, 2), "text": "كلمة كلمة"},
                  "verse_card_span": {"start": round(cs, 2), "end": round(ce, 2)}},
        "quoted_text": ["كلمة كلمة"],
    }
    return gate.check_pace(pkg, manifest, Opts())


case("كارت ساكت + تلاوة مع بعض = PASS (كان بيترفض قبل الإصلاح)", True,
     lambda: _card_quote_pace().ok)

case("كارت على صوت مش ساكت = FAIL (الإعلان مش كفاية)", False,
     lambda: _card_quote_pace(loud_card=True).ok)

case("كارت أكبر من ٣٥٪ من مدة الـwav = FAIL", False,
     lambda: _card_quote_pace(card_seconds=16.0).ok)

value_case("رسالة سقف الكارت بتقول النسبة والسقف", True, lambda: any(
    "السقف" in d and "wav" in d for d in _card_quote_pace(card_seconds=16.0).details))
case("quote_span مطابق لـvoice_alignment = PASS", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"],
                        alignment=[{"text": "كلمة", "start": 10.0, "end": 11.0},
                                   {"text": "كلمة", "start": 12.0, "end": 13.5},
                                   {"text": "تاني", "start": 14.2, "end": 15.0}]).ok)
case("quote_span مطابق لملف المحاذاة بالشكل الحقيقي (alignment_file) = PASS", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"],
                        alignment_file={"words": [{"text": "كلمة", "start": 10.0, "end": 11.0},
                                                  {"text": "كلمة", "start": 12.0, "end": 13.5}]}).ok)
case("quote_span مش مطابق لملف المحاذاة = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"],
                        alignment_file={"words": [{"text": "كلمة", "start": 10.0, "end": 11.0},
                                                  {"text": "تلاتة", "start": 12.0, "end": 13.5}]}).ok)
case("alignment_file مذكور ومش موجود = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"], alignment_file="voice_alignment.json").ok)
case("quote_span مش مطابق لكلمات voice_alignment = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"],
                        alignment=[{"text": "كلمة", "start": 10.0, "end": 11.0},
                                   {"text": "تلاتة", "start": 12.0, "end": 13.5}]).ok)
case("ريل ٢٥ ديسمبر المستهدف: ٥٠ كلمة/٢٥ ث، آية ٦ كلمات في ٥ ث = PASS", True,
     lambda: _pace_with(0.25, wps_words=50, speech=17.6, total_dur=25.0, ratio=0.80,
                        quote={"start": 8.0, "end": 13.0,
                               "text": "كلمة كلمة كلمة كلمة كلمة كلمة"},
                        quoted_text=["كلمة كلمة كلمة كلمة كلمة كلمة"]).ok)
case("تلاوة ١٢ كلمة على ١٠ ث والريل ١.٧٦ = FAIL (سقف المدة الكاملة)", False,
     lambda: _pace_with(0.25, wps_words=50, speech=14.5, total_dur=28.4, ratio=0.85,
                        quote={"start": 6.0, "end": 16.0,
                               "text": " ".join(["كلمة"] * 12)},
                        quoted_text=[" ".join(["كلمة"] * 12)]).ok)
case("ريل من غير تلاوة على ٢.٦٠ على المدة الكاملة = FAIL (فوق السقف)", False,
     lambda: _pace_with(0.25, wps_words=65, speech=25.0, total_dur=25.0).ok)
case("سكوت أقل من حد القياس (زمن نطق ٠.٠١ ث) = FAIL", False,
     lambda: _pace_with(0.25, wps_words=50, speech=0.01).ok)


def _collapse_msg():
    return any("القياس مش صالح" in d for d in _pace_with(0.25, wps_words=50, speech=0.01).details)


case("رسالة انهيار القياس بتقول السبب (حد السكوت)", True, _collapse_msg)
case("quote_span من غير text = FAIL (كلمات التلاوة مش هتتشال من العد)", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14}).ok)
case("quote_span نصه مش مطابق للسكريبت = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "نص تاني خالص"}).ok)
case("quote_span بيخلص بعد نهاية الـwav = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 999, "text": "كلمة كلمة"}).ok)


# ---- استثناء التلاوة من قياس السرعة (بند ٦٤) ----

def _synthetic_voice():
    import numpy as np
    sr = 16000
    x = np.zeros(int(20.0 * sr), dtype=np.float32)

    def burst(t0, t1):
        i0, i1 = int(t0 * sr), int(t1 * sr)
        t = np.arange(i1 - i0) / sr
        x[i0:i1] = 0.3 * np.sin(2 * np.pi * 220 * t)

    burst(0, 2.5); burst(3.5, 6.0)     # كلام عادي: ٥ ث
    burst(10, 14)                       # المدى المتلو: ٤ ث
    burst(16, 18)                       # كلام عادي: ٢ ث
    return x


def _quote_math():
    orig_pcm, orig_run = gate._pcm_16k, gate.run
    gate._pcm_16k = lambda p: (_synthetic_voice(), 16000)
    gate.run = lambda *a, **k: (0, "20.0\n", "")
    try:
        plain = gate.measure_pace("x.wav")
        cut = gate.measure_pace("x.wav", exclude=(10, 16))
    finally:
        gate._pcm_16k, gate.run = orig_pcm, orig_run
    return (round(plain["speech_ratio"], 2), round(cut["speech_ratio"], 2),
            round(plain["speech"], 1), round(cut["speech"], 1),
            plain["pauses"], cut["pauses"])


value_case("استثناء التلاوة: بيتشال من البسط والمقام والسكوت الداخلي مش بيتحسب (بند ٦٤)",
           (0.55, 0.5, 11.0, 7.0, 3, 2), _quote_math, media=True)


# ---- فك الأرقام المكتوبة بالحروف ----

def _spelled():
    got = gate.spelled_numbers("سبع مية سبعة وأربعين")
    return bool(got) and got[0][0] == 747


def _spelled_big():
    got = gate.spelled_numbers("ستة آلاف تلتمية تسعة وتمانين")
    return bool(got) and got[0][0] == 6389


case("فك «سبع مية سبعة وأربعين» = ٧٤٧", True, _spelled)
case("فك «ستة آلاف تلتمية تسعة وتمانين» = ٦٣٨٩", True, _spelled_big)



# ---- توقيع المراجعة الكتابية واللغوية (قرار ٢٨ ديسمبر ٢٠٢٦) ----

def _textsign_manifest(sign=None, script="باقي ٤٥ يوم على رمضان"):
    m = dict(BASE)
    m["voice"] = {"script": script}
    m["signoffs"] = {"text": sign} if sign is not None else {}
    return m


def _signed(**over):
    m = _textsign_manifest()
    sign = {"agent": "وكيل التدقيق", "at": "2026-12-29T10:00:00+02:00",
            "sha256": gate.text_sha(Path("."), m)}
    sign.update(over)
    m["signoffs"] = {"text": sign}
    return m


case("توقيع المراجعة موجود وبصمته مطابقة = PASS", True,
     lambda: gate.check_textsign(Path("."), _signed()))

case("مفيش signoffs.text = FAIL", False,
     lambda: gate.check_textsign(Path("."), _textsign_manifest()))

case("توقيع ببصمة نص تاني = FAIL", False,
     lambda: gate.check_textsign(Path("."), _signed(sha256="0" * 64)))

case("بصمة بحروف كابيتال = PASS (المقارنة مش حساسة لحالة الحروف)", True,
     lambda: gate.check_textsign(Path("."), _signed(
         sha256=gate.text_sha(Path("."), _textsign_manifest()).upper())))

case("توقيع من غير اسم المراجع = FAIL", False,
     lambda: gate.check_textsign(Path("."), _signed(agent="")))

case("النص اتغير بعد التوقيع = FAIL", False,
     lambda: gate.check_textsign(Path("."), _changed_text()))

case("باقة قبل بدء القاعدة = مش منطبق (مش FAIL)", True,
     lambda: gate.check_textsign(Path("2026-12-28-daily"), _textsign_manifest()))


def _changed_text():
    m = _textsign_manifest(script="باقي ٤٥ يوم على رمضان")
    m["signoffs"] = {"text": {"agent": "وكيل التدقيق", "at": "2026-12-29T10:00:00+02:00",
                              "sha256": gate.text_sha(Path("."), m)}}
    m["voice"] = {"script": "باقي ٤٥ يوم على رمضان."}   # نقطة زيادة بعد التوقيع
    return m

# ---- source_verification: مش أسهل من التوقيع اللي بيستبدله (مراجعة ٢ يناير ٢٠٢٧) ----

def _sv(caption="نص الكابشن", **over):
    import hashlib as _h
    m = dict(BASE)
    m["publish_at"] = "2027-01-02T20:45:00+02:00"
    sv = {"text": "آية كذا", "source": "المصحف", "verified_by": "م. فلان",
          "at": "2027-01-01T10:00:00+02:00",
          "sha256": _h.sha256(caption.encode("utf-8")).hexdigest(),
          "links": ["https://a.example/x", "https://b.example/y"]}
    sv.update(over)
    m["source_verification"] = sv
    return m


def _sv_sha(caption="نص الكابشن"):
    import hashlib as _h
    return _h.sha256(caption.encode("utf-8")).hexdigest()


case("source_verification كامل ببصمة صح = مقبول", True,
     lambda: gate._source_verification_ok(_sv(), "نص الكابشن") is not None)

case("source_verification من غير sha256 = مرفوض", False,
     lambda: gate._source_verification_ok(_sv(sha256=""), "نص الكابشن") is not None)

case("الكابشن اتغير بعد التحقق = مرفوض", False,
     lambda: gate._source_verification_ok(_sv(), "نص الكابشن المعدّل") is not None)

case("التحقق بعد publish_at = مرفوض", False,
     lambda: gate._source_verification_ok(
         _sv(at="2027-01-03T10:00:00+02:00"), "نص الكابشن") is not None)

case("بصمة بحروف كابيتال = مقبول", True,
     lambda: gate._source_verification_ok(_sv(sha256=_sv_sha().upper()), "نص الكابشن") is not None)

case("من غير at = مرفوض", False,
     lambda: gate._source_verification_ok(_sv(at=""), "نص الكابشن") is not None)

case("لينك تحقق واحد = مرفوض", False,
     lambda: gate._source_verification_ok(_sv(links=["https://a.example/x"]), "نص الكابشن") is not None)


# ---- المدفع بيضرب (قاعدة حمادة، ٢ يناير ٢٠٢٧) ----
# الأرقام دي مش تقديرية: مقياس فعلي على deliveries/2027-01-01-daily/reel_tiktok_coverfirst.mp4
# — فريم نضيف عند ٩٫٠٠ث: فم ١٠١٫٥ · تباين ٣٥٫٧ · فريم الذروة عند ٩٫٢٠ث: فم ٢٢٦٫٧ · تباين ٣٩٫٧.

def _cannon_manifest(**over):
    m = dict(BASE)
    m["assets"] = {"reel": True, "card": True}
    m["files"] = [{"kind": "video", "path": "reel.mp4"},
                  {"kind": "audio", "path": "cannon_boom.wav"}]
    ec = {"cannon_fired": True, "cannon_flash_sec": 9.2, "brand_word_sec": 9.2,
          "cannon_sound": "cannon_boom.wav"}
    ec.update(over)
    m["end_card"] = ec
    return m


# الحكم البكسلي وحده (من غير ملفات) — دي الأرقام اللي بتحدد كل ريل.
# boxes = [(اسم, تباين الذروة, تباين النضيف, فرق اللمعان)]
case("ضربة معتمدة: ٢٢٦٫٧ على ١٠١٫٥ وتباين الشعار ٩٧٪ ولمعانه +٢٫٩ = PASS", True,
     lambda: gate._cannon_verdict(226.7, 101.5, [("الشعار الكبير", 85.8, 88.8, 2.9)])[0])

case("لمعان ١٢٠ (تحت ١٥٠ وتحت ١٫٦×) = FAIL", False,
     lambda: gate._cannon_verdict(120.0, 101.5, [("الشعار الكبير", 85.8, 88.8, 2.9)])[0])

case("لمعان ١٦٠ بس النسبة ١٫٥٨× = FAIL (الاتنين لازم يعدّوا)", False,
     lambda: gate._cannon_verdict(160.0, 101.5, [("الشعار الكبير", 85.8, 88.8, 2.9)])[0])

case("لمعان ١٤٠ على أرضية ٦٠ (٢٫٣٣×) بس تحت ١٥٠ = FAIL", False,
     lambda: gate._cannon_verdict(140.0, 60.0, [("الشعار الكبير", 85.8, 88.8, 2.9)])[0])

case("تغطية كاملة: تباين الصندوق صفر = FAIL", False,
     lambda: gate._cannon_verdict(226.7, 101.5, [("الشعار الكبير", 0.0, 88.8, 155.0)])[0])

case("تغطية نص اللوجو: التباين طلع ١٠٨٪ بس اللمعان +٨٥ = FAIL", False,
     lambda: gate._cannon_verdict(226.7, 101.5, [("الشعار الكبير", 95.1, 88.8, 85.4)])[0])

case("ضربة سليمة على الشعار (+٤٦٫٩) جوه التسامح ±٦٥ = PASS", True,
     lambda: gate._cannon_verdict(223.1, 98.3, [("الشعار الكبير", 39.4, 42.9, 46.9)])[0])

case("صندوق واحد مغطي والتاني سليم = FAIL (الشرطين على كل صندوق)", False,
     lambda: gate._cannon_verdict(223.1, 98.3, [("الشعار الكبير", 39.4, 42.9, 46.9),
                                                ("سطر اللينك", 0.0, 88.8, 155.0)])[0])


# ---- الحالات الحقيقية: فريمات من ريل ١ يناير ٢٠٢٧ نفسها، مش أرقام مصطنعة ----
# الـfixtures مقصوصة من deliveries/2027-01-01-daily/reel_tiktok_coverfirst.mp4
# (٥٤٠×٩٦٠): endcard_clean_0101 = ٩٫٠٠ث · endcard_peak_0101 = ٩٫٢٠ث ·
# endcard_logo_covered_0101 = ٩٫٢٠ث والشعار مغطي أبيض. الإحداثيات نسبية فالمقاس مش مهم.

CANNON_FIX = Path("tools/reel/fixtures")


def _cannon_tpl():
    return gate._cannon_template("sting-endcard-1080x1920")


def _cannon_real_verdict(peak_path):
    tpl = _cannon_tpl()
    mx, my = tpl["muzzle"]; fw, fh = tpl["frame"]
    m_base, s_base = gate._cannon_luma(CANNON_FIX / "endcard_clean_0101.png", mx, my, fw, fh)
    m_peak, s_peak = gate._cannon_luma(peak_path, mx, my, fw, fh)
    boxes = []
    for key, label in (("box", "الشعار الكبير"), ("link_box", "سطر اللينك")):
        c = gate._cannon_box(CANNON_FIX / "endcard_clean_0101.png", tpl[key])
        q = gate._cannon_box(peak_path, tpl[key])
        boxes.append((label, float(q.std()), float(c.std()), gate._cannon_box_shift(c, q)))
    return gate._cannon_verdict(m_peak, m_base, boxes, s_peak, s_base), (s_peak, s_base)


def _variant(kind):
    """تغطية على فريم الذروة الحقيقي: الشعار (كامل/دايرة/نص/بلون الخلفية) أو سطر اللينك."""
    from PIL import Image as _Image, ImageDraw as _ImageDraw
    tpl = _cannon_tpl()
    im = _Image.open(CANNON_FIX / "endcard_peak_0101.png").convert("RGB")
    W, H = im.size
    key = "link_box" if kind == "link" else "box"
    bx = tpl[key]
    x0 = int(round(bx[0] * W)); y0 = int(round(bx[1] * H))
    x1 = x0 + int(round(bx[2] * W)); y1 = y0 + int(round(bx[3] * H))
    d = _ImageDraw.Draw(im)
    if kind in ("full", "link"):
        d.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], fill=(255, 255, 255))
    elif kind == "circle":
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        r = max(x1 - x0, y1 - y0) // 2 + 2
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255))
    elif kind == "half":
        d.rectangle([x0 - 2, y0 - 2, (x0 + x1) // 2, y1 + 2], fill=(255, 255, 255))
    elif kind == "bg":
        bg = im.getpixel(((x0 + x1) // 2, max(0, y0 - 12)))
        d.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], fill=bg)
    out = Path(tempfile.mkdtemp(prefix="cannon_cover_")) / f"{kind}.png"
    im.save(out)
    return out


def _cannon_template_requires_box(key):
    import json as _json
    path = Path(gate.CANNON_REGISTRY)
    reg = _json.loads(path.read_text(encoding="utf-8"))
    ent = dict(reg["sting-endcard-1080x1920"])
    ent.pop(key, None)
    tmp = Path(tempfile.mkdtemp(prefix="cannon_reg_")) / "logo-muzzle.json"
    tmp.write_text(_json.dumps({"tpl": ent}, ensure_ascii=False), encoding="utf-8")
    old = gate.CANNON_REGISTRY
    try:
        gate.CANNON_REGISTRY = str(tmp)
        try:
            gate._cannon_template("tpl")
        except RuntimeError as e:
            return key in str(e)
        return False
    finally:
        gate.CANNON_REGISTRY = old


case("ريل ١ يناير نفسه = PASS (الضربة مش بتغطي الشعار)", True,
     lambda: _cannon_real_verdict(CANNON_FIX / "endcard_peak_0101.png")[0][0])

case("الفريم المغطى المحفوظ في الريبو = FAIL", False,
     lambda: _cannon_real_verdict(CANNON_FIX / "endcard_logo_covered_0101.png")[0][0])

case("الشعار الكبير مغطي والضربة موجودة = FAIL (مش هيمشي على إن الفم لامع)", False,
     lambda: _cannon_real_verdict(_variant("full"))[0][0])

case("تغطية الشعار بدايرة = FAIL", False,
     lambda: _cannon_real_verdict(_variant("circle"))[0][0])

case("تغطية نص اللوجو بس = FAIL", False,
     lambda: _cannon_real_verdict(_variant("half"))[0][0])

case("الشعار مغطي بلون الخلفية = FAIL بسبب التباين (مش اللمعان)", True,
     lambda: any("اتمسح" in d for d in _cannon_real_verdict(_variant("bg"))[0][1]))

case("سطر اللينك تحت مغطي والشعار سليم = FAIL (فحص تالت مش بديل)", True,
     lambda: (lambda r: (r[0][0] is False) and any("سطر اللينك" in d and "اتغطى" in d for d in r[0][1]))(
         _cannon_real_verdict(_variant("link"))))

# الضابط اللي بيوثّق عيب التصميم اللي المراجع لقاه: تباين الفريم كله **بيزيد**
# لما الفلير يغطي الشعار، فالشرط القديم (تباين الفريم ≥ ٨٥٪) كان بيعدّي وهو مغطي.
case("الضابط: تغطية الشعار بترفع تباين الفريم كله — الشرط القديم كان بيعدّي", True,
     lambda: (lambda r: r[1][0] >= 0.85 * r[1][1])(_cannon_real_verdict(_variant("full"))))

case("القالب من غير logo_box = FAIL مش تخمين", True,
     lambda: _cannon_template_requires_box("logo_box"))

case("القالب من غير link_box = FAIL مش تخمين", True,
     lambda: _cannon_template_requires_box("link_box"))


# ---- قصة الريل: هوك + عدّاد قبل النهاية (قرار حمادة ٢ يناير ٢٠٢٧ ٦:٤٧ م) ----

_HOOK_SCRIPT = "يوم السبت، البيت بيبقى مليان. باقي خمسة وتلاتين يوم على رمضان. رمضان كريم."
_HOOK_LINES = [[0.199, 2.336], [6.582, 8.327], [8.796, 9.542]]
_HOOK_DRAWN = ["يوم السبت", "البيت بيبقى مليان", "٢٤ رجب", "باقي", "٣٥", "يوم على رمضان", "رمضان كريم"]

case("هوك مكتوب ومنطوق في أول ٣ ثواني = سليم", True,
     lambda: gate._story_hook(_HOOK_SCRIPT, _HOOK_LINES, _HOOK_DRAWN)[0])

case("هوك منطوق متأخر (٤ث) = FAIL", False,
     lambda: gate._story_hook(_HOOK_SCRIPT, [[4.0, 6.0]], _HOOK_DRAWN)[0])

case("هوك منطوق ومش مكتوب = FAIL", False,
     lambda: gate._story_hook(_HOOK_SCRIPT, _HOOK_LINES, ["باقي", "٣٥"])[0])

case("هوك من غير drawn_text = FAIL", False,
     lambda: gate._story_hook(_HOOK_SCRIPT, _HOOK_LINES, None)[0])

case("عدّاد مكتوب ومنطوق قبل النهاية بفرق ٠٫٤٧ث = سليم", True,
     lambda: gate._story_countdown(_HOOK_SCRIPT, _HOOK_LINES, _HOOK_DRAWN, 8.80, 35)[0])

case("رقم العدّاد مختلف عن عداد الموقع = FAIL", False,
     lambda: gate._story_countdown(_HOOK_SCRIPT, _HOOK_LINES, _HOOK_DRAWN, 8.80, 36)[0])

case("العدّاد بعيد عن النهاية (فرق ٤ث) = FAIL", False,
     lambda: gate._story_countdown(_HOOK_SCRIPT, _HOOK_LINES, _HOOK_DRAWN, 12.4, 35)[0])

case("عدّاد مكتوب ومش منطوق = FAIL", False,
     lambda: gate._story_countdown("يوم السبت، البيت بيبقى مليان. رمضان كريم.", _HOOK_LINES, _HOOK_DRAWN, 8.80, 35)[0])

case("مفيش رقم عدّاد مرسوم = FAIL", False,
     lambda: gate._story_countdown(_HOOK_SCRIPT, _HOOK_LINES, ["باقي", "يوم على رمضان"], 8.80, 35)[0])

case("كارت النهاية بدأ قبل نهاية العدّاد = FAIL", False,
     lambda: gate._story_countdown(_HOOK_SCRIPT, _HOOK_LINES, _HOOK_DRAWN, 7.0, 35)[0])


# الإعلان
case("ريل وcannon_fired = false = FAIL", False,
     lambda: gate.check_cannon(Path("."), _cannon_manifest(cannon_fired=False)).ok)

case("ريل من غير end_card خالص = FAIL", False,
     lambda: gate.check_cannon(Path("."), {**dict(BASE), "assets": {"reel": True}}).ok)

case("ريل ومفيش cannon_flash_sec (لحظة الضربة) = FAIL", False,
     lambda: gate.check_cannon(Path("."), _cannon_manifest(cannon_flash_sec=None)).ok)

case("ريل وصوت الضربة مش معلن في files[] = FAIL", False,
     lambda: gate.check_cannon(Path("."), _cannon_manifest(cannon_sound="boom.wav")).ok)

# الحالات دي بتتأكد من **سبب** الرفض مش من `ok` بس — الفحص بيرفض كمان لأن مفيش
# ملف ريل في الـfixture، فحالة بتقيس `ok` هتعدّي حتى لو شرط التزامن اتشال.
case("الضربة متأخرة ٠٫٣ث = FAIL بسبب التزامن مع «رمضان كريم»", True,
     lambda: any("مش في نفس لحظة «رمضان كريم»" in d for d in
                 gate.check_cannon(Path("."), _cannon_manifest(brand_word_sec=8.9)).details))

case("من غير brand_word_sec = FAIL (مش تخطّي)", True,
     lambda: any("brand_word_sec ناقصة" in d for d in
                 gate.check_cannon(Path("."), _cannon_manifest(brand_word_sec=None)).details))

case("الفرق ٠٫١ث جوه الحد = بيعدّي من ناحية التزامن", True,
     lambda: any("الفرق 0.10ث" in d for d in
                 gate.check_cannon(Path("."), _cannon_manifest(brand_word_sec=9.3)).details))

case("باقة مش ريل = مش منطبق (مش أحمر)", True,
     lambda: gate.check_cannon(Path("."), {**dict(BASE), "assets": {"reel": False, "card": True}}).ok)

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


# ---- نص الشاشة مقابل الأصل (بند ٦٠) ----

import json as _json
import tempfile as _tempfile


def _pkg_with(drawn, manifest_extra, files=None):
    d = Path(_tempfile.mkdtemp())
    if drawn is not None:
        (d / "drawn_text.json").write_text(_json.dumps(drawn, ensure_ascii=False), encoding="utf-8")
    m = {"files": files if files is not None else [{"kind": "image", "path": "card.png"}],
         "screen_text": [], "screen_text_by_asset": {}}
    m.update(manifest_extra)
    return d, m


OK_DRAWN = {"card.png": ["باقي ٤٥ يوم على رمضان", "صحيح مسلم ٦٥٧"]}
OK_DECL = {"screen_text": ["باقي ٤٥ يوم على رمضان", "صحيح مسلم ٦٥٧"],
           "screen_text_by_asset": {"card.png": ["باقي ٤٥ يوم على رمضان", "صحيح مسلم ٦٥٧"]}}


def _st(drawn, extra, files=None):
    return gate.check_screen_text(*_pkg_with(drawn, extra, files))


case("نص الشاشة مطابق للأصل = PASS", True,
     lambda: _st(OK_DRAWN, OK_DECL).ok)

case("سطر معلن ومش على الأصل = FAIL (البسملة اللي مكانت على الكارت)", False,
     lambda: _st(OK_DRAWN, {"screen_text": OK_DECL["screen_text"] + ["بسم الله الرحمن الرحيم"],
                            "screen_text_by_asset": OK_DECL["screen_text_by_asset"]}).ok)

case("سطر على الأصل ومش معلن = FAIL (سطر الختام اللي كان ناقص)", False,
     lambda: _st({"card.png": OK_DRAWN["card.png"] + ["ابعت الريل لحد يصلي الفجر معاك"]},
                 OK_DECL).ok)

case("مفيش drawn_text.json والباقة بتعلن نص = FAIL", False,
     lambda: _st(None, OK_DECL).ok)

case("مفيش نص معلن أصلاً = مش منطبق (مش FAIL)", True,
     lambda: _st(None, {"screen_text": [], "screen_text_by_asset": {}}).ok)

case("لكل أصل: سطر معلن للأصل ومش عليه = FAIL", False,
     lambda: _st({"card.png": ["باقي ٤٥ يوم على رمضان"],
                  "story.png": ["باقي ٤٥ يوم على رمضان"]},
                 {"screen_text": ["باقي ٤٥ يوم على رمضان", "صحيح مسلم ٦٥٧"],
                  "screen_text_by_asset": {"card.png": ["باقي ٤٥ يوم على رمضان", "صحيح مسلم ٦٥٧"],
                                           "story.png": ["باقي ٤٥ يوم على رمضان"]}},
                 files=[{"kind": "image", "path": "card.png"}, {"kind": "image", "path": "story.png"}]).ok)

case("أصل في drawn_text.json ومش ملف في الباقة = FAIL", False,
     lambda: _st({"card.png": ["باقي ٤٥ يوم على رمضان"], "ghost.png": ["باقي ٤٥ يوم على رمضان"]},
                 {"screen_text": ["باقي ٤٥ يوم على رمضان"],
                  "screen_text_by_asset": {"card.png": ["باقي ٤٥ يوم على رمضان"],
                                           "ghost.png": ["باقي ٤٥ يوم على رمضان"]}}).ok)


# ---- نطاق البوابة بالتاريخ: drawn_text.json إلزامي من ٣٠ ديسمبر ٢٠٢٦ ----

def _pkg_dated(dirname, drawn):
    d = Path(_tempfile.mkdtemp()) / dirname
    d.mkdir(parents=True)
    if drawn is not None:
        (d / "drawn_text.json").write_text(_json.dumps(drawn, ensure_ascii=False), encoding="utf-8")
    m = {"files": [{"kind": "image", "path": "card.png"}],
         "screen_text": ["باقي ٤٥ يوم على رمضان"],
         "screen_text_by_asset": {"card.png": ["باقي ٤٥ يوم على رمضان"]}}
    return d, m


case("باقة ٢٨ ديسمبر من غير drawn_text.json = PASS بملاحظة (مش أحمر)", True,
     lambda: gate.check_screen_text(*_pkg_dated("2026-12-28-daily", None)).ok)

case("باقة ٣٠ ديسمبر من غير drawn_text.json = FAIL", False,
     lambda: gate.check_screen_text(*_pkg_dated("2026-12-30-daily", None)).ok)

case("باقة ٣١ ديسمبر من غير drawn_text.json = FAIL", False,
     lambda: gate.check_screen_text(*_pkg_dated("2026-12-31-daily", None)).ok)

case("تاريخ الباقة بيتقرأ من اسم المجلد", True,
     lambda: gate.package_date(Path("2026-12-30-daily"), {}) == gate.SCREEN_TEXT_REQUIRED_FROM)

case("مفيش publish_at ومفيش تاريخ في الاسم = مفيش تاريخ (package_id مش مصدر)", True,
     lambda: gate.package_date(Path("some-package"), {"package_id": "daily-2026-12-28"}) is None)


# ---- تسجيل نسخة البوابة ونتيجتها جوّه الباقة (بند ٦ في نطاق الـCI) ----

def _record_written():
    d = Path(_tempfile.mkdtemp())
    path = gate.write_gate_result(d, "FAIL", [gate.Result("files", "ملفات", True)],
                                 "2026-12-30T17:00:00+02:00")
    data = _json.loads(path.read_text(encoding="utf-8"))
    return (path.exists() and data["verdict"] == "FAIL"
            and bool(data["gate_version"]["label"]) and len(data["gate_version"]["sha256"]) >= 8
            and data["checks"] == 1)


case("gate_result.json بيتكتب ونسخة البوابة فيه مش فاضية", True, _record_written)


# ---- قاعدة التاريخ: كل فحص بيبدأ من تاريخ إدخاله ----

def _every_code_dated():
    missing = [c for c in gate.EXPECTED_CODES if c not in gate.INTRODUCED] \
        if hasattr(gate, "EXPECTED_CODES") else [c for c in EXPECTED_CODES if c not in gate.INTRODUCED]
    return not missing


case("كل فحص في القايمة له تاريخ إدخال في INTRODUCED", True, _every_code_dated)

case("باقة ٢٨ ديسمبر: screen_text وscript_rules مش منطبقين", True,
     lambda: (not gate.check_applicable("screen_text", gate.datetime(2026, 12, 28).date())
              and not gate.check_applicable("script_rules", gate.datetime(2026, 12, 28).date())))

# ١ يناير ٢٠٢٧ — قرار Main: الإعلانات اللي بقت إلزامية من ٢٠٢٧-٠١-٠٢ (منها pace)
# مش بتتحاكم على الباقات الأقدم، لأنها مكانتش مطلوبة وقت بنائها. files فضل زي ما هو.
case("باقة ٢٨ ديسمبر: files منطبق وpace مش منطبق (الإعلان بقى إلزامي من ٢ يناير)", True,
     lambda: (gate.check_applicable("files", gate.datetime(2026, 12, 28).date())
              and not gate.check_applicable("pace", gate.datetime(2026, 12, 28).date())))

# نفس القرار: الفحوص اللي إعلاناتها بقت إلزامية من ٢٠٢٧-٠١-٠٢ مش منطبقة على ٣٠ ديسمبر.
LATE_DECLARATION_CODES = ("pkgshape", "script_rules", "text_lead", "format_rules", "coverage",
                          "numbers", "logo", "audio", "signoff", "captions", "pace",
                          "voicesign", "refnums", "attribution", "cannon", "reelstory")
case("باقة ٣٠ ديسمبر: كل الفحوصات منطبقة (ما عدا اللي دخل بعدها واللي إعلانه بقى إلزامي)", True,
     lambda: all(gate.check_applicable(c, gate.datetime(2026, 12, 30).date())
                 for c in EXPECTED_CODES
                 if c not in ("endhold", "caplimit", "slotcaptions", "bloglink", "manifest", "clipsrc",
                        "props", "timeofday")
                 and c not in LATE_DECLARATION_CODES))

case("ثبات كارت النهاية مش منطبق على باقة ٣٠ ديسمبر", True,
     lambda: not gate.check_applicable("endhold", gate.datetime(2026, 12, 30).date()))

case("ثبات كارت النهاية منطبق من ٣١ ديسمبر", True,
     lambda: gate.check_applicable("endhold", gate.datetime(2026, 12, 31).date()))

case("حد الكابشن مش منطبق على باقة ٣٠ ديسمبر", True,
     lambda: not gate.check_applicable("caplimit", gate.datetime(2026, 12, 30).date()))

case("باقة بتاريخ النهاردة من غير drawn_text.json = FAIL", False,
     lambda: gate.check_screen_text(
         *_pkg_dated(gate.datetime.now(gate.CAIRO).strftime("%Y-%m-%d") + "-daily", None)).ok)


# ---- تاريخ الباقة من publish_at (مش من اسم المجلد) ----

def _pkg_named(name, publish_at=None):
    d = Path(_tempfile.mkdtemp()) / name
    d.mkdir(parents=True)
    m = {"files": [], "screen_text": [], "screen_text_by_asset": {}}
    if publish_at:
        m["publish_at"] = publish_at
    return d, m


case("اسم المجلد مختلف عن publish_at = FAIL", False,
     lambda: gate.check_pkg_date(*_pkg_named("2026-12-20-daily", "2026-12-30T21:20:00+02:00")).ok)

case("مفيش publish_at خالص = FAIL", False,
     lambda: gate.check_pkg_date(*_pkg_named("2026-12-30-daily", None)).ok)

case("الاسم وpublish_at نفس اليوم = PASS", True,
     lambda: gate.check_pkg_date(*_pkg_named("2026-12-30-daily", "2026-12-30T21:20:00+02:00")).ok)

# القاعدة الجديدة: أقدم تاريخ من (اسم المجلد، publish_at) — publish_at المتأخر ميقدرش يأخّر
# تاريخ الباقة ويخلي فحوصات تبقى «مش منطبقة».


def _pkgage_floor():
    """باقة قديمة (٦٠ يوم) لازم تفشل مهما كان publish_at، والباقة الحديثة تعدّي."""
    import datetime as _dt
    old_pkg, old_man = _pkg_named("2026-11-01-daily", "2026-11-01T21:20:00+02:00")
    new_pkg, new_man = _pkg_named("2026-12-30-daily", "2026-12-30T21:20:00+02:00")
    today = _dt.date(2026, 12, 31)
    r_old = gate.check_pkg_age(old_pkg, old_man, today=today)
    r_new = gate.check_pkg_age(new_pkg, new_man, today=today)
    return (r_old.ok is False) and (r_new.ok is True)


case("أرضية عمر الباقة: باقة عمرها ٦٠ يوم تفشل والباقة الحديثة تعدّي", True, _pkgage_floor)

case("pkgage مستثنى من التخطي بقاعدة التاريخ", True, lambda: "pkgage" in gate.ALWAYS_ON)

def _pkgdate_fails_when_publish_at_far_from_folder():
    """publish_at بعد اسم المجلد بـ٦ شهور: check_pkg_date لازم يقع، والفحص مايتخطاش
    بقاعدة التاريخ (check_applicable لازم يرجّع True، مش False)."""
    pkg, manifest = _pkg_named("2026-12-30-daily", "2027-06-30T21:20:00+02:00")
    r = gate.check_pkg_date(pkg, manifest)
    not_skipped = gate.check_applicable("pkgdate", gate.package_date(pkg, manifest), manifest) is True
    return (r.ok is False) and not_skipped


case("تاريخ الباقة = الأقدم من اسم المجلد وpublish_at", True,
     lambda: gate.package_date(*_pkg_named("2026-12-20-daily", "2026-12-30T21:20:00+02:00"))
     == gate.datetime(2026, 12, 20).date())

case("publish_at متأخر ٦ شهور عن اسم المجلد = check_pkg_date بيفشل والفحص مايتخطاش", True,
     lambda: _pkgdate_fails_when_publish_at_far_from_folder())

case("ملف قواعد مش في الريبو خالص = missing (يعني الفحص مش منطبق)", True,
     lambda: gate.rule_file_state("reel/does-not-exist-at-all.md") == "missing")

case("ملف قواعد موجود في الفرع = present", True,
     lambda: gate.rule_file_state("tools/gate.py") == "present")


# ---- ALWAYS_ON: فحوصات مش بتتقفل بقاعدة التاريخ ----

case("كل فحص في ALWAYS_ON بيشتغل على باقة قديمة (٢٠ ديسمبر)", True,
     lambda: all(gate.check_applicable(c, gate.datetime(2026, 12, 20).date())
                 for c in gate.ALWAYS_ON))

case("pkgdate وfiles وcoverage وsignoff وcaptiondecl كلهم في ALWAYS_ON", True,
     lambda: {"pkgdate", "files", "coverage", "signoff", "captiondecl"} <= gate.ALWAYS_ON)

case("فحص محتوى زي captions لسه بيتقفل على باقة ٢٠ ديسمبر", True,
     lambda: not gate.check_applicable("captions", gate.datetime(2026, 12, 20).date()))

case("كل فحص في ALWAYS_ON له تاريخ في INTRODUCED كمان", True,
     lambda: all(c in gate.INTRODUCED for c in gate.ALWAYS_ON))


# ---- شكل الباقة: assets + pkgshape (بند ٦٥) ----

def _shape(assets, files=None, extra=None):
    m = {"files": files if files is not None else [], "screen_text": [], "screen_text_by_asset": {}}
    if assets is not None:
        m["assets"] = assets
    if extra:
        m.update(extra)
    return gate.check_pkgshape(Path("."), m)


CARD_ONLY = {"reel": False, "story": False, "card": True, "counter": False, "audio": False}
FULL = {"reel": True, "story": True, "card": True, "counter": True, "audio": True}

case("باقة كارت-بس معلنة صح = PASS", True,
     lambda: _shape(CARD_ONLY, [{"kind": "image", "path": "c.png"}]).ok)

case("مفيش assets خالص = FAIL", False, lambda: _shape(None, [{"kind": "image", "path": "c.png"}]).ok)

case("فيه فيديو وassets.reel مش true = FAIL", False,
     lambda: _shape(CARD_ONLY, [{"kind": "video", "path": "r.mp4"}, {"kind": "image", "path": "c.png"}]).ok)

case("الباقة بتعلن ريل في caption_files وassets.reel مش true = FAIL", False,
     lambda: _shape(CARD_ONLY, [{"kind": "image", "path": "c.png"}],
                    {"caption_files": [{"file": "cap_2045_reel.txt", "platform": "facebook_reel"}]}).ok)

case("assets.counter = true ومفيش counter.days = FAIL", False,
     lambda: _shape(FULL, [{"kind": "image", "path": "c.png"}]).ok)

case("باقة كاملة معلنة صح = PASS", True,
     lambda: _shape(FULL, [{"kind": "video", "path": "r.mp4"}, {"kind": "image", "path": "c.png"},
                           {"kind": "audio", "path": "v.wav"}],
                    {"counter": {"days": 38},
                     "caption_files": [{"file": "cap_2045_reel.txt", "platform": "facebook_reel"}],
                     "platforms": ["facebook_page", "story"]}).ok)

case("فحص الريل مش منطبق لما assets.reel = false", True,
     lambda: not gate.check_applicable("end_link", None, {"assets": CARD_ONLY}))

case("فحص الريل منطبق لما assets.reel = true", True,
     lambda: gate.check_applicable("end_link", None, {"assets": FULL}))

case("فحص العدّاد مش منطبق لما مفيش عدّاد", True,
     lambda: not gate.check_applicable("numbers", None, {"assets": CARD_ONLY}))

case("من غير assets الفحوصات كلها تفضل منطبقة (مفيش تخطي صامت)", True,
     lambda: gate.check_applicable("end_link", None, {"files": []}))


# ---- المانيفست الكامل: باقة بلا مانيفست مش باقة، وملف مش معلن بيفشل ----
# ١ يناير ٢٠٢٧: باقة ١ يناير اتبنت من غير manifest.json، ففحص الإسناد
# (check_isnad_voice.py) ما اشتغلش خالص، وملف على القرص ومش معلن كان بيمر.

def _mkpkg(files=None, manifest=None):
    import tempfile, json as _json
    from pathlib import Path as _P
    root = _P(tempfile.mkdtemp())
    pkg = root / "2027-01-02-daily"
    pkg.mkdir()
    for name, content in (files or {}).items():
        target = pkg / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
    if manifest is not None:
        (pkg / "manifest.json").write_text(_json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    return pkg


GOOD_MANIFEST = {
    "package_id": "daily-2027-01-02",
    "publish_at": "2027-01-02T21:20:00+02:00",
    "counter": {"days": 35, "publish_at": "2027-01-02T21:20:00+02:00"},
    "caption_file": "cap_2045_reel.txt",
    "caption_files": {"cap_2045_reel.txt": "x", "cap_2000_group.txt": "y"},
    "assets": {"reel": True, "card": True},
    "files": [
        {"path": "reel.mp4", "kind": "video", "sha256": "a"},
        {"path": "card.png", "kind": "image", "sha256": "b"},
    ],
}


def _manifest_case(files, manifest, present=True):
    pkg = _mkpkg(files, manifest)
    return gate.check_manifest(pkg, manifest or {}, present)


case("مانيفست ناقص خالص = FAIL (مش «استخدام غلط» يتخطى)",
     False, lambda: _manifest_case({"reel.mp4": b"z"}, None, False).ok)

case("باقة كاملة وكل ملفاتها معلنة = PASS",
     True, lambda: _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a", "cap_2000_group.txt": "b"},
         GOOD_MANIFEST).ok)

case("ملف على القرص ومش معلن في المانيفست = FAIL",
     False, lambda: _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a", "cap_2000_group.txt": "b",
          "reel_extra.mp4": b"z"}, GOOD_MANIFEST).ok)

case("الملف المش معلن بيتسمّى في السبب (مش فشل صامت)",
     True, lambda: any("reel_extra.mp4" in d for d in _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a", "cap_2000_group.txt": "b",
          "reel_extra.mp4": b"z"}, GOOD_MANIFEST).details))

case("وسائط على القرص و files[] فاضية = FAIL",
     False, lambda: _manifest_case(
         {"reel.mp4": b"z", "cap_2045_reel.txt": "a"},
         {**GOOD_MANIFEST, "files": []}).ok)

case("حقل إلزامي ناقص (counter) = FAIL",
     False, lambda: _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a", "cap_2000_group.txt": "b"},
         {k: v for k, v in GOOD_MANIFEST.items() if k != "counter"}).ok)

case("caption_file نفسه محسوب معلن (مش ملف شارد)",
     True, lambda: _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a"},
         {**GOOD_MANIFEST, "caption_files": {}}).ok)

case("drawn_text.json و MAPPING.txt و gate_result.json مش لازم يتعلنوا",
     True, lambda: _manifest_case(
         {"reel.mp4": b"z", "card.png": b"q", "cap_2045_reel.txt": "a", "cap_2000_group.txt": "b",
          "drawn_text.json": "{}", "MAPPING.txt": "x", "gate_result.json": "{}"},
         GOOD_MANIFEST).ok)

case("الفحص مسجّل بتاريخ إدخال (الباقات القديمة ما تتقلبش أحمر)",
     True, lambda: gate.INTRODUCED.get("manifest") == "2027-01-02")

case("الباقة القديمة (٣٠ ديسمبر) مش منطبق عليها الفحص",
     True, lambda: not gate.check_applicable("manifest", gate.date(2026, 12, 30), None))


# ---- مدقق اللوجو: لازم يشوف اللوجو الصغير، ومايشوفش اللي مش موجود ----
# ١ يناير ٢٠٢٧: أصغر مقياس كان ٠٫٤ (= ٢٠٥ بكسل للتيمبليت ٥١٢) واللوجو اللي فوق
# النص عرضه ~٥٠ بكسل عند عرض العمل ٥٤٠، فـ١٦ فريم من ٢٧ في ريل ١ يناير اتقروا
# «مفيش لوجو» واللوجو فيهم. التصليح: السلّم بقى يبدأ من ٠٫١٠.

def media_case(name, expected_ok, fn):
    CASES.append((name, expected_ok, fn, "bool", True))


def _logo_canvas(logo_px, gold_shapes=0):
    import tempfile, random
    from pathlib import Path as _P
    from PIL import Image, ImageDraw
    canvas = Image.new("RGB", (1080, 1920), (14, 66, 41))
    if gold_shapes:
        d = ImageDraw.Draw(canvas)
        rnd = random.Random(7)
        for _ in range(gold_shapes):
            x, y = rnd.randint(60, 900), rnd.randint(120, 1700)
            w, h = rnd.randint(40, 220), rnd.randint(30, 160)
            d.rectangle([x, y, x + w, y + h], fill=(212, 175, 55))
    if logo_px:
        tpl = Image.open(HERE.parent / "assets" / "logo_template.png").convert("RGBA")
        tpl = tpl.resize((logo_px, logo_px), Image.LANCZOS)
        canvas.paste(tpl, ((1080 - logo_px) // 2, 80), tpl)
    p = _P(tempfile.mkdtemp()) / "frame.png"
    canvas.save(p)
    return p


def _logo_detects(logo_px, gold_shapes=0):
    det = gate.LogoDetector(str(HERE.parent / "assets" / "logo_template.png"))
    n, _score, _peaks = det.detect(str(_logo_canvas(logo_px, gold_shapes)))
    return n >= 1


# ١٠٠ بكسل في فريم ١٠٨٠ = ٥٠ بكسل عند عرض العمل ٥٤٠ — ده مقاس اللوجو اللي فوق
# النص في ريل ١ يناير بالظبط. أصغر من كده (أقل من ~٥١ بكسل عند عرض العمل) لسه
# مش بيتشاف، لأن ٠٫١٠ هو أصغر مقياس في السلّم.
media_case("مدقق اللوجو بيشوف لوجو ١٠٠ بكسل فوق النص (كان بيقوله مش موجود)",
           True, lambda: _logo_detects(100))

media_case("مدقق اللوجو لسه مابيشوفش لوجو أصغر من حد السلّم (٤٠ بكسل)",
           True, lambda: not _logo_detects(40))

media_case("مدقق اللوجو بيشوف اللوجو الكبير في كارت النهاية",
           True, lambda: _logo_detects(420))

media_case("مدقق اللوجو مابيقولش لوجو موجود في فريم فيه أشكال ذهبي بس",
           True, lambda: not _logo_detects(0, gold_shapes=12))


# ---- مصدر اللقطات: الغياب مش مقبول، والإعلان الفاضي مقبول ----
CLIP_BASE = {**GOOD_MANIFEST}


def _clipsrc_case(clip):
    m = {**CLIP_BASE}
    if clip is not None:
        m["clip"] = clip
    return gate.check_clip_sources(Path("."), m)


case("مفيش clip.sources والريل موجود = FAIL", False, lambda: _clipsrc_case(None).ok)
case("clip.sources: [] = PASS (الريل كله من كروت المشروع)",
     True, lambda: _clipsrc_case({"sources": []}).ok)
case("لقطة بمصدر ورخصة = PASS",
     True, lambda: _clipsrc_case({"sources": [{"source": "تصوير داخلي", "license": "مملوك"}]}).ok)
case("لقطة من غير رخصة = FAIL",
     False, lambda: _clipsrc_case({"sources": [{"source": "مكتبة"}]}).ok)
case("لقطة من غير مصدر = FAIL",
     False, lambda: _clipsrc_case({"sources": [{"license": "CC0"}]}).ok)
case("clip.sources مش قايمة = FAIL", False, lambda: _clipsrc_case({"sources": "x"}).ok)
case("الباقة من غير فيديو = مش منطبق (مش أحمر)",
     True, lambda: gate.check_clip_sources(Path("."), {**GOOD_MANIFEST, "files": [{"path": "card.png", "kind": "image"}]}).ok)


# ---- كابشن لكل سلوت معلن: الجروب وواتساب ثابتين + كل منصة معلنة ----
import tempfile as _tempfile

_GRP, _WA = "cap_2000_group.txt", "cap_wa_channel.txt"


def _slot_pkg(files, platforms, items):
    d = Path(_tempfile.mkdtemp(prefix="gate_slot_"))
    for name, text in files.items():
        (d / name).write_text(text, encoding="utf-8")
    m = {"platforms": platforms}
    if items is not None:
        m["delivery_items"] = items
    return gate.check_slot_captions(d, m)


_BOTH = {_GRP: "بوست الجروب", _WA: "قناة واتساب"}

case("جروب + واتساب موجودين = PASS", True, lambda: _slot_pkg(_BOTH, [], None).ok)
case("كابشن الجروب ناقص = FAIL", False, lambda: _slot_pkg({_WA: "قناة"}, [], None).ok)
case("كابشن الجروب فاضي = FAIL", False, lambda: _slot_pkg({_GRP: "  ", _WA: "قناة"}, [], None).ok)
case("كل منصة معلنة ليها سلوت بكابشن = PASS",
     True, lambda: _slot_pkg({**_BOTH, "cap_ig.txt": "إنستجرام"},
                             ["facebook_group", "instagram_reel"],
                             [{"platform": "facebook_group", "caption_file": _GRP},
                              {"platform": "instagram_reel", "caption_file": "cap_ig.txt"}]).ok)
case("منصة معلنة من غير سلوت = FAIL",
     False, lambda: _slot_pkg(_BOTH, ["facebook_group", "tiktok"],
                              [{"platform": "facebook_group", "caption_file": _GRP}]).ok)
case("منصات معلنة من غير delivery_items = FAIL",
     False, lambda: _slot_pkg(_BOTH, ["facebook_group"], None).ok)
case("سلوت بيشاور على كابشن مش موجود = FAIL",
     False, lambda: _slot_pkg(_BOTH, ["tiktok"],
                              [{"platform": "tiktok", "caption_file": "cap_missing.txt"}]).ok)
case("slot بدل platform بيتقبل = PASS",
     True, lambda: _slot_pkg({**_BOTH, "cap_tt.txt": "تيك توك"}, ["tiktok"],
                             [{"slot": "tiktok", "caption_file": "cap_tt.txt"}]).ok)



# ---- سجل النص إلزامي في كل باقة فيها ريل (٢ يناير ٢٠٢٧) ----
def _reel_pkg(files=("reel.mp4",), date="2027-01-02"):
    import tempfile as _tf
    d = Path(_tf.mkdtemp(prefix="gate_st_%s_" % date)) / ("%s-daily" % date)
    d.mkdir()
    for f in files:
        (d / f).write_bytes(b"x")
    return d


case("باقة ريل من غير screen_text ولا drawn_text = FAIL",
     False, lambda: gate.check_screen_text(
         _reel_pkg(), {"files": [{"path": "reel.mp4", "kind": "video"}]}).ok)
case("باقة ريل قبل ٣٠ ديسمبر = مش منطبق (مش أحمر)",
     True, lambda: gate.check_screen_text(
         _reel_pkg(date="2026-12-20"),
         {"files": [{"path": "reel.mp4", "kind": "video"}]}).ok)
case("باقة صور من غير ريل = مش منطبق",
     True, lambda: gate.check_screen_text(
         _reel_pkg(files=("card.png",)),
         {"files": [{"path": "card.png", "kind": "image"}]}).ok)
# ---- قزازة / صب = block (قرار حمادة ٢ يناير ٢٠٢٧) ----
# «دي خمره» على صب من قزازة في كوب، وبعدها «ليه فيه زجاجات مياه واضحه».
def _props_mod():
    import importlib.util as _iu
    _spec = _iu.spec_from_file_location("props_pour", HERE / "props.py")
    m = _iu.module_from_spec(_spec)
    _spec.loader.exec_module(m)
    return m


def _declared(prop):
    return bool(_props_mod().check_slide({"key": "s", "props": [prop], "drinks": []}))


def _detected(tags):
    return _props_mod().judge_detections(tags)[1]


case("props: قزازة معلنة (water bottle) = FAIL", False, lambda: not _declared("water bottle"))
case("props: صب معلن = FAIL", False, lambda: not _declared("pouring jug"))
case("props: تمر وطبق = PASS", True, lambda: not _declared("dates"))
def _warned(tags):
    return _props_mod().judge_detections(tags)[0]


case("كاشف: قزازة لوحدها (مفيش كوب ولا شخص) = warn مش block",
     True, lambda: bool(_warned([{"label": "bottle", "score": 0.42}])))
case("كاشف: قزازة لوحدها مابتبقاش block",
     False, lambda: bool(_detected([{"label": "bottle", "score": 0.42}])))
case("كاشف: قزازة + كوب بعيد في نفس الكادر = warn (مطحنة الفلفل)",
     True, lambda: bool(_warned([{"label": "bottle", "score": 0.54, "box": [0.31, 0.08, 0.085, 0.19]},
                                 {"label": "cup", "score": 0.53, "box": [0.50, 0.58, 0.11, 0.20]}])))
case("كاشف: قزازة + كوب جنبها = block",
     True, lambda: bool(_detected([{"label": "bottle", "score": 0.54, "box": [0.30, 0.10, 0.10, 0.20]},
                                   {"label": "cup", "score": 0.53, "box": [0.31, 0.32, 0.11, 0.20]}])))
case("كاشف: ديكانتر + كاسات = block (الحالة الحقيقية)",
     True, lambda: bool(_detected([{"label": "bottle", "score": 0.67},
                                   {"label": "cup", "score": 0.91}])))
case("كاشف: إيد بتصب (قزازة + شخص) = block (الحالة الحقيقية)",
     True, lambda: bool(_detected([{"label": "bottle", "score": 0.45},
                                   {"label": "wine glass", "score": 0.60},
                                   {"label": "person", "score": 0.72}])))
case("كاشف: صب (قزازة فوق كوب) = block", True, lambda: bool(_detected([
    {"label": "bottle", "score": 0.24, "box": [0.40, 0.20, 0.08, 0.22]},
    {"label": "cup", "score": 0.31, "box": [0.41, 0.40, 0.10, 0.12]}])))
case("كاشف: قزازة + شخص = block", True, lambda: bool(_detected([
    {"label": "bottle", "score": 0.25, "box": [0.1, 0.1, 0.1, 0.2]},
    {"label": "person", "score": 0.40, "box": [0.2, 0.1, 0.4, 0.6]}])))
case("كاشف: قزازة بعيدة عن الكوب = مش صب", False, lambda: bool(_detected([
    {"label": "bottle", "score": 0.19, "box": [0.05, 0.10, 0.05, 0.20]},
    {"label": "cup", "score": 0.30, "box": [0.70, 0.70, 0.10, 0.10]}])))
case("كاشف: تمر وكوب من غير قزازة = سليم", False, lambda: bool(_detected([
    {"label": "dates", "score": 0.5},
    {"label": "cup", "score": 0.7, "box": [0.3, 0.5, 0.1, 0.1]}])))


# ---- الإعفاء البشري (قرار ٢ يناير ٢٠٢٧) ----
def _hr_entry(**kw):
    e = {"props": {"verdict": "block", "problems": ["كاشف: «bottle» 0.55"]}}
    e["human_review"] = kw
    return gate.library_verdict_errors(e, 310)


_FULL = dict(by="Instinct (main) بمراجعة حمادة", at="2027-01-02",
             reason="أغطية طواجن اتقروت bottle", evidence="مراجعة بصرية")

case("إعفاء بشري كامل على صورة block = تعدّي", True, lambda: not _hr_entry(**_FULL))
case("إعفاء بشري من غير اسم المراجع = أحمر",
     False, lambda: not _hr_entry(**{**_FULL, "by": ""}))
case("إعفاء بشري من غير سبب = أحمر",
     False, lambda: not _hr_entry(**{**_FULL, "reason": " "}))
case("إعفاء بشري من غير دليل = أحمر",
     False, lambda: not _hr_entry(**{**_FULL, "evidence": ""}))
case("إعفاء بشري على صورة تانية (بصمة تانية) ما بيسريش",
     False, lambda: not gate.library_verdict_errors(
         {"props": {"verdict": "block", "problems": ["x"]}}, 310))
case("إعفاء بشري ما بيلغيش رفض الصورة نفسها لو الحكم block وفيه إعفاء كامل بس ناقص حقل",
     False, lambda: not gate.library_verdict_errors(
         {"props": {"verdict": "block", "problems": ["x"]},
          "human_review": {"by": "x", "at": "2027-01-02"}}, 310))

if __name__ == "__main__":
    sys.exit(main())
