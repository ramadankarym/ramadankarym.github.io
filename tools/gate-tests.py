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


# ---- كابشنات معلنة كـdict + نوع الكابشن (بند ٥٦ / ٦٢ / ٦٣) ----

_CAP_KINDS = ["instagram", "tiktok", "youtube", "facebook", "x", "telegram", "story", "whatsapp"]


def _cap_dict_pkg(missing=None, wa_without_hashtag=False, as_list=False, bad_shape=False,
                  wa_name="cap_whatsapp.txt"):
    """باقة فيها ٩ كابشنات معلنة؛ شكل الإعلان هو اللي بيتغيّر في كل حالة."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_capsdict_"))
    files = {"cap_main.txt": _CAP_GOOD}
    for kind in _CAP_KINDS:
        text = _CAP_GOOD
        if kind == "whatsapp" and wa_without_hashtag:
            text = _CAP_GOOD.replace("#رمضان\n", "")
        files[wa_name if kind == "whatsapp" else f"cap_{kind}.txt"] = text
    for name, text in files.items():
        if name == missing:
            continue
        (pkg / name).write_text(text, encoding="utf-8")
    if bad_shape:
        decl = 7
    elif as_list:
        decl = [wa_name if kind == "whatsapp" else f"cap_{kind}.txt" for kind in _CAP_KINDS]
    else:
        decl = {kind: (wa_name if kind == "whatsapp" else f"cap_{kind}.txt") for kind in _CAP_KINDS}
    manifest = {
        "caption_file": "cap_main.txt",
        "caption_files": decl,
        "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
        "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                    "fonts": "خطوط: Tajawal"},
    }
    return gate.check_captions_all(pkg, manifest, CaptionOpts())


case("caption_files كـdict بتسعة كابشن = التسعة كلهم اتفحصوا (بند ٦٢)", True,
     lambda: _cap_dict_pkg().ok)

value_case("العدّاد بيقول ٩ معلنة و٩ اتفحصت", True, lambda: any(
    "كابشنات معلنة: ٩" in d and "ملفات مختلفة اتفحصت: ٩" in d for d in _cap_dict_pkg().details))

case("dict معلن فيه ملف مش موجود = FAIL", False, lambda: _cap_dict_pkg(missing="cap_tiktok.txt").ok)

case("كابشن واتساب من غير هاشتاج = PASS (بند ٦٣)", True,
     lambda: _cap_dict_pkg(wa_without_hashtag=True).ok)

case("نفس النص من غير هاشتاج في كابشن عادي = FAIL (الهاشتاج مطلوب)", False,
     lambda: _cap_dict_pkg(wa_without_hashtag=True, as_list=True, wa_name="cap_plain.txt").ok)

case("إعلان كابشن شكله مش مفهوم = FAIL مش تنبيه (بند ٥٦)", False,
     lambda: _cap_dict_pkg(bad_shape=True).ok)


def _wa_kind_direct(kind):
    """نداء مباشر على check_caption بنوع معلن — من غير ما نعدّي على عدّاد الملفات."""
    opts = CaptionOpts()
    opts.caption_kind = kind
    opts.caption_name = "cap_wa_channel.txt"
    manifest = {"credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                            "fonts": "خطوط: Tajawal"}}
    return gate.check_caption(Path("."), manifest, _CAP_GOOD.replace("#رمضان\n", ""), opts).ok


case("check_caption بنوع whatsapp من غير هاشتاج = PASS (بند ٦٣)", True,
     lambda: _wa_kind_direct("whatsapp"))
case("check_caption بنوع instagram من غير هاشتاج = FAIL (القاعدة الافتراضية)", False,
     lambda: _wa_kind_direct("instagram"))


def _pkg_config_backdoor():
    """باقة بتحط gate_config.json بيقول إن instagram من غير هاشتاج — لازم يتجاهله."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_cfg_"))
    (pkg / "caption.txt").write_text(_CAP_GOOD.replace("#رمضان\n", ""), encoding="utf-8")
    (pkg / "gate_config.json").write_text(
        '{"caption_kinds": {"instagram": {"hashtag": false}}}', encoding="utf-8")
    manifest = {"caption_file": "caption.txt", "caption_files": {"instagram": "caption.txt"},
                "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                            "fonts": "خطوط: Tajawal"}}
    return gate.check_captions_all(pkg, manifest, CaptionOpts()).ok


case("الباقة بتحاول تلغي الهاشتاج بـgate_config.json جوه الباقة = FAIL (باب خلفي)", False,
     _pkg_config_backdoor)


# ---- الباقة مش بتحدد قواعد الفحص: لا حروف ممنوعة ولا بصمة لوجو ولا نوع كابشن ----

def _pkg_charset_backdoor():
    """باقة بتحط قائمة حروف ممنوعة فاضية عشان تعدّي بحرف فارسي."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_cfg_charset_"))
    (pkg / "gate_config.json").write_text('{"forbidden_chars": []}', encoding="utf-8")
    return gate.check_charset(pkg, {}, "كلمة فيها ھ", Opts()).ok


case("الباقة بتعلن قائمة حروف ممنوعة فاضية = FAIL (القائمة من الريبو)", False,
     _pkg_charset_backdoor)


def _pkg_logo_backdoor():
    """باقة بتحط لوجو مختلف + بصمته في إعداداتها — لازم تتقارن ببصمة الريبو."""
    import hashlib
    pkg = Path(tempfile.mkdtemp(prefix="gate_cfg_logo_"))
    (pkg / "assets").mkdir()
    fake = b"fake-logo-bytes"
    (pkg / "assets" / "logo_template.png").write_bytes(fake)
    (pkg / "gate_config.json").write_text(
        '{"logo_template": {"path": "assets/logo_template.png", "sha256": "%s"}}'
        % hashlib.sha256(fake).hexdigest(), encoding="utf-8")
    manifest = {"files": [{"kind": "image", "path": "card.png"}],
                "visuals": {"logo_template": "assets/logo_template.png"}}
    r = gate.check_logo(pkg, manifest, Opts())
    return r.ok is False and any("بصمته مختلفة" in d for d in r.details)


case("الباقة بتحط بصمة لوجو مختلفة = FAIL (البصمة المعتمدة من الريبو)", True,
     _pkg_logo_backdoor)


def _kind_name_conflict():
    """باقة بتعلن كابشن إنستجرام كنوع whatsapp عشان تعفيه من الهاشتاج."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_kind_conflict_"))
    (pkg / "cap_ig.txt").write_text(_CAP_GOOD, encoding="utf-8")
    (pkg / "cap_main.txt").write_text(_CAP_GOOD, encoding="utf-8")
    manifest = {"caption_file": "cap_main.txt", "caption_files": {"whatsapp": "cap_ig.txt"},
                "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
                "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                            "fonts": "خطوط: Tajawal"}}
    return gate.check_captions_all(pkg, manifest, CaptionOpts()).ok


case("نوع معلن مخالف لاسم الملف = FAIL (اسم الملف هو الحكم)", False, _kind_name_conflict)


def _kind_name_agree():
    """نفس الملف بنوع مطابق لاسمه = يعدّي عادي."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_kind_ok_"))
    (pkg / "cap_wa_channel.txt").write_text(_CAP_GOOD, encoding="utf-8")
    manifest = {"caption_file": "cap_wa_channel.txt",
                "caption_files": {"whatsapp": "cap_wa_channel.txt"},
                "counter": {"days": 44, "publish_at": "2026-12-24T19:00:00+02:00"},
                "credits": {"clips": "كروت المشروع", "audio": "صوت مطر: Pixabay (DRAGON-STUDIO)",
                            "fonts": "خطوط: Tajawal"}}
    return gate.check_captions_all(pkg, manifest, CaptionOpts()).ok


case("نوع معلن مطابق لاسم الملف = PASS (الباقة السليمة لسه بتعدّي)", True, _kind_name_agree)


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

EXPECTED_CODES = ["files", "coverage", "numbers", "dates", "captions", "charset", "logo", "audio",
                  "pace", "sync", "signoff", "voicesign", "refnums", "errorlog"]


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


value_case("الـrunner بينده ١٤ فحص بأسمائهم", EXPECTED_CODES, _runner_codes)
value_case("عدد الفحوصات ١٤", 14, lambda: len(_runner_codes()))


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
               quoted_text=None, alignment=None, alignment_file=None):
    """بيحقن قياس السرعة عشان نختبر حكم الوقفة من غير فيديو حقيقي."""
    pkg = Path(tempfile.mkdtemp(prefix="gate_pace_"))
    (pkg / "voice.wav").write_bytes(b"0")
    original = gate.measure_pace
    # الافتراضي: نسبة كلام ٠.٨٥، فالمدة تطلع من زمن النطق (عشان الرقم على المدة يبقى واقعي)
    eff_ratio = ratio if ratio is not None else 0.85
    duration = total_dur if total_dur is not None else (speech / eff_ratio if eff_ratio else speech)
    gate.measure_pace = lambda *a, **k: {
        "speech": speech, "speech_total": speech, "duration": speech + 4, "duration_total": duration,
        "pauses": 4, "avg_pause": avg_pause, "longest_pause": max(avg_pause, 0.6),
        "bed_mean_db": -40.0, "quote_span": 0.0,
        "speech_ratio": ratio if ratio is not None else speech / duration,
    }
    try:
        voice = {"wav": "voice.wav", "script": " ".join(["كلمة"] * wps_words)}
        if quote is not None:
            voice["quote_span"] = quote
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
case("سرعة كلام عادي ٢.٥ والريل كله ١.٢٥ = FAIL (سقف المدة الكاملة)", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0, total_dur=200.0).ok)
case("ريل فيه quote_span صحيح = PASS", True,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"},
                        quoted_text=["كلمة كلمة"]).ok)
case("quote_span نصه في السكريبت بس مش في quoted_text = FAIL", False,
     lambda: _pace_with(0.25, wps_words=250, speech=100.0,
                        quote={"start": 10, "end": 14, "text": "كلمة كلمة"}).ok)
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
