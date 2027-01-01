#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة النص المقتبس — qc/check_quote.py

بتتأكد إن اللي اتقال فعلاً في الصوت (voice.wav) مطابق للنص الديني المقتبس
المعتمد في المانيفست (`quoted_text`، والمدى الزمني في `voice.quote_span`).

الفكرة: تشكيل النص المقتبس (الآية/الحديث) لازم يكون في المانيفست، والـASR
غالباً بيرجّع حروف من غير تشكيل. فالمطابقة بتتم على الحروف المجرّدة من
التشكيل — التشكيل ما يلخبطش المقارنة — وأي فرق في حرف أو كلمة بيوقّع البوابة.

الاستخدام:

    python3 qc/check_quote.py --package deliveries/2026-12-30-daily
    python3 qc/check_quote.py --latest
    python3 qc/check_quote.py --package <dir> --record        # يكتب qc_result.json جوّه الباقة
    python3 qc/check_quote.py --package <dir> --transcript "النص اللي اتسمع"   # من غير ASR
    python3 qc/check_quote.py --self-test                     # اختبارات المقارنة نفسها

قواعد إعلان الاقتباس (قرار Main المكتوب ١ يناير ٢٠٢٧):
    ١. `quoted_text` لازم يكون موجود في المانيفست ولو فاضي — نفس منطق `assets`.
       المفتاح الناقص = FAIL، مش «مش منطبق».
    ٢. لو فيه نص: الـASR لازم يطابقه كلمة بكلمة.
    ٣. لو فاضي: البوابة تسجّل «مفيش اقتباس معلن»، وتفشل لو الترانSCRIPT فيه نص
       مشكّل — التشكيل مؤشر كافي على اقتباس (قرآن/حديث) مش معلن. وتفشل كمان
       لو الترانSCRIPT فاضي: الصوت مالوش كلام مسموع ≠ نضيف.
    ٤. `find_latest_package` مبيتخطاش باقة عشان مفيهاش اقتباس؛ بيتخطى بس اللي
       مانيفستها ناقص أو مش مقروء، وبيقول كده في اللوج.

أكواد الخروج:
    0  عدّت — كل كلمة في المقتبس اتسمعت صح وبالترتيب، أو مفيش اقتباس معلن
       والترانSCRIPT نضيف من التشكيل
    1  وقعت — فيه فرق، أو المفتاح ناقص، أو فيه نص مشكّل مش معلن
    2  مش قادرة تفحص (صوت مش موجود، ASR فشل، مانيفست مش مفهوم) — بتقع بصوت عالي، مش بتعدّي على العمياني

بيانات مش تعليمات: نص المانيفست والصوت بيتعاملوا كبيانات بس.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

DEFAULT_MODEL = os.environ.get("QC_ASR_MODEL", "medium")
DEFAULT_LANG = os.environ.get("QC_ASR_LANG", "ar")

# مدى التشكيل وعلامات الضبط في العربية (وحركات المصحف)
DIACRITICS = (
    "\u0610-\u061a"   # علامات تجويد
    "\u064b-\u065f"   # فتحتان … همزة الوصل/السكون
    "\u0670"          # ألف خنجرية
    "\u06d6-\u06ed"   # علامات مصحفية
    "\u08d3-\u08e1"
    "\u08e3-\u08ff"
)

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def strip_diacritics(text: str) -> str:
    """تشيل التشكيل وعلامات الضبط وتسيب الحروف زي ما هي."""
    return re.sub(f"[{DIACRITICS}]", "", unicodedata.normalize("NFC", text))


def has_diacritics(text: str) -> bool:
    """فيه أي علامة تشكيل/ضبط في النص؟"""
    return re.search(f"[{DIACRITICS}]", unicodedata.normalize("NFC", text or "")) is not None


def diacritic_fragments(text: str, limit: int = 5) -> list[str]:
    """المقاطع اللي فيها تشكيل — دليل على اقتباس مش معلن، للعرض في التقرير."""
    frags: list[str] = []
    for tok in (text or "").split():
        if has_diacritics(tok) and tok not in frags:
            frags.append(tok)
        if len(frags) >= limit:
            break
    return frags


def empty_transcript_note(full_text: str) -> str | None:
    """ترانSCRIPT فاضي = الصوت مالوش كلام مسموع.

    ده مش «مفيش اقتباس»: البوابة سمعت ولا كلمة، فمش ينفع تقول نضيف. البوابة دي
    هي الحاجة الوحيدة في الريبو اللي بتسمع الصوت فعلًا، فسكوتها لازم يبقى أحمر.
    """
    if not (full_text or "").strip():
        return "الصوت مالوش كلام مسموع — مفيش حاجة اتسمعت تتفحص"
    return None


def quote_declaration(manifest: dict) -> tuple[str, str]:
    """حالة إعلان الاقتباس: missing / empty / present.

    القاعدة: المفتاح لازم يكون موجود ولو فاضي. الغياب عيب، مش «مش منطبق».
    """
    if "quoted_text" not in manifest:
        return "missing", ("المانيفست مفيهوش مفتاح quoted_text — لازم يكون موجود ولو فاضي "
                           "(نفس منطق assets). الغياب = FAIL، مش «مش منطبق».")
    raw = manifest.get("quoted_text")
    if not raw:
        return "empty", "مفيش اقتباس معلن"
    return "present", ""


def normalize_ar(text: str) -> str:
    """تطبيع للمقارنة: حروف مجرّدة من التشكيل + توحيد الألف/الياء/التاء + شيل الترقيم."""
    text = unicodedata.normalize("NFKC", text or "")
    text = text.replace("\u0640", "")          # تطويل
    text = strip_diacritics(text)
    text = text.translate(AR_DIGITS)
    text = re.sub("[أإآٱٲٳ]", "ا", text)
    text = re.sub("[ىی]", "ي", text)
    text = text.replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    text = text.replace("ء", "")
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def words(text: str) -> list[str]:
    norm = normalize_ar(text)
    return norm.split(" ") if norm else []


def _diacritics_of(word: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFC", word) if re.match(f"[{DIACRITICS}]", ch))


# ---------------------------------------------------------------- ASR

def transcribe(audio_path: Path, model_name: str, language: str, initial_prompt: str | None) -> tuple[list[dict], str]:
    """يرجّع (كلمات بتوقيتاتها، النص الكامل). بيرفع استثناء لو الـASR مش شغال."""
    try:
        from faster_whisper import WhisperModel
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"faster-whisper مش متثبّت: {exc}") from exc

    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        str(audio_path),
        language=language,
        beam_size=5,
        temperature=0.0,
        vad_filter=False,
        condition_on_previous_text=False,
        word_timestamps=True,
        initial_prompt=initial_prompt or None,
    )
    heard_words: list[dict] = []
    pieces: list[str] = []
    for seg in segments:
        pieces.append(seg.text.strip())
        for w in (seg.words or []):
            token = (w.word or "").strip()
            if not token:
                continue
            heard_words.append({"text": token, "start": float(w.start), "end": float(w.end)})
    return heard_words, " ".join(p for p in pieces if p).strip()


def words_in_span(heard: list[dict], start: float, end: float, tol: float = 0.15) -> list[str]:
    """كلمات الاقتباس: أي كلمة بتتقاطع مع المدى الزمني (مش بالمركز بالظبط،
    عشان حدود المدى ساعات بتقطع أول كلمة أو آخرها)."""
    picked = []
    for w in heard:
        if w["end"] >= start - tol and w["start"] <= end + tol:
            picked.append(w["text"])
    return picked


def best_window(heard: list[str], expected: list[str], slack: int = 3) -> tuple[list[str], int]:
    """أحسن نافذة متصلة من الكلمات اللي اتسمعت مقابل المقتبس.

    بتدور على نافذة بطول قريب من طول المقتبس (±slack كلمات) وبتختار أعلى تشابه،
    عشان حدود المدى الزمني في المانيفست ساعات بتقطع كلمة أو تسحب كلمة من السطر اللي قبله.
    """
    if not heard or not expected:
        return heard, 0
    n = len(expected)
    target = " ".join(expected)
    best_score, best_start, best_len = -1.0, 0, min(n, len(heard))
    for length in range(max(1, n - slack), n + slack + 1):
        if length > len(heard):
            continue
        for i in range(0, len(heard) - length + 1):
            score = SequenceMatcher(a=" ".join(heard[i:i + length]), b=target, autojunk=False).ratio()
            score -= 0.001 * abs(length - n)          # عند التساوي، الأقرب لطول المقتبس
            if score > best_score:
                best_score, best_start, best_len = score, i, length
    return heard[best_start:best_start + best_len], best_start


# ---------------------------------------------------------------- المقارنة

def compare(expected_text: str, heard_text: str) -> dict:
    """يقارن المقتبس باللي اتسمع كلمة بكلمة. بيرجّع الفروق بالتفصيل."""
    expected = words(expected_text)
    heard = words(heard_text)
    sm = SequenceMatcher(a=expected, b=heard, autojunk=False)
    diffs: list[dict] = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        item = {
            "kind": {"replace": "substitution", "delete": "missing", "insert": "extra"}[tag],
            "position": i1 + 1,                      # رقم الكلمة في المقتبس (١ = أول كلمة)
            "expected": expected[i1:i2],
            "heard": heard[j1:j2],
        }
        if tag == "insert":
            item["position"] = i1                        # بين الكلمة i1 و i1+1
            item["after_word"] = expected[i1 - 1] if i1 > 0 else None
        diffs.append(item)

    # فرق التشكيل: بيتقارن بس لو الـASR رجّع تشكيل على نفس الكلمة
    diacritic_diffs: list[dict] = []
    heard_with_diacritics = [w for w in heard_text.split() if _diacritics_of(w)]
    if heard_with_diacritics:
        exp_words = [w for w in expected_text.split() if w.strip()]
        if len(exp_words) == len(heard_text.split()):
            for exp_w, heard_w in zip(exp_words, heard_text.split()):
                if normalize_ar(exp_w) != normalize_ar(heard_w):
                    continue
                a, b = _diacritics_of(exp_w), _diacritics_of(heard_w)
                if a and b and a != b:
                    diacritic_diffs.append({"expected": exp_w, "heard": heard_w})

    return {
        "expected_normalized": " ".join(expected),
        "heard_normalized": " ".join(heard),
        "differences": diffs,
        "diacritic_differences": diacritic_diffs,
        "pass": not diffs and not diacritic_diffs,
        "diacritics_comparable": bool(heard_with_diacritics),
    }


def describe(diff: dict) -> str:
    """جملة عربية واحدة تشرح الفرق."""
    pos = diff.get("position")
    exp = " ".join(diff.get("expected") or [])
    heard = " ".join(diff.get("heard") or [])
    if diff["kind"] == "missing":
        return f"الكلمة {pos}: المفروض «{exp}» ودي ما اتسمعتش خالص"
    if diff["kind"] == "extra":
        after = diff.get("after_word")
        where = f"بعد «{after}»" if after else "في الأول"
        return f"كلمة زيادة اتسمعت {where}: «{heard}» — مش في المقتبس"
    return f"الكلمة {pos}: اتسمع «{heard}» والمفروض «{exp}»"


# ---------------------------------------------------------------- الباقة

def find_latest_package(root: Path) -> Path | None:
    """أحدث باقة مانيفستها سليم — حتى لو مفيهاش quoted_text.

    القاعدة (قرار Main ١ يناير ٢٠٢٧): ممنوع نتخطى باقة عشان مفيهاش اقتباس،
    وإلا البوابة تختار باقة قديمة وتفتكر إن النهاردة نضيف. اللي بيتخطى بس:
    مانيفست مش موجود/مش مقروء/مش كائن JSON — وبيتكتب في اللوج مع السبب.
    """
    candidates, skipped = [], []
    for manifest in sorted((root / "deliveries").glob("*/manifest.json")):
        pkg = manifest.parent
        try:
            data = json.loads(manifest.read_text(encoding="utf-8"))
        except Exception as exc:  # noqa: BLE001
            skipped.append(f"{pkg.name} (مانيفست مش مقروء: {exc.__class__.__name__})")
            continue
        if not isinstance(data, dict):
            skipped.append(f"{pkg.name} (مانيفست مش كائن JSON)")
            continue
        candidates.append((pkg.name, pkg))
    if skipped:
        print("تخطّيت باقات مانيفستها ناقص: " + " · ".join(skipped), file=sys.stderr)
    return sorted(candidates)[-1][1] if candidates else None


def check_package(pkg: Path, model_name: str, language: str, transcript_override: str | None) -> dict:
    manifest_path = pkg / "manifest.json"
    if not manifest_path.exists():
        raise RuntimeError(f"مفيش manifest.json في {pkg}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    state, state_note = quote_declaration(manifest)

    # المانيفست ساعات بيكرر نفس المقتبس مرتين (بالتشكيل ومن غيره) — بنفحص الشكل مرة واحدة
    quotes, seen = [], set()
    for q in (manifest.get("quoted_text") or []):
        text = str(q).strip()
        key = normalize_ar(text)
        if text and key not in seen:
            seen.add(key)
            quotes.append(text)
    result: dict = {
        "package": str(pkg),
        "manifest": str(manifest_path),
        "model": model_name if transcript_override is None else "manual-transcript",
        "quotes": [],
        "verdict": "pass",
        "declaration": state,
    }
    if state == "missing":
        result["verdict"] = "fail"
        result["note"] = state_note
        return result

    voice = manifest.get("voice") or {}
    wav_name = str(voice.get("wav") or "voice.wav")
    audio_path = pkg / wav_name

    if not quotes:
        # مفيش اقتباس معلن: مسموح، بس لازم نتأكد إن الصوت مفيهوش نص مشكّل.
        # التشكيل علامة كافية على اقتباس (قرآن/حديث) مش معلن في المانيفست.
        if transcript_override is not None:
            full_text = transcript_override
        else:
            if not audio_path.exists():
                raise RuntimeError(f"الصوت مش موجود: {audio_path}")
            _, full_text = transcribe(audio_path, model_name, language, None)
        result["transcript"] = full_text
        silent = empty_transcript_note(full_text)
        if silent:
            result["verdict"] = "fail"
            result["note"] = silent
            return result
        found = diacritic_fragments(full_text)
        if found:
            result["verdict"] = "fail"
            result["note"] = ("quoted_text موجود وفاضي، بس الترانSCRIPT فيه نص مشكّل — "
                              "ده مؤشر على اقتباس مش معلن. أعلن النص في quoted_text.")
            result["diacritic_fragments"] = found
        else:
            result["verdict"] = "pass"
            result["note"] = "مفيش اقتباس معلن — والترانSCRIPT مفيهوش تشكيل"
        return result

    if not audio_path.exists():
        raise RuntimeError(f"الصوت مش موجود: {audio_path}")

    span = voice.get("quote_span") or {}
    span_text = str(span.get("text") or "").strip()
    try:
        span_start, span_end = float(span.get("start")), float(span.get("end"))
    except (TypeError, ValueError):
        span_start = span_end = None

    if transcript_override is not None:
        heard_words: list[dict] = []
        full_text = transcript_override
    else:
        heard_words, full_text = transcribe(audio_path, model_name, language, quotes[0])
    result["transcript"] = full_text

    for quote in quotes:
        entry: dict = {"text": quote, "verdict": "pass"}
        if heard_words and span_start is not None and span_end is not None and (
            not span_text or normalize_ar(span_text) == normalize_ar(quote)
        ):
            # بناخد منطقة أوسع من المدى شوية، وبعدين نختار أحسن نافذة جواها:
            # كده حدود المدى بتقطع كلمة أو تسحب كلمة من السطر اللي قبله من غير ما توقّع البوابة غلط.
            candidates = words(" ".join(words_in_span(heard_words, span_start, span_end, tol=0.75)))
            heard_seq, offset = best_window(candidates, words(quote))
            heard_text = " ".join(heard_seq)
            entry["span"] = [span_start, span_end]
            entry["source"] = "voice.quote_span"
            if offset:
                entry["window_offset"] = offset
        else:
            heard_seq, offset = best_window(words(full_text), words(quote))
            heard_text = " ".join(heard_seq)
            if offset:
                entry["window_offset"] = offset
            entry["source"] = "best-window"
        entry["heard"] = heard_text
        entry.update(compare(quote, heard_text))
        if not entry["pass"]:
            entry["verdict"] = "fail"
            result["verdict"] = "fail"
        result["quotes"].append(entry)

    return result


# ---------------------------------------------------------------- التقرير

def print_report(result: dict) -> None:
    print("== بوابة النص المقتبس ==")
    print(f"الباقة: {result['package']}")
    if not result["quotes"]:
        print(result.get("note", ""))
        for frag in result.get("diacritic_fragments") or []:
            print("  - نص مشكّل مش معلن: «" + frag + "»")
        print("--")
        print("الحكم النهائي: " + ("عدّت ✓" if result["verdict"] == "pass" else "وقعت ✗"))
        return
    print(f"الموديل: {result.get('model')}")
    print(f"اللي اتسمع كله: {result.get('transcript', '')}")
    for q in result["quotes"]:
        print("--")
        print(f"المقتبس المعتمد: {q['text']}")
        print(f"اللي اتسمع في المدى: {q.get('heard') or '—'}")
        if q.get("diacritics_comparable"):
            print("التشكيل اتقارن كمان (الـASR رجّع تشكيل).")
        else:
            print("التشكيل مش قابل للمقارنة (الـASR رجّع حروف من غير تشكيل) — المقارنة على الحروف المجرّدة.")
        if q["pass"]:
            print("النتيجة: مطابق ✓")
        else:
            print("النتيجة: مش مطابق ✗")
            for diff in q["differences"]:
                print("  - " + describe(diff))
            for diff in q.get("diacritic_differences") or []:
                print(f"  - التشكيل مختلف: المفروض «{diff['expected']}» واتسمع «{diff['heard']}\"")
    print("--")
    print("الحكم النهائي: " + ("عدّت ✓" if result["verdict"] == "pass" else "وقعت ✗"))


def emit_annotations(result: dict) -> None:
    """تعليقات GitHub Actions: عشان سبب الوقوع يبان في واجهة الـPR من غير ما حد يفتح اللوج."""
    if result["verdict"] == "fail":
        if not result["quotes"]:
            print(f"::error::{result.get('note', '')}")
            for frag in result.get("diacritic_fragments") or []:
                print(f"::error::نص مشكّل مش معلن: «{frag}»")
            return
        for q in result["quotes"]:
            if q["pass"]:
                continue
            for diff in q["differences"]:
                print(f"::error::النص المقتبس: {describe(diff)}")
            for diff in q.get("diacritic_differences") or []:
                print(f"::error::النص المقتبس — التشكيل مختلف: المفروض «{diff['expected']}» واتسمع «{diff['heard']}»")
    elif result["verdict"] == "pass":
        if not result["quotes"]:
            print(f"::notice::{result.get('note', '')}")
        else:
            print(f"::notice::بوابة النص المقتبس: عدّت — {len(result['quotes'])} اقتباس مطابق للصوت")


# ---------------------------------------------------------------- الاختبار الذاتي

def self_test() -> int:
    """اختبارات المقارنة: بتتأكد إن أي تغيير في كلمة أو حركة بيوقّع البوابة."""
    quote = "مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي ذِمَّةِ اللَّهِ"
    heard = "من صلى الصبح فهو في ذمة الله"
    failures: list[str] = []

    def expect(name: str, cond: bool) -> None:
        print(("✓ " if cond else "✗ ") + name)
        if not cond:
            failures.append(name)

    base = compare(quote, heard)
    expect("المقتبس الصحيح بيعدّي (التشكيل مش بيلخبط المطابقة)", base["pass"])

    mutated = "مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي نِعْمَةِ اللَّهِ"
    m = compare(mutated, heard)
    expect("كلمة متغيّرة (ذِمَّة → نِعْمَة) بتوقّع البوابة", not m["pass"])
    expect("البوابة بتسمّي الكلمة اللي اتسمعت والصح",
           any("ذمه" in " ".join(d["heard"]) or "ذمة" in " ".join(d["heard"]) for d in m["differences"]))

    dropped = "مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي اللَّهِ"
    d = compare(dropped, heard)
    expect("كلمة ناقصة من المقتبس بتوقّع البوابة", not d["pass"])

    added = "مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي ذِمَّةِ اللَّهِ الْيَوْم"
    a = compare(added, heard)
    expect("كلمة زيادة في المقتبس بتوقّع البوابة", not a["pass"])

    expect("ألف مقصورة/تاء مربوطة مش بتعمل فرق كاذب",
           compare("مصلى الفجر فى ذمة الله", "مصلي الفجر في ذمه الله")["pass"])

    expect("فرق التشكيل بيتقارن لما الـASR بيرجّع تشكيل",
           not compare("مَنْ صَلَّى", "مِنْ صَلَّى")["pass"])

    expect("التشكيل بيتكشف", has_diacritics("مَنْ صَلَّى الصُّبْحَ") and not has_diacritics("من صلى الصبح"))
    expect("المقاطع المشكّلة بتتجمع للدليل",
           diacritic_fragments("رمضان كريم، مَنْ صَلَّى") == ["مَنْ", "صَلَّى"])
    expect("المفتاح الناقص = missing (FAIL مش مش منطبق)", quote_declaration({})[0] == "missing")
    expect("المفتاح موجود وفاضي = empty", quote_declaration({"quoted_text": []})[0] == "empty")
    expect("المفتاح فيه نص = present", quote_declaration({"quoted_text": ["نص"]})[0] == "present")
    expect("ترانSCRIPT فاضي = FAIL مش عدّى (صوت مالوش كلام)",
           empty_transcript_note("") is not None
           and empty_transcript_note("   \n ") is not None
           and empty_transcript_note("كلام مسموع") is None)

    print("--")
    if failures:
        print(f"اختبارات فاشلة: {len(failures)}")
        return 1
    # اختيار «أحدث باقة» — ١ يناير ٢٠٢٧: رن مجدول اختار باقة ٣٠ ديسمبر وهو مش
    # عارف إنه على شجرة قديمة. الدالة نفسها سليمة (بتختار بالأحدث اسمًا)، فالاختبار
    # ده بيثبت السلوك ويمنع أي تراجع، والحارس الحقيقي على التاريخ في الـworkflow.
    import tempfile as _tf
    import shutil as _sh
    _root = Path(_tf.mkdtemp())
    try:
        for _n in ("2026-12-28-daily", "2026-12-30-daily", "2027-01-01-daily"):
            _d = _root / "deliveries" / _n
            _d.mkdir(parents=True)
            (_d / "manifest.json").write_text(json.dumps({"package_id": _n}), encoding="utf-8")
        expect("أحدث باقة بتختار الأحدث بالاسم مش الأول في القرص",
               find_latest_package(_root).name == "2027-01-01-daily")
        _bad = _root / "deliveries" / "2027-01-02-daily"
        _bad.mkdir(parents=True)
        (_bad / "manifest.json").write_text("{broken", encoding="utf-8")
        expect("باقة مانيفستها مكسور بتتخطى مش بتوقف الاختيار",
               find_latest_package(_root).name == "2027-01-01-daily")
        (_root / "deliveries" / "2027-01-01-daily" / "manifest.json").unlink()
        expect("باقة من غير مانيفست مش بتتحسب",
               find_latest_package(_root).name == "2026-12-30-daily")
    finally:
        _sh.rmtree(_root, ignore_errors=True)

    print("كل الاختبارات عدّت ✓")
    return 0


# ---------------------------------------------------------------- main

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="بوابة النص المقتبس: اللي اتقال في الصوت مقابل النص المعتمد")
    parser.add_argument("--package", help="مجلد الباقة (مثال deliveries/2026-12-30-daily)")
    parser.add_argument("--latest", action="store_true", help="أحدث باقة فيها نص مقتبس وصوت")
    parser.add_argument("--root", default=".", help="جذر الريبو (افتراضي: .)")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"موديل faster-whisper (افتراضي: {DEFAULT_MODEL})")
    parser.add_argument("--lang", default=DEFAULT_LANG, help="لغة الـASR (افتراضي: ar)")
    parser.add_argument("--transcript", help="نص مسموع جاهز بدل تشغيل الـASR (للاختبار من غير موديل)")
    parser.add_argument("--record", action="store_true", help="يكتب qc_result.json جوّه الباقة")
    parser.add_argument("--json-out", help="مسار ملف JSON للنتيجة")
    parser.add_argument("--self-test", action="store_true", help="اختبارات المقارنة نفسها")
    parser.add_argument("--print-latest", action="store_true", help="يطبع مسار أحدث باقة فيها نص مقتبس ويخرج (للاستخدام في الـworkflow)")
    args = parser.parse_args(argv)

    if args.self_test:
        return self_test()

    if args.print_latest:
        found = find_latest_package(Path(args.root).resolve())
        if not found:
            return 2
        print(found.relative_to(Path(args.root).resolve()) if found.is_relative_to(Path(args.root).resolve()) else found)
        return 0

    root = Path(args.root).resolve()
    if args.package:
        pkg = (root / args.package).resolve() if not Path(args.package).is_absolute() else Path(args.package)
    elif args.latest:
        found = find_latest_package(root)
        if not found:
            print("::error::مفيش باقة مانيفستها سليم", file=sys.stderr)
            return 2
        pkg = found
    else:
        parser.error("لازم --package أو --latest أو --self-test")
        return 2

    try:
        result = check_package(pkg, args.model, args.lang, args.transcript)
    except Exception as exc:  # noqa: BLE001
        # الرسالة لوحدها مش كفاية: ١ يناير ٢٠٢٧ قعدنا ندوّر على سبب
        # «open() got an unexpected keyword argument» من غير traceback.
        import traceback
        traceback.print_exc()
        print(f"::error::البوابة مش قادرة تفحص: {exc}", file=sys.stderr)
        return 2

    print_report(result)
    emit_annotations(result)

    payload = json.dumps(result, ensure_ascii=False, indent=2)
    if args.json_out:
        Path(args.json_out).write_text(payload, encoding="utf-8")
    if args.record:
        (Path(result["package"]) / "qc_result.json").write_text(payload, encoding="utf-8")

    if result["verdict"] == "fail":
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
