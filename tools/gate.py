#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بوابة التسليم — أمر واحد بيعدّي على كل فحوصات الباقة قبل ما تتبعت لصاحب المشروع.
لو أي فحص وقع، الأمر بيرجع بكود غير صفري والمخرج مبيتبعتش.

الاستخدام:
    python3 tools/gate.py --package <مجلد الباقة>
    python3 tools/gate.py --package <مجلد الباقة> --json
    python3 tools/gate.py --package <مجلد الباقة> --log docs/ERROR-LOG.md --min-coverage 0

شوف README.md لنفس المجلد لشكل manifest.json.
"""

import argparse
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import props as propscheck  # فحص الـprops: ممنوع كأس خمر/ديكانتر (شوف tools/props.py)
import timeofday as tod  # فحص وقت الصورة = وقت السطر (شوف tools/timeofday.py)

# ---------------------------------------------------------------- ثوابت المشروع

CAIRO = timezone(timedelta(hours=2))          # EET — القاهرة
VERSE_CARD_MAX_SHARE = 0.35                     # أقصى نسبة لكارت الآية من مدة الـwav (مراجعة #228)
COUNTER_TARGET = datetime(2027, 2, 7, 17, 0, tzinfo=CAIRO)  # لحظة صفر العدّاد (غروب ٧ فبراير)
COUNTER_FLIP_WARN_MIN = 90                    # قرب لحظة القلب: محتاج قراءة حية حديثة
LIVE_READ_MAX_AGE_MIN = 60

AR_DIGITS = "٠١٢٣٤٥٦٧٨٩"
AR_DIGIT_MAP = {c: str(i) for i, c in enumerate(AR_DIGITS)}

HIJRI_MONTHS = [
    "محرم", "صفر", "ربيع الأول", "ربيع الاول", "ربيع الآخر", "ربيع الثاني",
    "جمادى الأولى", "جمادى الاولى", "جمادى الآخرة", "جمادى الثانية",
    "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
]
GREG_MONTHS = [
    "يناير", "فبراير", "مارس", "أبريل", "ابريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "اغسطس", "سبتمبر", "أكتوبر", "اكتوبر", "نوفمبر", "ديسمبر",
]

# أرقام مكتوبة بالحروف — ممنوعة، لازم أرقام
SPELLED_NUMBERS = [
    "واحد", "واحدة", "اتنين", "اثنين", "اثنتين", "تلاتة", "ثلاثة", "أربعة", "اربعة",
    "خمسة", "ستة", "سبعة", "تمانية", "ثمانية", "تسعة", "عشرة", "عشر",
    "عشرين", "ثلاثين", "تلاتين", "أربعين", "اربعين", "خمسين", "ستين", "سبعين",
    "تمانين", "ثمانين", "تسعين", "مائة", "ميه", "ألف", "الف",
]

MUSIC_KINDS = {"music", "instrumental", "موسيقى", "موسيقي"}
VOICE_KINDS = {"voice", "voiceover", "vo", "فويس", "صوت"}

NOW = None

EXIT_PASS = 0
EXIT_FAIL = 1
EXIT_USAGE = 2


# ---------------------------------------------------------------- أدوات مساعدة

def log(msg=""):
    print(msg, flush=True)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def to_int_ar(s):
    """أي أرقام إنجليزي في النص تتحول لعربي-هندي."""
    return "".join(AR_DIGIT_MAP.get(c, c) for c in str(s))


def num_to_ar(n):
    return "".join(AR_DIGITS[int(c)] for c in str(int(n)))


def ar_to_int(s):
    out = "".join(AR_DIGIT_MAP.get(c, c) for c in s)
    return int(re.sub(r"[^0-9]", "", out) or 0)


def has_ascii_digit(s):
    return bool(re.search(r"[0-9]", s))


def run(cmd):
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return p.returncode, p.stdout, p.stderr


def ffprobe_json(path):
    code, out, err = run([
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(path),
    ])
    if code != 0:
        raise RuntimeError(f"ffprobe فشل على {path}: {err.strip()[:300]}")
    return json.loads(out)


# ---------------------------------------------------------------- كشف اللوجو

def _integral(x):
    import numpy as np
    return np.pad(x.cumsum(0).cumsum(1), ((1, 0), (1, 0)))


def _ncc_map(img, tmpl):
    """تطابق معياري (normalized cross correlation) عبر FFT — بيرجع خريطة بنفس مقاس المواضع الصالحة."""
    import numpy as np
    img = img.astype(np.float32)
    tmpl = tmpl.astype(np.float32)
    th, tw = tmpl.shape
    ih, iw = img.shape
    t = tmpl - tmpl.mean()
    tnorm = math.sqrt(float((t * t).sum())) + 1e-9
    fh, fw = ih + th - 1, iw + tw - 1
    F = np.fft.rfft2(img, s=(fh, fw))
    T = np.fft.rfft2(t[::-1, ::-1], s=(fh, fw))
    corr = np.fft.irfft2(F * T, s=(fh, fw))[th - 1:ih, tw - 1:iw]
    I = _integral(img)
    I2 = _integral(img * img)
    S1 = I[th:, tw:] - I[:-th, tw:] - I[th:, :-tw] + I[:-th, :-tw]
    S2 = I2[th:, tw:] - I2[:-th, tw:] - I2[th:, :-tw] + I2[:-th, :-tw]
    n = float(th * tw)
    mean = S1 / n
    ss = np.maximum(S2 - n * mean * mean, 0)
    den = np.sqrt(ss) * tnorm
    out = np.where(den > 1e-5, corr / np.maximum(den, 1e-5), 0.0)
    return np.clip(out, -1, 1)


def _gold_map(im, blur=1.2):
    """خريطة الذهبي: البكسلات اللي لونها دهبي/نحاسي. النصوص البيضا والرمادي مش بتظهر فيها."""
    import numpy as np
    from PIL import Image, ImageFilter
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255.0
    mx = a.max(2)
    mn = a.min(2)
    d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    hue = np.zeros_like(mx)
    idx = d > 1e-6
    rmax = idx & (mx == r)
    gmax = idx & (mx == g) & ~rmax
    bmax = idx & ~rmax & ~gmax
    hue[rmax] = (60 * ((g - b) / np.maximum(d, 1e-6)))[rmax] % 360
    hue[gmax] = (60 * (2 + (b - r) / np.maximum(d, 1e-6)))[gmax]
    hue[bmax] = (60 * (4 + (r - g) / np.maximum(d, 1e-6)))[bmax]
    m = ((hue >= 22) & (hue <= 70) & (sat >= 0.28) & (mx >= 0.22)).astype(np.float32)
    return np.asarray(
        Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    ).astype(np.float32) / 255.0


def _peaks(m, thr, sepy, sepx, k=12):
    import numpy as np
    h, w = m.shape
    out = []
    mm = m.copy()
    for _ in range(k):
        idx = int(np.argmax(mm))
        y, x = divmod(idx, w)
        v = float(mm[y, x])
        if v < thr:
            break
        out.append((round(v, 3), int(x), int(y)))
        mm[max(0, y - sepy):y + sepy + 1, max(0, x - sepx):x + sepx + 1] = -1
    return out


class LogoDetector:
    """بيدوّر على اللوجو في الفريم بمقاييس مختلفة، على خريطة الذهبي.

    بيرجع (عدد اللوجوهات، أفضل درجة، قايمة النقر).
    """

    # المقاييس الصغيرة (٠٫١٠–٠٫٢٨) اتضافت ١ يناير ٢٠٢٧: اللوجو اللي فوق النص
    # في مقدمة الريل عرضه ~٥٠ بكسل عند عرض العمل ٥٤٠، وأصغر مقياس كان ٠٫٤
    # (= ٢٠٥ بكسل للتيمبليت ٥١٢) — يعني المدقق ما كانش بيشوفه أصلًا وبيقول
    # «مفيش لوجو» في فريم اللوجو فيه. ريل ١ يناير: ١٦ فريم من ٢٧ كانوا بيتقروا
    # غلط. القياس على ٦ سلبيات حقيقية (خلفية · ضوضاء · تدرّج · نص ذهبي · شاشة
    # الموبايل · صورة من غير لوجو) = ٠٫٠٠٠ كلهم، فمفيش إيجابيات كدب.
    SCALES = (0.10, 0.14, 0.18, 0.22, 0.28, 0.4, 0.5, 0.62, 0.75, 0.9, 1.05, 1.25, 1.5)
    WORK_WIDTH = 540
    PRESENT = 0.45       # أقل درجة تتحسب لوجو موجود
    DUP_ABS = 0.60       # أقل درجة تتحسب لوجو تاني
    DUP_REL = 0.88       # أو نسبة من أفضل درجة في نفس الفريم

    def __init__(self, template_path):
        from PIL import Image
        self._Image = Image
        t = Image.open(template_path).convert("RGB")
        self.tw, self.th = t.size
        self.tpl = Image.fromarray((_gold_map(t) * 255).astype("uint8"))

    REFINE_STEPS = (-14, -12, -10, -8, -6, -4, -3, -2, 2, 3, 4, 6, 8, 10, 12, 14)

    def _refine_scale(self, gm, cand, H, W):
        """أعلى درجة حوالين مقياس مرشح (±١٤٪) — بتفرّق بين لوجو صغير ومفيش لوجو."""
        _v, _x, _y, tw0 = cand
        s0 = tw0 / float(self.tw)
        best = 0.0
        for k in self.REFINE_STEPS:
            tw, th = int(self.tw * s0 * (1 + k / 100.0)), int(self.th * s0 * (1 + k / 100.0))
            if tw < 20 or th >= H or tw >= W:
                continue
            t = np_asarray_resize(self.tpl, (tw, th))
            if float(t.std()) < 0.05:
                continue
            best = max(best, float(_ncc_map(gm, t).max()))
        return best

    def detect(self, frame_path):
        Image = self._Image
        im = Image.open(frame_path).convert("RGB")
        w, h = im.size
        W = self.WORK_WIDTH
        H = int(h * W / w)
        small = im.resize((W, H), Image.LANCZOS)
        gm = _gold_map(small)

        cands = []
        for s in self.SCALES:
            tw, th = int(self.tw * s), int(self.th * s)
            if tw < 20 or th >= H or tw >= W:
                continue
            t = np_asarray_resize(self.tpl, (tw, th))
            if float(t.std()) < 0.05:
                continue
            m = _ncc_map(gm, t)
            for v, x, y in _peaks(m, self.PRESENT - 0.10, max(8, th // 3), max(8, tw // 3)):
                cands.append((v, x, y, tw))

        if not cands:
            return 0, 0.0, []

        cands.sort(reverse=True)
        keep = []
        for v, x, y, tw in cands:
            if all(abs(x - k[1]) > 0.55 * tw or abs(y - k[2]) > 0.55 * tw for k in keep):
                keep.append((v, x, y, tw))

        primary = keep[0][0]
        # تدقيق المقياس: الشبكة الخشنة بتقفز من ٠٫٢٨ لـ٠٫٤، ومقياس اللوجو الحقيقي
        # ممكن يقع بينهم. كوفر ١ يناير الرأسي (١٠٨٠×١٩٢٠) طلع ٠٫٣٩٩ عند ٠٫٤
        # و٠٫٩١٤ عند ٠٫٣٦٤ — يعني اللوجو موجود والمدقق كان بيقوله «مفيش».
        # التدقيق بيشتغل بس لما الدرجة تبقى قريبة من الحد، مش على كل فريم.
        if self.PRESENT - 0.15 <= primary < self.PRESENT:
            primary = max(primary, self._refine_scale(gm, keep[0], H, W))
        if primary < self.PRESENT:
            return 0, primary, keep[:3]
        dup_thr = max(self.DUP_ABS, self.DUP_REL * primary)
        dups = [k for k in keep[1:] if k[0] >= dup_thr]
        return 1 + len(dups), primary, keep[:4]


def np_asarray_resize(pil_img, size):
    import numpy as np
    from PIL import Image
    return np.asarray(pil_img.resize(size, Image.LANCZOS)).astype(np.float32) / 255.0


def extract_frames(video, outdir, fps=2.0):
    Path(outdir).mkdir(parents=True, exist_ok=True)
    code, out, err = run([
        "ffmpeg", "-v", "error", "-y", "-i", str(video),
        "-vf", f"fps={fps}", str(Path(outdir) / "f%04d.png"),
    ])
    if code != 0:
        raise RuntimeError(f"ffmpeg فشل في استخراج الفريمات: {err.strip()[:300]}")
    return sorted(Path(outdir).glob("f*.png"))


# ---------------------------------------------------------------- الفحوصات

class Result:
    def __init__(self, code, title, ok, details=None, fix=None, fatal=True):
        self.code = code
        self.title = title
        self.ok = ok
        self.details = details or []
        self.fix = fix
        self.fatal = fatal

    def as_dict(self):
        return {
            "code": self.code, "title": self.title, "ok": self.ok,
            "details": self.details, "fix": self.fix, "fatal": self.fatal,
        }


def check_numbers(pkg, manifest, caption):
    """١) أرقام عربي-هندي، ورقم العدّاد مطابق للعداد وقت النشر."""
    details = []
    ok = True

    text = caption + "\n" + "\n".join(manifest.get("screen_text", []))
    text_no_url = re.sub(r"https?://\S+", " ", text)
    # أكواد الرخص (CC0 / CC BY 4.0 / SIL OFL) مش أرقام يقراها حد — بتتشال قبل الفحص
    text_no_url = re.sub(
        r"\b(CC[ -]?BY(?:[ -]SA)?(?:[ -]?\d(?:\.\d)?)?|CC0|SIL[ -]OFL|OFL|MIT)\b",
        " ", text_no_url, flags=re.I)

    ascii_hits = re.findall(r"[0-9]+", text_no_url)
    if ascii_hits:
        ok = False
        details.append("في أرقام إنجليزي (0-9): " + "، ".join(sorted(set(ascii_hits))[:6]))

    ar_nums = re.findall(r"[٠-٩]+", text_no_url)
    if not ar_nums:
        ok = False
        details.append("مفيش أي رقم عربي-هندي في الكابشن ولا في نص الشاشة")

    spelled = [w for w in SPELLED_NUMBERS if re.search(rf"(?<![\u0621-\u064A]){re.escape(w)}(?![\u0621-\u064A])", text_no_url)]
    if spelled:
        # كلمة عدد معلنة في voice.allowed_numbers بسبب مكتوب مش مخالفة — الإعلان بيمشي في كل الفحوصات
        allowed_nums, no_reason = _allowed_numbers(manifest)
        blocked, declared = [], []
        for word in sorted(set(spelled)):
            value = _num_value(_norm_ar(word))
            if value is not None and value in allowed_nums:
                declared.append(word)
            else:
                blocked.append(word)
        if blocked:
            ok = False
            details.append("أرقام مكتوبة بالحروف: " + "، ".join(blocked[:6]))
        if declared:
            details.append("أرقام بالحروف معلنة بمراجعة (voice.allowed_numbers): " + "، ".join(declared[:6]))
        if no_reason:
            ok = False
            details.append("إعلان من غير سبب مكتوب: " + "، ".join(to_int_ar(str(n)) for n in no_reason[:6]))

    # العدّاد: مطابقة الرقم المتوقع للحظة النشر
    counter = manifest.get("counter", {}) or {}
    publish_at = parse_dt(counter.get("publish_at") or manifest.get("publish_at"))
    declared_days = counter.get("days")
    if publish_at is None:
        ok = False
        details.append("مفيش publish_at في الـmanifest — مش قادر أتحقق من العدّاد")
    else:
        expected = expected_counter_days(publish_at)
        if declared_days is None:
            ok = False
            details.append("مفيش counter.days في الـmanifest")
        elif int(declared_days) != expected:
            ok = False
            details.append(
                f"الرقم المعلن {num_to_ar(declared_days)} لكن العدّاد المتوقع للحظة "
                f"{publish_at:%Y-%m-%d %H:%M} هو {num_to_ar(expected)}"
            )
        else:
            details.append(
                f"العدّاد: {num_to_ar(expected)} يوم للحظة {publish_at:%Y-%m-%d %H:%M} — مطابق"
            )

        # قرب لحظة القلب: لازم قراءة حية حديثة
        mins_to_flip = minutes_to_flip(publish_at)
        if mins_to_flip < COUNTER_FLIP_WARN_MIN:
            live_at = parse_dt(counter.get("live_read_at"))
            if live_at is None:
                ok = False
                details.append(
                    f"النشر قبل قلب العدّاد بـ{int(mins_to_flip)} دقيقة — لازم قراءة حية "
                    "(counter.live_read_at) حديثة"
                )
            else:
                if live_at > (NOW or datetime.now(CAIRO)):
                    ok = False
                    details.append(
                        f"القراءة الحية متسجلة في المستقبل ({live_at:%H:%M}) — لسه ما حصلتش. "
                        "أعد تشغيل البوابة بعد ما تقرا العداد فعلًا"
                    )
                    live_at = None
                age = abs((publish_at - live_at).total_seconds()) / 60 if live_at else 0
                if live_at is None:
                    pass
                elif age > LIVE_READ_MAX_AGE_MIN:
                    ok = False
                    details.append(
                        f"القراءة الحية عمرها {int(age)} دقيقة وقت النشر — لازم أقل من "
                        f"{LIVE_READ_MAX_AGE_MIN} دقيقة لقرب لحظة القلب"
                    )
                else:
                    details.append(f"قراءة حية حديثة ({int(age)} دقيقة قبل النشر) ✓")

        # الرقم في الكابشن لازم يطابق
        if declared_days is not None:
            want = num_to_ar(declared_days)
            if want not in caption:
                ok = False
                details.append(f"رقم العدّاد {want} مش موجود في نص الكابشن")

    return Result("numbers", "الأرقام والعدّاد", ok, details,
                  fix="اكتب الرقم بالأرقام العربية الهندية وخليه مطابق للعداد في لحظة النشر")


# ---------------------------------------------------------------- الحروف الممنوعة (من الإعدادات)

def load_gate_config(pkg, opts):
    """إعدادات البوابة (الحروف الممنوعة) — من الباقة أو من جذر الريبو جنب pace_reference.json."""
    # الباقة مش من حقها تحدد إعدادات البوابة: اتشال pkg/gate_config.json من الترتيب.
    for cand in (getattr(opts, "gate_config", None),
                 Path(__file__).resolve().parent.parent / "gate_config.json"):
        if not cand:
            continue
        path = Path(cand)
        if not path.is_absolute():
            path = pkg / path
        if path.exists():
            try:
                return json.loads(path.read_text(encoding="utf-8")), str(path)
            except Exception:
                return None, str(path)
    return None, ""


def check_package_config(pkg, opts):
    """الباقة مش من حقها تفرض إعدادات البوابة (حروف ممنوعة / بصمة لوجو / مرجع سرعة)."""
    bad = [n for n in ("gate_config.json", "pace_reference.json") if (Path(pkg) / n).exists()]
    if bad:
        return Result("pkgconfig", "مفيش إعدادات بوابة جوه الباقة", False,
                      ["الباقة فيها " + " و".join(bad) +
                       " — مش من حقها تحدد charset ولا logo_template.sha256 ولا pace_reference"],
                      fix="شيل الملفات دي من الباقة؛ الإعدادات من الريبو أو --gate-config / --pace-reference للتشغيل اليدوي")
    return Result("pkgconfig", "مفيش إعدادات بوابة جوه الباقة", True,
                  ["الباقة مفيهاش gate_config.json ولا pace_reference.json ✓"])


CHARSET_SKIP_KEYS = {"path", "sha256", "url", "href", "src", "file", "license_url", "id"}


def _walk_texts(node, label, out):
    """كل النصوص في الـmanifest بمسمّاها، عشان الفحص يغطي أي حقل مش الكابشن بس."""
    if isinstance(node, str):
        out.append((label or "manifest", node))
        return
    if isinstance(node, dict):
        for k, v in node.items():
            if str(k).lower() in CHARSET_SKIP_KEYS:
                continue
            _walk_texts(v, f"{label}.{k}" if label else str(k), out)
        return
    if isinstance(node, list):
        for i, v in enumerate(node):
            _walk_texts(v, f"{label}[{i}]", out)


def check_charset(pkg, manifest, caption, opts):
    """٧) مفيش حروف فارسي/أوردو في أي نص عربي — القائمة في gate_config.json مش في الكود."""
    cfg, cfg_path = load_gate_config(pkg, opts)
    if not cfg or not cfg.get("forbidden_chars"):
        return Result("charset", "حروف عربية سليمة (مفيش فارسي/أوردو)", False,
                      ["مفيش gate_config.json بقائمة forbidden_chars — مفيش فحص من غير قائمة معتمدة"],
                      fix="حط gate_config.json جنب pace_reference.json وفيه قائمة الحروف الممنوعة")

    forbidden = {}
    for item in cfg["forbidden_chars"]:
        ch = (item.get("char") or "").strip()
        if ch:
            forbidden[ch] = (item.get("name") or "", item.get("code") or f"U+{ord(ch):04X}",
                             item.get("replace_with") or "")

    texts = [("الكابشن", caption)]
    _walk_texts(manifest, "manifest", texts)
    hits, scanned = [], 0
    for label, text in texts:
        if not text or not re.search(r"[\u0600-\u06FF]", text):
            continue
        scanned += 1
        for idx, ch in enumerate(text):
            info = forbidden.get(ch)
            if not info:
                continue
            name, code, right = info
            around = text[max(0, idx - 14):idx + 14].replace("\n", " ").strip()
            hits.append(f"{label}: «{around}» — فيه {ch} ({code} {name}) بدل «{right}»")
    hits = list(dict.fromkeys(hits))
    if not hits:
        return Result("charset", "حروف عربية سليمة (مفيش فارسي/أوردو)", True,
                      [f"اتفحص {to_int_ar(scanned)} نص عربي — مفيش حروف ممنوعة ✓ ({Path(cfg_path).name})"])
    details = hits[:8]
    if len(hits) > 8:
        details.append(f"و{to_int_ar(len(hits) - 8)} موضع تاني بنفس المشكلة")
    return Result("charset", "حروف عربية سليمة (مفيش فارسي/أوردو)", False, details,
                  fix="بدّل الحرف بالفارسي اللي بيشبهه حسب replace_with في gate_config.json")


# ---------------------------------------------------------------- أرقام الإسناد المنطوقة

# التطبيع للمقارنة بس (مش لقاعدة المحتوى): بيشيل التشكيل كله — والشدة جزء منه —
# لأن المقارنة بين اللي اتسمع واللي مكتوب مش بتفرق بالشدة. قاعدة المحتوى في
# `check_caption` ليها مدى تاني (الشدة مسموحة، الحركات ممنوعة — قرار ٣١ ديسمبر).
AR_DIACRITICS = re.compile(r"[\u064B-\u0652\u0670\u0640]")


def _norm_ar(word):
    w = AR_DIACRITICS.sub("", word)
    w = re.sub("[أإآٱ]", "ا", w)
    return w.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")


# الأرقام بالحروف بالتركيب المصري — «سبع مية سبعة وأربعين» = ٧٤٧
NUM_WORDS = {
    # آحاد
    "واحد": 1, "واحده": 1, "اتنين": 2, "اثنين": 2, "اثنتين": 2,
    "تلات": 3, "تلاته": 3, "ثلاث": 3, "ثلاثه": 3,
    "اربع": 4, "اربعه": 4, "خمس": 5, "خمسه": 5, "ست": 6, "سته": 6,
    "سبع": 7, "سبعه": 7, "تمان": 8, "تمانيه": 8, "ثمان": 8, "ثمانيه": 8,
    "تسع": 9, "تسعه": 9, "عشر": 10, "عشره": 10,
    # ١١–١٩
    "حداشر": 11, "احداشر": 11, "اتناشر": 12, "اتنعشر": 12,
    "تلتاشر": 13, "تلطاشر": 13, "تلاتاشر": 13, "اربعطاشر": 14, "اربعطش": 14,
    "خمستاشر": 15, "خمسطاشر": 15, "ستاشر": 16, "سبعتاشر": 17,
    "تمنتاشر": 18, "تمنتعشر": 18, "تسعتاشر": 19, "تسعطاشر": 19,
    # عشرات
    "عشرين": 20, "تلاتين": 30, "ثلاثين": 30, "اربعين": 40, "خمسين": 50,
    "ستين": 60, "سبعين": 70, "تمانين": 80, "ثمانين": 80, "تسعين": 90,
    # مئات
    "ميه": 100, "مايه": 100, "مئه": 100, "ميتين": 200, "ميتان": 200,
    "تلتميه": 300, "تلتمائه": 300, "ثلاثمئه": 300, "ربعميه": 400, "اربعميه": 400,
    "خمسميه": 500, "ستميه": 600, "سبعميه": 700, "تمنميه": 800, "ثمانميه": 800,
    "تسعميه": 900,
    # آلاف
    "الف": 1000, "الاف": 1000,
}

ISNAD_WORDS = (
    "رواه", "رواة", "البخاري", "مسلم", "الترمذي", "ابو داود", "النسائي",
    "ابن ماجه", "ابن ماجة", "الدارمي", "البيهقي", "الحاكم", "احمد",
    "ايه", "سوره", "حديث", "رقم", "الايه", "الحديث",
)


def _tokens(text):
    """كلمات النص بعد التطبيع، مع مكانها في النص الأصلي."""
    out = []
    for m in re.finditer(r"[^\s،؛:.!؟«»()\[\]\"']+", text):
        raw = m.group(0)
        out.append((_norm_ar(raw).strip("،؛:.!؟"), raw, m.start()))
    return [t for t in out if t[0]]


def _num_value(token):
    """قيمة الكلمة لو هي رقم بالحروف — وبتشيل «و» في الأول."""
    t = token
    if t not in NUM_WORDS and t.startswith("و") and len(t) > 2:
        t = t[1:]
    return NUM_WORDS.get(t)


def spelled_numbers(text):
    """كل مجموعة أرقام مكتوبة بالحروف → [(value, surface, أول كلمة فيها)]."""
    toks = _tokens(text)
    found, run, run_surface, run_start = [], [], [], None

    def flush():
        nonlocal run, run_surface, run_start
        if not run:
            return
        pending = total = 0
        for v in run:
            if v in (100, 1000) and 1 <= pending <= 9:
                total += pending * v
                pending = 0
            elif v == 10 and 1 <= pending <= 9:
                pending = 10 + pending
            else:
                pending += v
        found.append((total + pending, " ".join(run_surface), run_start))
        run, run_surface, run_start = [], [], None

    for i, (norm, raw, _pos) in enumerate(toks):
        v = _num_value(norm)
        if v is None:
            flush()
            continue
        if run_start is None:
            run_start = i
        run.append(v)
        run_surface.append(raw)
    flush()
    return found


def digit_numbers(text):
    """الأرقام المكتوبة بصريح الرقم (عربي-هندي أو إنجليزي) → [(value, surface, index)]."""
    toks = _tokens(text)
    out = []
    for i, (_norm, raw, _pos) in enumerate(toks):
        if re.fullmatch(r"[٠-٩]+|[0-9]+", raw):
            try:
                out.append((int(to_int_ar(raw)), raw, i))
            except ValueError:
                continue
    return out


def numbers_in(text):
    """كل الأرقام في نص: صريحة + بالحروف → [(value, surface, kind)]."""
    items = []
    for value, surface, _i in digit_numbers(text):
        items.append((value, surface, "رقم صريح"))
    for value, surface, _i in spelled_numbers(text):
        items.append((value, surface, "مكتوب بالحروف"))
    return items


def isnad_numbers(text, exclude=()):
    """أرقام الإسناد: رقم في نفس السطر وجنب كلمة إسناد (رواه / البخاري / آية / سورة / رقم ...)."""
    words = ISNAD_WORDS
    exclude = {v for v in exclude if v is not None}
    out, seen = [], set()
    for line in text.splitlines():
        toks = _tokens(line)
        if not toks:
            continue
        isnad_pos = [i for i, (norm, _r, _p) in enumerate(toks)
                     if any(w in norm for w in words)]
        if not isnad_pos:
            continue
        candidates = [(v, surf, i) for v, surf, i in digit_numbers(line)]
        candidates += [(v, surf, i) for v, surf, i in spelled_numbers(line)]
        for value, surface, idx in candidates:
            if value in exclude or value in seen:
                continue
            if any(abs(idx - j) <= 3 for j in isnad_pos):
                out.append((value, surface))
                seen.add(value)
    return out


def spoken_text(manifest):
    """اللي بيتنطق فعلًا: voice.script، أو voice.lines لو السكريبت مش موجود."""
    voice = manifest.get("voice") or {}
    script = (voice.get("script") or "").strip()
    if script:
        return script, "voice.script"
    lines = voice.get("lines") or []
    texts = []
    for line in lines:
        if isinstance(line, dict):
            if line.get("text"):
                texts.append(str(line["text"]))
        elif isinstance(line, str):
            texts.append(line)
    if texts:
        return "\n".join(texts), "voice.lines"
    return "", ""


def _allowed_numbers(manifest):
    """الأرقام المعلنة في voice.allowed_numbers — لازم كل واحد سبب مكتوب."""
    voice = manifest.get("voice") or {}
    raw = voice.get("allowed_numbers") or []
    allowed, missing_reason = set(), []
    for item in raw:
        if isinstance(item, dict):
            value = item.get("number", item.get("value"))
            reason = str(item.get("reason") or "").strip()
            if value is None:
                continue
            try:
                num = int(to_int_ar(str(value)))
            except ValueError:
                continue
            if len(reason) < 3:
                missing_reason.append(num)
            else:
                allowed.add(num)
        else:
            # رقم من غير سبب مكتوب — مش معتمد
            try:
                missing_reason.append(int(to_int_ar(str(item))))
            except ValueError:
                continue
    return allowed, missing_reason


def check_refnums(pkg, manifest, caption):
    """٨) أرقام الإسناد: على الشاشة بس — مش في الفويس. وأي رقم منطوق لازم يكون العدّاد أو معلن."""
    details = []
    ok = True

    has_media = any(str(f.get("kind", "")).lower() in ("video", "audio")
                    for f in manifest.get("files", []))
    if not has_media:
        return Result("refnums", "أرقام الإسناد المنطوقة", True,
                      ["مفيش فيديو ولا صوت في الباقة — فحص الأرقام المنطوقة مش منطبق"], fatal=False)

    text, source = spoken_text(manifest)
    if not text:
        return Result("refnums", "أرقام الإسناد المنطوقة", False,
                      ["الباقة فيها صوت ومفيش voice.script ولا voice.lines — مش قادر أتحقق من اللي اتنطق"],
                      fix="سجّل النص المنطوق في voice.script (أو voice.lines) عشان الفحص يشتغل")

    counter = manifest.get("counter") or {}
    days = counter.get("days")
    try:
        days_num = int(to_int_ar(str(days))) if days is not None else None
    except ValueError:
        days_num = None

    allowed, no_reason = _allowed_numbers(manifest)
    if no_reason:
        ok = False
        details.append("أرقام معلنة في voice.allowed_numbers من غير سبب مكتوب: "
                       + "، ".join(to_int_ar(str(n)) for n in no_reason))

    spoken = numbers_in(text)
    if not spoken:
        details.append(f"مفيش أرقام منطوقة في {source} ✓")
    else:
        for value, surface, kind in spoken:
            label = to_int_ar(str(value))
            if days_num is not None and value == days_num:
                details.append(f"{label} («{surface}»، {kind}) = رقم العدّاد ✓")
                continue
            if value in allowed:
                details.append(f"{label} («{surface}»، {kind}) معلن في voice.allowed_numbers ✓")
                continue
            ok = False
            details.append(f"{label} («{surface}»، {kind}) منطوق ومش رقم العدّاد ومش معلن في voice.allowed_numbers")

    if days_num is None:
        ok = False
        details.append("مفيش counter.days في الـmanifest — مفيش رقم عدّاد معتمد أطابق عليه")

    # التقاطع: رقم إسناد على الشاشة/الكابشن وبيتنطق كمان = FAIL
    screen = "\n".join(str(x) for x in (manifest.get("screen_text") or []))
    isnad = isnad_numbers(caption + "\n" + screen, exclude=[days_num])
    if isnad:
        spoken_values = {v for v, _s, _k in spoken}
        overlap = [(v, s) for v, s in isnad if v in spoken_values]
        if overlap:
            ok = False
            for value, surface in overlap[:6]:
                extra = " (وهو معلن في allowed_numbers — التصريح مش بيمشي رقم الإسناد)" \
                    if value in allowed else ""
                details.append(
                    f"رقم إسناد {to_int_ar(str(value))} («{surface}») موجود على الشاشة/الكابشن "
                    f"واتنطق في الفويس — الرقم على الشاشة بس{extra}"
                )
        else:
            details.append(f"أرقام الإسناد على الشاشة ({to_int_ar(len(isnad))}) مش منطوقة ✓")

    return Result("refnums", "أرقام الإسناد المنطوقة", ok, details,
                  fix="شيل رقم الإسناد من voice.script (خليه على الشاشة بس)، ولو محتاج تنطق رقم "
                      "غير رقم العدّاد سجّله في voice.allowed_numbers بسبب مكتوب")


# ---- النسبة الدينية: مفيش نسبة على نص مش متحقق (بند ٧٢ — ١ يناير ٢٠٢٧) ----
#
# العيب اللي بيمنعه: عيّنة اتبعتت لصاحب المشروع وفيها سطر «صحيح مسلم» تحت نص
# مؤقت كتبه المهندس لقياس المسافات. السطر كان بيبان حديث وهو مش حديث. السبب إن
# النسبة كانت حرة: أي حد يكتب اسم مصدر تحت أي كلام. الفحص بيقفل ده: أي نسبة
# لازم النص المقتبس نفسه يكون معلن في quoted_text، ومصدره ووقت التحقق مسجلين.
ATTRIBUTION_MARKERS = (
    "صحيح مسلم", "صحيح البخاري", "رواه", "متفق عليه", "أخرجه",
    "البخاري", "الترمذي", "النسائي", "ابن ماجه", "أبو داود",
    "قال تعالى", "قال رسول الله", "﴿", "﴾",
)


def _attr_norm(text):
    return _norm_ar(str(text))


# كلمات بتتشال من الاقتباس قبل الحكم عليه: أسماء المصادر وأرقام الإسناد.
# سبب وجودها: «صحيح مسلم» أو «صحيح مسلم حديث ١» مش نص مقتبس — دي علامة نسبة.
QUOTE_STRIP = tuple(ATTRIBUTION_MARKERS) + (
    "حديث", "الحديث", "رقم", "آية", "ايه", "الآية", "الايه", "سورة", "سوره",
)


def _quote_body(text):
    """الاقتباس من غير أسماء المصادر والأرقام — اللي يفضل هو النص اللي بيتحقق منه."""
    n = _attr_norm(text)
    for w in sorted(QUOTE_STRIP, key=len, reverse=True):
        n = n.replace(_attr_norm(w), " ")
    return " ".join(n.split())


def _declared_quotes(manifest):
    """quoted_text: نص (الشكل القديم) أو {text, source, verified_at}."""
    out = []
    for q in manifest.get("quoted_text") or []:
        if isinstance(q, dict):
            out.append({"text": str(q.get("text") or ""),
                        "source": str(q.get("source") or ""),
                        "at": str(q.get("verified_at") or q.get("at") or "")})
        elif str(q).strip():
            out.append({"text": str(q), "source": "", "at": ""})
    return out


def check_attribution(pkg, manifest, caption):
    """أي نسبة لحديث أو آية لازم نص مقتبس معلن (مش اسم المصدر) ومصدره متحقق.

    تلات حفر اتقفلت بعد مراجعة ١ يناير ٢٠٢٧:
    - اسم المصدر لوحده كان بيعدّي كاقتباس («صحيح مسلم» في quoted_text).
    - نص الصوت (voice.script / voice.lines) مكانش بيتفحص خالص.
    - مصدر واحد لكل باقة كان بيغطي كل الاقتباسات، حتى لو اتنين بمصدرين.
    """
    texts = []
    if caption:
        texts.append(("الكابشن", caption))
    for i, t in enumerate(manifest.get("screen_text") or []):
        if str(t).strip():
            texts.append((f"screen_text[{i}]", str(t)))
    by_asset = manifest.get("screen_text_by_asset") or {}
    if isinstance(by_asset, dict):
        for asset, value in by_asset.items():
            vals = value if isinstance(value, list) else [value]
            for j, t in enumerate(vals):
                if str(t).strip():
                    texts.append((f"screen_text_by_asset[{asset}][{j}]", str(t)))
    voice = manifest.get("voice") or {}
    if isinstance(voice, dict):
        if str(voice.get("script") or "").strip():
            texts.append(("voice.script", str(voice["script"])))
        for i, line in enumerate(voice.get("lines") or []):
            t = line.get("text") if isinstance(line, dict) else line
            if str(t or "").strip():
                texts.append((f"voice.lines[{i}]", str(t)))

    hits = []
    for where, text in texts:
        norm = _attr_norm(text)
        marks = [m for m in ATTRIBUTION_MARKERS if _attr_norm(m) in norm]
        if marks:
            hits.append((where, marks, text, norm))

    if not hits:
        return Result("attribution", "نسبة دينية على نص متحقق", True,
                      ["مفيش نسبة لحديث ولا آية في نص الباقة — مفيش حاجة تتحقق"])

    details = [f"{where}: نسبة ({'، '.join(marks)})" for where, marks, _t, _n in hits]

    quotes = _declared_quotes(manifest)
    usable = []
    for q in quotes:
        body = _quote_body(q["text"])
        if len(body.split()) >= 2:      # كلمة واحدة أو اسم مصدر = مش اقتباس
            usable.append((q, body))

    bare = [(w, m, t) for w, m, t, n in hits if not any(b in n for _q, b in usable)]
    if bare:
        for where, marks, text in bare:
            snippet = " ".join(str(text).split())[:70]
            details.append(f"{where}: النسبة ({'، '.join(marks)}) من غير نص مقتبس معلن — «{snippet}»")
        details.append("اسم المصدر مش اقتباس: لازم النص المقتبس نفسه يكون في quoted_text "
                       "(اسم المصدر لوحده مايتحسبش)، أو شيل النسبة")
        return Result("attribution", "نسبة دينية على نص متحقق", False, details,
                      fix="حط نص الحديث/الآية بالحرف في quoted_text (مش اسم المصدر)، أو شيل النسبة")

    sr = manifest.get("script_rules") or {}
    fallback = (str(sr.get("quote_source") or "").strip(),
                str(sr.get("quote_verified_at") or "").strip())

    if len(quotes) > 1:
        missing = [q for q in quotes if not (q["source"] and q["at"])]
        if missing:
            for q in missing[:5]:
                details.append("اقتباس من غير مصدره: «%s»" % " ".join(q["text"].split())[:50])
            details.append("أكتر من اقتباس في الباقة: كل اقتباس لازم source وverified_at بتاعه "
                           "جوه quoted_text — مصدر واحد مايغطيش التاني")
            return Result("attribution", "نسبة دينية على نص متحقق", False, details,
                          fix="حوّل كل اقتباس في quoted_text لـ{text, source, verified_at}")
    elif quotes:
        q = quotes[0]
        if not ((q["source"] and q["at"]) or (fallback[0] and fallback[1])):
            details.append("الاقتباس معلن بس مفيش مصدر ولا وقت تحقق "
                           "(لا في quoted_text ولا في script_rules)")
            return Result("attribution", "نسبة دينية على نص متحقق", False, details,
                          fix="سجّل source وverified_at لكل اقتباس في quoted_text، "
                              "أو script_rules لو الاقتباس واحد")

    details.append("كل نسبة ليها نص مقتبس معلن (مش اسم المصدر) ومصدره متحقق ✓")
    return Result("attribution", "نسبة دينية على نص متحقق", True, details)


def check_dates(pkg, manifest, caption):
    """٢) الشهور: هجري الأول وميلادي بين قوسين."""
    details = []
    ok = True
    text = caption + "\n" + "\n".join(manifest.get("screen_text", []))

    hijri_re = re.compile(r"([٠-٩]{1,2})\s+(" + "|".join(map(re.escape, HIJRI_MONTHS)) + r")\s+([٠-٩]{4})")
    greg_paren_re = re.compile(
        r"\(\s*([٠-٩]{1,2})\s+(" + "|".join(map(re.escape, GREG_MONTHS)) + r")\s+([٠-٩]{4})\s*\)"
    )

    hijri = list(hijri_re.finditer(text))
    greg = list(greg_paren_re.finditer(text))

    if not hijri:
        details.append("مفيش تاريخ هجري — لو الكابشن أو الصورة فيها تاريخ لازم يبقى هجري الأول")
        if greg:
            ok = False
            details.append("في تاريخ ميلادي من غير هجري قبله")
        return Result("dates", "التاريخ: هجري أولًا + ميلادي بين قوسين", ok, details,
                      fix="اكتب التاريخ بالشكل: ١٤ رجب ١٤٤٨ هـ (٢٣ ديسمبر ٢٠٢٦)")

    for h in hijri:
        after = text[h.end():h.end() + 60]
        if not greg_paren_re.search(after):
            ok = False
            details.append(
                f"التاريخ الهجري «{h.group(0)}» مش متبوع بميلادي بين قوسين"
            )
        else:
            details.append(f"التاريخ «{h.group(0)}» متبوع بالميلادي ✓")

    for g in greg:
        if not any(h.end() <= g.start() and g.start() - h.end() <= 60 for h in hijri):
            ok = False
            details.append(f"الميلادي «{g.group(0)}» مش تابع لتاريخ هجري قبله")

    return Result("dates", "التاريخ: هجري أولًا + ميلادي بين قوسين", ok, details,
                  fix="اكتب التاريخ بالشكل: ١٤ رجب ١٤٤٨ هـ (٢٣ ديسمبر ٢٠٢٦)")


def check_logo(pkg, manifest, opts):
    """٣) لوجو واحد بس في الفريم — لكل فريم في الفيديو وكل صورة."""
    from PIL import Image

    details = []
    ok = True
    media = [f for f in manifest.get("files", []) if f.get("kind") in ("video", "image")]
    if not media:
        return Result("logo", "لوجو واحد في كل فريم", True,
                      ["الباقة ملهاش صورة ولا فيديو — فحص اللوجو مش منطبق"], fatal=False)

    tpl_rel = (manifest.get("visuals") or {}).get("logo_template") or "assets/logo_template.png"
    tpl = (pkg / tpl_rel).resolve()
    if not tpl.exists():
        # جذر الريبو؛ قابل للتغيير في الاختبارات عشان فرع «الملف مش موجود» يتحقق فعلًا
        _root = getattr(opts, "logo_root", None)
        root = Path(_root) if _root else Path(__file__).resolve().parent.parent
        tpl = root / "assets" / "logo_template.png"
    if not tpl.exists():
        return Result("logo", "لوجو واحد في كل فريم", False,
                      [f"ملف اللوجو المرجعي مش موجود: {tpl_rel} — مفيش فحص لوجو من غيره"],
                      fix="حط assets/logo_template.png في الباقة أو حدّد visuals.logo_template")

    cfg, _cfg_path = load_gate_config(pkg, opts)
    pinned = ((cfg or {}).get("logo_template") or {}).get("sha256")
    if pinned:
        got = sha256_file(tpl)
        if got != pinned.strip().lower():
            return Result("logo", "لوجو واحد في كل فريم", False,
                          [f"اللوجو المرجعي ({tpl_rel}) بصمته مختلفة عن المعتمدة في gate_config.json — "
                           f"المعتمد {pinned[:12]}… والموجود {got[:12]}…"],
                          fix="رجّع اللوجو المرجعي المعتمد، أو حدّث البصمة في gate_config.json بمراجعة")

    det = LogoDetector(str(tpl))

    checked = 0
    bad_missing = []
    bad_dup = []
    tmpdir = tempfile.mkdtemp(prefix="gate_logo_")
    try:
        for item in media:
            path = (pkg / item["path"]).resolve()
            if not path.exists():
                ok = False
                details.append(f"الملف مش موجود: {item['path']}")
                continue
            if item.get("kind") == "video":
                frames = extract_frames(path, Path(tmpdir) / path.stem, fps=opts.fps)
                t0 = 0.0
                step = 1.0 / opts.fps
                for i, fr in enumerate(frames):
                    n, score, peaks = det.detect(str(fr))
                    sec = i * step
                    checked += 1
                    if n == 0:
                        bad_missing.append((path.name, round(sec, 1), score))
                    elif n > 1:
                        bad_dup.append((path.name, round(sec, 1), n, score, peaks))
            else:
                n, score, peaks = det.detect(str(path))
                checked += 1
                if n == 0:
                    bad_missing.append((path.name, None, score))
                elif n > 1:
                    bad_dup.append((path.name, None, n, score, peaks))
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)

    if bad_dup:
        ok = False
        for name, sec, n, score, peaks in bad_dup[:6]:
            where = f"الثانية {to_int_ar(sec)}" if sec is not None else "الصورة"
            details.append(f"{name} — {where}: {to_int_ar(n)} لوجو في نفس الفريم (درجة {score})")
    if bad_missing:
        ok = False
        for name, sec, score in bad_missing[:6]:
            where = f"الثانية {to_int_ar(sec)}" if sec is not None else "الصورة"
            details.append(f"{name} — {where}: مفيش لوجو باين (أعلى درجة {score})")
    if ok:
        details.append(f"اتفحص {to_int_ar(checked)} فريم — لوجو واحد في كل واحد ✓")

    return Result("logo", "لوجو واحد في كل فريم", ok, details,
                  fix="شيل اللوجو الزيادة من الفريم، أو رجّع اللوجو الناقص — لوجو واحد بس في كل فريم")


def check_audio(pkg, manifest, opts):
    """٤) مفيش موسيقى آلية، وكل مصدر صوت مسجّل ومرخّص، والصوت موجود."""
    details = []
    ok = True
    audio = manifest.get("audio") or {}
    sources = audio.get("sources") or []

    has_media = any(str(f.get("kind", "")).lower() in ("video", "audio")
                    for f in manifest.get("files", []))
    no_audio = audio.get("no_audio") is True
    reason = str(audio.get("reason") or "").strip()
    if no_audio and has_media:
        return Result("audio", "الصوت: مفيش وسائط في الباقة", False,
                      ["no_audio = true في باقة فيها فيديو أو صوت — الاستثناء للباقات اللي مفيهاش وسائط بس"],
                      fix="شيل no_audio وسجّل مصادر الصوت الحقيقية")
    if not has_media:
        if len(reason) < 3:
            return Result("audio", "الصوت: مفيش وسائط في الباقة", False,
                          ["الباقة ملهاش فيديو ولا صوت، ومفيش audio.reason مكتوب"],
                          fix="اكتب audio.reason: نوع الباقة اللي مفيهاش صوت، مثال «بوست صورة ثابتة — مفيش فيديو»")
        return Result("audio", "الصوت: مفيش وسائط في الباقة", True,
                      ["الباقة ملهاش فيديو ولا صوت — فحص الصوت مش منطبق. السبب: " + reason])

    if not sources:
        ok = False
        details.append("مفيش audio.sources — كل صوت في الباقة لازم يكون مسجل بمصدره ورخصته")

    for s in sources:
        kind = str(s.get("kind", "")).strip().lower()
        if kind in MUSIC_KINDS:
            ok = False
            details.append(f"موسيقى آلية مسجلة: {s.get('source', '؟')} — ممنوعة من ٢٣ ديسمبر ٢٠٢٦")
        if not s.get("source"):
            ok = False
            details.append("مصدر صوت من غير اسم")
        if not s.get("license"):
            ok = False
            details.append(f"مصدر صوت من غير رخصة: {s.get('source', '؟')}")

    if audio.get("instrumental_music") is True:
        ok = False
        details.append("instrumental_music = true — ممنوع")

    has_voice = any(str(s.get("kind", "")).strip().lower() in VOICE_KINDS for s in sources)
    if not has_voice:
        ok = False
        details.append("مفيش مصدر صوت نوعه voice — لازم فويس الصفحة مسجل")

    for item in manifest.get("files", []):
        if item.get("kind") != "video":
            continue
        path = (pkg / item["path"]).resolve()
        if not path.exists():
            continue
        info = ffprobe_json(path)
        astreams = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
        if not astreams:
            ok = False
            details.append(f"{item['path']}: مفيش مسار صوت أصلًا")
        else:
            vdur = float(info.get("format", {}).get("duration") or 0)
            adur = max(float(a.get("duration") or 0) for a in astreams)
            if vdur and adur and (vdur - adur) > 0.5:
                ok = False
                details.append(
                    f"{item['path']}: الصوت بيخلص قبل الفيديو بـ{to_int_ar(round(vdur - adur, 1))} ثانية "
                    f"(صوت {to_int_ar(round(adur,1))} / فيديو {to_int_ar(round(vdur,1))})"
                )
            else:
                details.append(f"{item['path']}: مسار صوت موجود وطوله مطابق ✓")

    if ok:
        details.append("كل مصادر الصوت مسجلة ومرخّصة، ومفيش موسيقى آلية ✓")

    return Result("audio", "الصوت: مفيش موسيقى آلية + كل مصدر مرخّص", ok, details,
                  fix="امسح الموسيقى الآلية، وسجّل كل مصدر صوت في manifest (kind + source + license)")


def check_caption(pkg, manifest, caption, opts, name=None):
    """٥) الكابشن: التاريخ، اللينك، الهاشتاجات، «تابعونا»، الكريدت.
    استثناء معلن (deviations): لو الملف مسجّل في manifest.deviations بنوع
    missing_standard_lines، النواقص المعلنة بتتطبع في اللوج وما بتوقّعش FAIL —
    والسجل بيفضل حقيقي. أي ناقص غير مسجّل = FAIL زي ما هو."""
    details = []
    ok = True
    missing = []
    dev = None
    for _d in (manifest.get("deviations") or []):
        if name and str(_d.get("file")) == str(name) and _d.get("kind") == "missing_standard_lines":
            dev = _d
            break
    _allow = [str(x) for x in ((dev or {}).get("missing") or [])]

    def dev_allows(needle):
        return any(needle in a for a in _allow)

    if not re.search(r"https?://\S+", caption):
        missing.append("لينك")
    if not re.search(r"#[\w\u0600-\u06FF_]+", caption):
        missing.append("هاشتاج")
    if opts.follow_word not in caption and not dev_allows("تابعونا"):
        missing.append(f"«{opts.follow_word}»")
    if not re.search(r"تابعونا|تابعنا", caption) and opts.follow_word not in caption:
        pass

    credits = manifest.get("credits") or {}
    # قرار صاحب المشروع (٢٧ ديسمبر ٢٠٢٦): الكريدت الناقص مع سبب مكتوب = استثناء معلن،
    # بيتطبع في اللوج مش pass صامت. مطابق للنسخة اللي بتشغّل البوابة كل يوم (gate_live.py)
    # — الباقة اللي مفيهاش تراك خارجي بتعدّي، واللي فيها تراك لازم تكتب كريده.
    for key, label in (("clips", "كريدت اللقطات"), ("audio", "كريدت الصوت"), ("fonts", "كريدت الخطوط")):
        reason = str(credits.get(key + "_absent_reason") or "").strip()
        if not credits.get(key) and reason:
            details.append(f"{label}: مستثنى — {reason}")
            continue
        if not credits.get(key):
            missing.append(label)

    # الكريدت لازم يكون في نص الكابشن نفسه، مش في الـmanifest بس
    for key, value in credits.items():
        if str(key).endswith("_absent_reason"):
            continue
        if not value:
            continue
        token = re.split(r"[\s·,،]+", str(value).strip())[0]
        if token and token not in caption:
            if dev_allows("credit " + token) or dev_allows("كريدت " + token):
                details.append(f"كريدت «{token}» ناقص — مسجّل في deviations كاستثناء معلن")
            else:
                ok = False
                details.append(f"كريدت «{token}» مش مكتوب في نص الكابشن (مكتوب في الـmanifest بس)")

    # التشكيل في كلامنا ممنوع — إلا جوه نص قرآني/حديث معلن في quoted_text
    stripped = caption
    for q in manifest.get("quoted_text", []) or []:
        stripped = stripped.replace(q, " ")
    # أي نص بين «» أو ﴿﴾ اقتباس حتى لو مش مطابق حرفيًا لـquoted_text
    stripped = re.sub(r"«[^»]*»|﴿[^﴾]*﴾", " ", stripped)
    # قرار مكتوب (٣١ ديسمبر): الشدة (U+0651) على الحرف المضاعف إملاء عادي مش تشكيل —
    # «رتّب» و«علّم» و«ظبّط» و«صلّي» كلها كتابة صح، ومنعها كان بيوقّع نص معتمد
    # (١٧ مهمة من ٤٠ في بنك المهام). الممنوع هو الحركات: فتحة/ضمة/كسرة/تنوين/سكون.
    diacritics = re.findall(r"[\u064B-\u0650\u0652-\u0655\u0670]", stripped)
    if diacritics:
        ok = False
        uniq = "".join(sorted(set(diacritics)))
        details.append(f"تشكيل في كلامنا: {uniq} — الحركات في كلامنا ممنوعة "
                       "(الشدة على الحرف المضاعف مسموحة)، والقرآن/الحديث في quoted_text")

    if missing:
        ok = False
        details.append("ناقص في الكابشن: " + "، ".join(missing))

    links = re.findall(r"https?://[^\s·]+", caption)
    n_links = len(links)
    dupes = {u for u in links if links.count(u) > 1}
    if dupes:
        ok = False
        details.append("لينك مكرر في الكابشن: " + "، ".join(sorted(dupes)[:4]))
    if n_links == 1:
        details.append("لينك واحد بس ✓")
    elif n_links > 1:
        details.append(f"{to_int_ar(n_links)} لينك مختلف — مفيش تكرار")

    words = len(caption.split())
    details.append(f"طول الكابشن: {to_int_ar(words)} كلمة")
    if dev:
        details.append("استثناء معلن في deviations: " + "، ".join(_allow)
                       + " — السبب: " + str(dev.get("reason") or ""))

    return Result("caption", "الكابشن: تاريخ + لينك + هاشتاجات + تابعونا + كريدت", ok, details,
                  fix="زوّد الناقص في الكابشن قبل التسليم")


def declared_caption_names(manifest):
    """كل الكابشنات المعلنة في الـmanifest بالترتيب، **زي ما هي بالتكرار**.

    التكرار مقصود يفضل هنا: `caption_file` عادةً واحد من `caption_files`،
    واللوج لازم يبان فيه الفرق بين الخام والمميز (باقة ٢٨ ديسمبر: «معلنة: ١٠ ·
    ملفات مختلفة: ٩») — التكرار في الإعلان عيب مانيفست بيتقال مش بيتخفي.
    اللي محتاج أسماء ملفات حقيقية يستخدم `declared_caption_names_unique`.
    """
    names = [manifest.get("caption_file") or "caption.txt"]
    for key, value in manifest.items():
        kl = str(key).lower()
        if "caption" not in kl or key == "caption_file":
            continue
        if "hash" in kl or "sha" in kl:   # خرائط البصمات مش إعلان كابشنات
            continue
        if isinstance(value, str):
            names.append(value)
        elif isinstance(value, list):
            for item in value:
                if isinstance(item, str):
                    names.append(item)
                elif isinstance(item, dict):
                    for k in ("path", "file", "caption_file", "name"):
                        if item.get(k):
                            names.append(str(item[k]))
                            break
        elif isinstance(value, dict):
            # شكل تالت: {اسم الملف: بصمة} أو {مفتاح: {path: ...}} — ٢٧ ديسمبر
            for k, v in value.items():
                if isinstance(v, dict):
                    for kk in ("path", "file", "caption_file", "name"):
                        if v.get(kk):
                            names.append(str(v[kk]))
                            break
                elif isinstance(k, str) and ("/" in k or k.endswith((".txt", ".md"))):
                    names.append(k)
    # عنوان الشورت مش كابشن — سقفه ١٠٠ حرف ومفيش مكان فيه للينك ولا «تابعونا»،
    # ولو اتحسب كابشن البوابة بتفشل الباقة كل يوم. بيتعلن في المانيفست (عشان
    # ميبقاش ملف مخفي) بس بيتشال من عدّ الكابشنات ومن فحصها مع بعض.
    return [n for n in names if not TITLE_FILE_RE.match(str(n))]


def declared_caption_names_unique(manifest):
    """نفس القائمة بعد شيل التكرار — للفحوص اللي بتلف على الملفات فعلًا."""
    return list(dict.fromkeys(declared_caption_names(manifest)))


# عنوان الشورت مش كابشن: سقفه ١٠٠ حرف ومفيش مكان فيه للينك ولا «تابعونا»،
# وفحص الكابشن لو شافه بيطالب بيهم ويفشل الباقة كل يوم. بيتعلن في المانيفست
# عادي (عشان ميبقاش ملف مخفي)، بس بيتشال قبل فحص الكابشنات.
TITLE_FILE_RE = re.compile(r"^m25_.*title.*\.txt$", re.I)


def caption_texts(pkg, manifest):
    """كل كابشنات الباقة: caption_file + caption_files + أي حقل بيعدّد كابشنات."""
    names = declared_caption_names(manifest)
    out, seen = [], set()
    for name in names:
        if name in seen:
            continue
        seen.add(name)
        path = pkg / name
        out.append((name, path.read_text(encoding="utf-8") if path.exists() else None))
    return out


def check_caption_declarations(pkg, manifest):
    """شكل إعلان الكابشنات + تغطيته — البوابة مبتسكتش على إعلان مش مفهوم.

    كان: `caption_files` لو جت dict (اسم الملف → بصمة) الدالة بتتخطاها في صمت،
    فالبوابة كانت بتفحص `caption_file` بس وتقول PASS على كابشن واحد من تسعة.
    - الشكل المقبول: str لملف واحد (زي `caption_file`)، أو list من المسارات، أو dict
      (اسم → بصمة/مسار). أي شكل تاني = FAIL بالنص.
    - أي `cap_*.txt` في الباقة مش معلن = FAIL.
    - عدد المعلن (من غير تكرار) لازم يساوي عدد اللي اتفحص.
    """
    details, ok = [], True
    value = manifest.get("caption_files")
    if value is not None and not isinstance(value, (str, list, dict)):
        return Result("captiondecl", "إعلان الكابشنات (شكل + تغطية)", False,
                      ["شكل `caption_files` مش مفهوم: متوقع str لملف واحد أو list من المسارات "
                       f"أو dict اسم→بصمة، ووصل {type(value).__name__} — والبوابة مش هتخمّن"],
                      fix="اكتب caption_files كـlist من مسارات الكابشنات (والبصمات في caption_hashes)")
    uniq = declared_caption_names_unique(manifest)
    checked = [n for n, t in caption_texts(pkg, manifest) if t is not None]
    details.append(f"معلن: {num_to_ar(len(uniq))} · اتفحص: {num_to_ar(len(checked))}")
    missing = [n for n in sorted(p.name for p in Path(pkg).glob("cap_*.txt")) if n not in checked]
    if missing:
        ok = False
        details.append("ملفات كابشن في الباقة مش معلنة ولا اتفحصت: " + "، ".join(missing[:9]))
    if len(uniq) != len(checked):
        ok = False
        details.append("عدد الكابشنات المعلنة مش مطابق لعدد الملفات اللي اتفحصت")
    if ok:
        details.append(f"كل كابشن في الباقة ({num_to_ar(len(checked))}) معلن واتفحص ✓")
    return Result("captiondecl", "إعلان الكابشنات (شكل + تغطية)", ok, details,
                  fix="أعلن كل كابشن في caption_files (str أو list أو dict) واتأكد إن عدد المعلن = عدد المتفحص")


def _all_captions(code, title, fn, pkg, manifest, opts, fix):
    """بيلف على كل كابشن في الباقة ويجمع نتيجة الفحص — اسم الملف في كل سطر."""
    caps = caption_texts(pkg, manifest)
    if not caps:
        return Result(code, title, False, ["مفيش أي كابشن في الباقة"],
                      fix="حدّد caption_file أو caption_files في الـmanifest")
    declared = declared_caption_names(manifest)
    details, ok = [f"كابشنات معلنة: {num_to_ar(len(declared))} · ملفات مختلفة اتفحصت: {num_to_ar(len(caps))}"], True
    if len(declared) > len(caps):
        details.append(
            f"تنبيه: {num_to_ar(len(declared) - len(caps))} كابشن معلن بيشاور على نفس الملف "
            "أو مكرر — اتفحص مرة واحدة لكل ملف"
        )
    for name, text in caps:
        if text is None:
            ok = False
            details.append(f"{name}: مذكور في الـmanifest ومش موجود في الباقة")
            continue
        try:
            r = fn(pkg, manifest, text, opts, name)
        except TypeError:
            try:
                r = fn(pkg, manifest, text, opts)
            except TypeError:
                r = fn(pkg, manifest, text)
        if not r.ok:
            ok = False
            for d in r.details[:8]:
                details.append(f"{name}: {d}")
        else:
            details.append(f"{name}: تمام ✓")
            for d in r.details:
                if str(d).startswith("استثناء معلن"):
                    details.append(f"{name}: {d}")
    return Result(code, title, ok, details, fix=fix)


def check_numbers_all(pkg, manifest, opts):
    """كل كابشن بيتفحص للأرقام والعدّاد — مش الأول بس."""
    return _all_captions("numbers", "الأرقام والعدّاد", check_numbers, pkg, manifest, opts,
                         "اكتب الرقم بالأرقام العربية الهندية وخليه مطابق للعداد في لحظة النشر")


def check_dates_all(pkg, manifest, opts):
    """كل كابشن بيتفحص للتاريخ — هجري الأول وميلادي بين قوسين."""
    return _all_captions("dates", "التواريخ", check_dates, pkg, manifest, opts,
                         "هجري الأول وميلادي بين قوسين في كل كابشن")


def check_captions_all(pkg, manifest, opts):
    """كل كابشن في الباقة بيتفحص للينكات والهاشتاجات والكريدت والتشكيل."""
    return _all_captions("captions", "كابشنات الباقة (كل ملف)", check_caption, pkg, manifest, opts,
                         "صلّح كل كابشن على حدة — الكريدت واللينكات والهاشتاجات في كل ملف")


def _source_verification_ok(manifest, caption=None):
    """تحقق بديل عن توقيع وكيل التدقيق/النطق لما الوكلاء مش موجودين.

    قرار Main المكتوب ٣٠ ديسمبر ٢٠٢٦ ٠٨:٤١: وكيل التدقيق اللغوي ووكيل النطق
    والتشكيل اتقفلوا، والبوابة كانت بتطلب توقيعين من ناس مش موجودين فالباقة
    تقعد للأبد. البديل في `manifest.source_verification`.

    **مش أسهل من التوقيع اللي بيستبدله** (مراجعة ٢ يناير ٢٠٢٧):
      • `sha256` للنص — أي تعديل بعد التحقق = فشل، زي `caption_sha256`.
      • `at` إلزامي وربط زمني — التحقق بعد `publish_at` = فشل، زي توقيع المراجع.
      • ولينكين تحقق على الأقل، ومصدر، ومين حقّق.
    """
    sv = manifest.get("source_verification") or {}
    if not sv:
        return None
    links = [str(x) for x in (sv.get("links") or []) if str(x).startswith("http")]
    missing = [k for k in ("text", "source", "verified_by", "sha256", "at") if not str(sv.get(k) or "").strip()]
    if missing or len(links) < 2:
        return None
    # بصمة النص: لو الكابشن اتغير بعد التحقق، التحقق مبقاش على النص اللي هيتنشر
    if caption is not None:
        actual = hashlib.sha256(caption.encode("utf-8")).hexdigest()
        if str(sv.get("sha256")).strip().lower() != actual:
            return None
    # ربط زمني: التحقق لازم يكون قبل النشر
    at = parse_dt(sv.get("at") or sv.get("verified_at"))
    publish_at = parse_dt(manifest.get("publish_at") or (manifest.get("counter") or {}).get("publish_at"))
    if at and publish_at and at > publish_at:
        return None
    return sv


def check_signoff(pkg, manifest, caption):
    """٦) توقيع وكيل التدقيق اللغوي/النطق قبل التسليم، على نفس نسخة النص."""
    details = []
    ok = True
    sign = (manifest.get("signoffs") or {}).get("proofreader") or {}
    if not sign:
        sv = _source_verification_ok(manifest, caption)
        if sv:
            return Result("signoff", "توقيع التدقيق اللغوي/النطق", True,
                          ["مفيش وكيل تدقيق لغوي شغال — تحقق بديل معلن في source_verification",
                           f"المصدر: {sv.get('source')} · حقّقها: {sv.get('verified_by')}",
                           f"لينكات التحقق: {len(sv.get('links') or [])}",
                           "التعديل ده بقرار Main مكتوب ٣٠ ديسمبر ٢٠٢٦ ومسجّل في manifest.gate_changes"],
                          fatal=False)
        return Result("signoff", "توقيع التدقيق اللغوي/النطق", False,
                      ["مفيش signoffs.proofreader — مفيش تسليم من غير تدقيق مسجّل"],
                      fix="خلي وكيل التدقيق يسجّل توقيعه: الاسم + الوقت + بصمة نص الكابشن")

    for field, label in (("agent", "اسم الموقّع"), ("at", "وقت التوقيع"), ("caption_sha256", "بصمة النص")):
        if not sign.get(field):
            ok = False
            details.append(f"ناقص في التوقيع: {label}")

    if sign.get("caption_sha256"):
        actual = hashlib.sha256(caption.encode("utf-8")).hexdigest()
        if sign["caption_sha256"] != actual:
            ok = False
            details.append("بصمة النص مختلفة عن النص الحالي — النص اتغير بعد التدقيق")

    at = parse_dt(sign.get("at"))
    publish_at = parse_dt(manifest.get("publish_at") or (manifest.get("counter") or {}).get("publish_at"))
    if at and publish_at and at > publish_at:
        ok = False
        details.append("التوقيع بعد وقت النشر")

    if ok:
        details.append(f"موقّع من {sign.get('agent')} في {sign.get('at')} ✓")

    return Result("signoff", "توقيع التدقيق اللغوي/النطق", ok, details,
                  fix="وكيل التدقيق يوقّع على نفس نسخة النص (بالبصمة) قبل التسليم")


def _signoff_hashes(manifest):
    """كل بصمة (sha256/hash) مذكورة في أي بلوك توقيع."""
    out = set()

    def walk(node):
        if isinstance(node, str):
            value = node.strip().lower()
            if len(value) >= 16 and re.fullmatch(r"[0-9a-f]+", value):
                out.add(value)
            return
        if isinstance(node, dict):
            for key, value in node.items():
                if isinstance(value, str) and ("sha256" in str(key).lower() or "hash" in str(key).lower()):
                    if len(value.strip()) >= 16:
                        out.add(value.strip().lower())
                else:
                    walk(value)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(manifest.get("signoffs") or {})
    return out


SIGNOFF_OWNER = {
    "video": "وكيل النطق (signoffs.voice.script_sha256 أو بصمة الفيديو)",
    "audio": "وكيل النطق (signoffs.voice)",
    "image": "وكيل التدقيق اللغوي (signoffs.proofreader.caption_sha256 أو بصمة الصورة)",
}


def check_coverage(pkg, manifest):
    """كل ملف في files[] لازم تلاقي بصمته في بلوك توقيع — ملف من غير تغطية = FAIL."""
    files = manifest.get("files") or []
    if not files:
        return Result("coverage", "تغطية التوقيع لكل ملف", True,
                      ["الباقة نص بس — مفيش ملفات وسائط تحتاج تغطية توقيع"], fatal=False)

    signed = _signoff_hashes(manifest)
    if not signed:
        return Result("coverage", "تغطية التوقيع لكل ملف", False,
                      ["مفيش أي بلوك توقيع فيه بصمة — مفيش ملف مغطّى"],
                      fix="كل ملف لازم يوقّعه المسؤول عنه بالبصمة قبل التسليم")

    details, ok = [], True
    for item in files:
        name = item.get("path", "?")
        kind = str(item.get("kind", "")).lower()
        want = (item.get("sha256") or "").strip().lower()
        if not want:
            ok = False
            details.append(f"{name}: من غير بصمة sha256 — مفيش توقيع يتطابق معاه")
            continue
        if want in signed:
            details.append(f"{name}: مغطّى بتوقيع ✓")
        else:
            ok = False
            owner = SIGNOFF_OWNER.get(kind, "المسؤول عن الملف")
            details.append(f"{name}: البصمة مش موجودة في أي بلوك توقيع — المفروض يوقّعه {owner}")

    return Result("coverage", "تغطية التوقيع لكل ملف", ok, details,
                  fix="وقّع كل ملف بالبصمة بتاعته في بلوك signoffs المناسب — الملف اللي مش موقّع مش مغطّى")



RULES_PATH = "reel/script-rules.md"


def rule_file_state(relpath):
    """حالة ملف قواعد: present (في الفرع) · on_main (موجود على main ومش في الفرع) · missing (مش في الريبو خالص)."""
    root = Path(__file__).resolve().parent.parent
    if (root / relpath).exists():
        return "present"
    for ref in ("origin/main", "main", "HEAD"):
        try:
            out = subprocess.run(["git", "-C", str(root), "ls-tree", "--name-only", ref, "--", relpath],
                                 capture_output=True, text=True, timeout=10)
            if out.returncode == 0 and out.stdout.strip():
                return "on_main"
        except Exception:
            continue
    return "missing"


def check_script_rules(pkg, manifest, opts):
    """قواعد كتابة الريلز + البند ٦ (حمادة ٢٩ ديسمبر): ملف القواعد موجود،
    والريل بيعلن إن الصوت مش تقليد قارئ ومفيش موسيقى."""
    import os as _os
    details, ok = [], True
    state = rule_file_state(RULES_PATH)
    if state == "missing":
        return Result("script_rules", "قواعد كتابة الريلز", True,
                      [f"مش منطبق — {RULES_PATH} مش موجود في الريبو (لا في الفرع ولا على main)"],
                      fatal=False)
    if state == "on_main":
        ok = False
        details.append(f"{RULES_PATH} موجود على main ومش موجود في الفرع — حد ناى بيه، ده مش عيب في الباقة")
    else:
        details.append("ملف القواعد موجود: " + RULES_PATH + " ✓")
    sr = manifest.get("script_rules") or {}
    if sr.get("checked") is not True:
        ok = False
        details.append("مش متأكد: مفيش script_rules.checked = true")
    else:
        if not str(sr.get("quote_verified_at") or "").strip():
            ok = False
            details.append("ناقص script_rules.quote_verified_at")
        if not str(sr.get("quote_source") or "").strip():
            ok = False
            details.append("ناقص script_rules.quote_source")
        if sr.get("explanation_separate") is not True:
            ok = False
            details.append("script_rules.explanation_separate لازم true")
        if sr.get("no_fabricated_promises") is not True:
            ok = False
            details.append("script_rules.no_fabricated_promises لازم true")
    # البند ٦
    if sr.get("no_reciter_imitation") is not True:
        ok = False
        details.append("البند ٦: لازم script_rules.no_reciter_imitation = true (الصوت مش تقليد قارئ ولا استنساخه)")
    if sr.get("no_music") is not True:
        ok = False
        details.append("البند ٦: لازم script_rules.no_music = true (مفيش موسيقى ولا مؤثرات)")
    if ok:
        details.append("القواعد معلنة متحققة — النص اتحقق في %s من %s"
                       % (sr.get("quote_verified_at"), sr.get("quote_source")))
    return Result("script_rules", "قواعد كتابة الريلز + البند ٦", ok, details,
                  fix="اقرا reel/script-rules.md، وحقق النص، وأعلن script_rules في المانيفست")



def check_text_lead(pkg, manifest, opts):
    """المكتوب يسبق المنطوق: كل كارت يظهر ٠٫٢ ث قبل أول كلمة (المدى ٠٫١–٠٫٣). قرار Main ٢٩ ديسمبر ٧:٤٨ م.
    بيقيس من الفيديو نفسه: أول فريم فيه نص دهبي في منطقة الكارت مقابل توقيت أول كلمة."""
    import subprocess as _sp
    import tempfile as _tf
    import os as _os
    voice = manifest.get("voice") or {}
    words = voice.get("line_words")
    reel = None
    for it in (manifest.get("files") or []):
        if it.get("path", "").endswith(".mp4") and "4x5" not in it.get("path", ""):
            reel = it["path"]
            break
    if not words:
        return Result("text_lead", "المكتوب يسبق المنطوق", False,
                      ["مفيش voice.line_words في المانيفست — مش قادر أتحقق من توقيت ظهور النص"],
                      fix="سجّل توقيت أول كلمة لكل كارت في manifest.voice.line_words")
    if not reel:
        return Result("text_lead", "المكتوب يسبق المنطوق", False,
                      ["مفيش ريل ٩:١٦ في files[]"], fix="أعلن reel.mp4 في المانيفست")
    path = str((pkg / reel).resolve())
    # منطقة النص بتتقرا من القالب (reel/template-lock.md) مش من مستطيل ثابت:
    # في قالب «فيديو جوّه فيديو» المستطيل القديم واقع على الموبايل وفوانيسه الدهبية،
    # فالفحص كان بيلاقي «نص» في كل لحظة. قرار Main ١ يناير ٢٠٢٧: منطقة من القالب،
    # ولو القالب مش معرّف الفحص يفشل — فحص مش شايف حاجة أسوأ من مفيش فحص.
    root = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
    lock_p = _os.path.join(root, "reel", "template-lock.md")
    tpl = str((manifest.get("format") or {}).get("template") or "cards")
    try:
        _txt = open(lock_p, encoding="utf-8").read()
        _m = re.search(r"```json\n(.*?)```", _txt, re.S)
        _regions = json.loads(_m.group(1)).get("text_regions") or {}
    except Exception as e:
        return Result("text_lead", "المكتوب يسبق المنطوق", False,
                      ["مش قادر أقرا منطقة النص من reel/template-lock.md: %s" % e],
                      fix="اتأكد إن بلوك JSON في reel/template-lock.md فيه text_regions")
    _reg = _regions.get(tpl)
    if not _reg or len(_reg) != 4:
        return Result("text_lead", "المكتوب يسبق المنطوق", False,
                      ["القالب «%s» مش معرّف له منطقة نص في reel/template-lock.md — "
                       "الفحص مش قادر يقيس ظهور النص" % tpl],
                      fix="ضيف text_regions.<اسم القالب> = [y0, y1, x0, x1] في reel/template-lock.md")
    ry0, ry1, rx0, rx1 = [int(v) for v in _reg]
    tmp = _tf.mkdtemp(prefix="gate_lead_")
    def gold(ts):
        out = _os.path.join(tmp, "f.png")
        _sp.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ts:.2f}", "-i", path,
                 "-frames:v", "1", out], check=False)
        try:
            from PIL import Image
            import numpy as _np
            a = _np.array(Image.open(out).convert("RGB"))[ry0:ry1, rx0:rx1, :]
            m = (a[:, :, 0] > 170) & (a[:, :, 1] > 140) & (a[:, :, 2] < 170)
            return int(m.sum())
        except Exception:
            return 0
    starts = voice.get("scene_starts") or [0.0] * len(words)
    details, ok = [], True
    for i, w in enumerate(words):
        w = float(w)
        s0 = float(starts[i]) if i < len(starts) else 0.0
        full = gold(min(w + 0.6, (float(starts[i + 1]) - 0.15) if i + 1 < len(starts) else w + 0.6))
        if full < 500:
            details.append("كارت %s: مفيش نص مقروء عند كلمته (%.2f)" % (i + 1, w))
            ok = False
            continue
        thr = full * 0.15
        appear = None
        t = max(0.0, s0)
        while t <= w + 0.2:
            if gold(t) > thr:
                appear = t
                break
            t += 0.02
        if appear is None:
            details.append("كارت %s: النص مش ظاهر قبل كلمته" % (i + 1))
            ok = False
            continue
        lead = w - appear
        flag = "" if 0.10 <= lead <= 0.30 else "  ← مرفوض"
        if not (0.10 <= lead <= 0.30):
            ok = False
        details.append("كارت %s: النص ظهر %.2f · أول كلمة %.2f · الفرق %.2f%s"
                       % (i + 1, appear, w, lead, flag))
    return Result("text_lead", "المكتوب يقع على الكلمة (٠٫٠)", ok, details,
                  fix="النص يظهر ٠٫٢ ث قبل أول كلمة (٠٫١–٠٫٣) — قرار Main ٢٩ ديسمبر ٧:٤٨ م")


FORMAT_RULES_PATH = "reel/format-rules.md"


def check_format_rules(pkg, manifest, opts):
    """قواعد الفورمات (reel/format-rules.md — قرار Main ٢٩ ديسمبر ٧:٣٥ م):
    الطول ١٢–٢٠ ث، سطرين على الكارت كحد أقصى، وتغيير بصري حقيقي في أول ثانيتين.
    الباقي إعلان في المانيفست."""
    import os as _os
    import tempfile as _tf
    details, ok = [], True
    root = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
    if not _os.path.exists(_os.path.join(root, FORMAT_RULES_PATH)):
        ok = False
        details.append("ملف القواعد مش موجود: " + FORMAT_RULES_PATH)
    else:
        details.append("ملف القواعد موجود: " + FORMAT_RULES_PATH + " ✓")
    fmt = manifest.get("format") or {}
    if not fmt:
        ok = False
        details.append("مفيش format في المانيفست — القواعد لازم تتعلن")
    reel = None
    for it in (manifest.get("files") or []):
        if it.get("path", "").endswith(".mp4") and "4x5" not in it.get("path", ""):
            reel = it["path"]
            break
    if not reel:
        return Result("format_rules", "قواعد الفورمات", False,
                      details + ["مفيش ريل ٩:١٦ في files[]"],
                      fix="أعلن reel.mp4 في المانيفست")
    path = str((pkg / reel).resolve())
    code, out, err = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path])
    try:
        dur = float(out.strip().splitlines()[0])
    except Exception:
        return Result("format_rules", "قواعد الفورمات", False,
                      details + ["مش قادر أقرا مدة الريل: " + reel],
                      fix="اتأكد إن reel.mp4 ملف فيديو سليم")
    serial = fmt.get("serial_story") is True
    if dur < 12.0 or dur > 20.0:
        if serial:
            details.append("الطول %.2f ث برّه ١٢–٢٠ — مسلسل قصصي معلن، مستثنى" % dur)
        else:
            ok = False
            details.append("الطول %.2f ث برّه ١٢–٢٠ ث (القاعدة ١)" % dur)
    else:
        details.append("الطول %.2f ث داخل ١٢–٢٠ ✓" % dur)

    lines = fmt.get("card_lines")
    if not isinstance(lines, list) or not lines:
        ok = False
        details.append("مفيش format.card_lines — عدد سطور النص لكل كارت (القاعدة ٣)")
    else:
        try:
            bad = [i + 1 for i, v in enumerate(lines) if int(v) > 2]
        except (TypeError, ValueError):
            bad = []
            ok = False
            details.append("format.card_lines فيه قيمة مش رقم")
        if bad:
            ok = False
            details.append("كروت فيها أكتر من سطرين: " + "، ".join("كارت %d" % b for b in bad))
        else:
            details.append("كل الكروت ≤ سطرين (%d كارت) ✓" % len(lines))

    # الحركة في أول ثانيتين: فريم ٠٫٢ مقابل فريم ٢٫٠
    tmp = _tf.mkdtemp(prefix="gate_fmt_")
    fr = []
    for ts in (0.2, 2.0):
        o = _os.path.join(tmp, "f_%s.png" % ts)
        run(["ffmpeg", "-v", "error", "-y", "-ss", "%.2f" % ts, "-i", path, "-frames:v", "1", o])
        fr.append(o)
    try:
        from PIL import Image
        import numpy as _np
        a = _np.asarray(Image.open(fr[0]).convert("RGB"), dtype=_np.int16)
        b = _np.asarray(Image.open(fr[1]).convert("RGB"), dtype=_np.int16)
        if a.shape != b.shape:
            ok = False
            details.append("فريم ٠٫٢ وفريم ٢٫٠ مقاسهم مختلف")
        else:
            diff = _np.abs(a - b).mean()
            changed = float((_np.abs(a - b).max(axis=2) > 12).mean() * 100)
            if diff < 1.5 and changed < 1.0:
                ok = False
                details.append("مفيش تغيير بصري في أول ثانيتين: فرق الفريم %.2f (لازم ≥ ١٫٥) و%.1f٪ بكسل متغير (لازم ≥ ١٪)" % (diff, changed))
            else:
                details.append("تغيير بصري في أول ثانيتين: فرق الفريم %.2f · %.1f٪ بكسل متغير ✓" % (diff, changed))
    except Exception as e:
        ok = False
        details.append("مش قادر أقارن الفريمين: %s" % e)
    return Result("format_rules", "قواعد الفورمات (١٢–٢٠ ث · سطرين · حركة)", ok, details,
                  fix="اقرا reel/format-rules.md، وظبط الطول والكروت والحركة، وأعلن format في المانيفست")


LABEL_WORDS = ["سورة", "الإسراء", "البخاري", "مسلم", "الترمذي", "راوي", "حقوق", "CC BY"]


def _norm_screen(s):
    return " ".join(str(s).split())


def _asset_in_files(manifest, asset):
    for f in manifest.get("files") or []:
        if isinstance(f, dict) and str(f.get("path") or "") == asset:
            return True
        if isinstance(f, str) and f == asset:
            return True
    return False


SCREEN_TEXT_REQUIRED_FROM = datetime(2026, 12, 30).date()


def package_date(pkg, manifest):
    """تاريخ الباقة للحكم على انطباق الفحوصات: **أقدم** تاريخ من (اسم المجلد، publish_at).

    قبل كده كان بياخد publish_at الأول لو موجود، فحقل واحد في المانيفست كان بيأخّر
    تاريخ الباقة ويخلي فحوصات كتير «مش منطبقة» — يعني يقفل ٢١ فحص بتعديل حقل.
    أقدم تاريخ = أسوأ حالة، فمفيش فحص بيتخطى بسبب حقل متلاعب بيه.
    """
    pub = parse_dt(manifest.get("publish_at"))
    pub_d = pub.date() if pub is not None else None
    fdate = folder_date(pkg)
    known = [d for d in (pub_d, fdate) if d is not None]
    return min(known) if known else None


def folder_date(pkg):
    """التاريخ اللي في اسم مجلد الباقة، أو None."""
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", Path(pkg).name)
    if not m:
        return None
    try:
        return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3))).date()
    except ValueError:
        return None


PKG_MAX_AGE_DAYS = 3


def check_pkg_age(pkg, manifest, today=None):
    """أرضية صلبة: أي باقة أقدم من ٣ أيام من تاريخ التشغيل = FAIL، مهما كان publish_at.

    الفحوصات الأحدث بتتخطى على الباقات القديمة (قاعدة INTRODUCED)، فاللي بيبني الباقة
    يقدر يكتب تاريخ قديم ويقفل نص الفحوصات. الأرضية دي بتخلي التاريخ القديم مستحيل،
    مش غير مفضّل — والفحص نفسه مستثنى من _not_applicable عشان مايتخطاش.
    """
    d = package_date(pkg, manifest)
    details, ok = [], True
    if d is None:
        return Result("pkgage", "عمر الباقة", False,
                      ["مفيش تاريخ للباقة (لا في اسم المجلد ولا publish_at) — مش قادر أحكم على عمرها"],
                      fix="سمّي المجلد بتاريخه وحط publish_at مطابق")
    today = today or datetime.now(CAIRO).date()
    age = (today - d).days
    if age > PKG_MAX_AGE_DAYS:
        ok = False
        details.append(f"الباقة بتاريخ {d.isoformat()} وعمرها {age} يوم (الحد {PKG_MAX_AGE_DAYS}) — "
                       "باقة قديمة بتتخطى الفحوصات الأحدث، فمش بتعدّي")
    else:
        details.append(f"عمر الباقة {age} يوم (الحد {PKG_MAX_AGE_DAYS}) ✓")
    return Result("pkgage", "عمر الباقة", ok, details,
                  fix="ابني الباقة بتاريخ النهاردة؛ التاريخ القديم مستحيل مش غير مفضّل")


def check_pkgshape(pkg, manifest):
    """الشكل المعلن لازم يطابق الملفات واللي الباقة بتقول إنها هتسلّمه.

    الباب الخلفي اللي بنقفله: باقة بتعلن إن مفيهاش ريل وهي فعلًا بتسلّم ريل،
    أو باقة ناقصة ريل وبتقول إنها هتنشره. الإعلان لازم يطابق الاتنين.
    """
    a = declared_assets(manifest)
    if a is None:
        return Result("pkgshape", "شكل الباقة المعلن", False,
                      ["مفيش assets في المانيفست — الباقة لازم تقول شكلها: "
                       "ريل / ستوري / كارت / عدّاد / صوت"],
                      fix='حطّ "assets": {"reel": true/false, "story": …, "card": …, "counter": …, "audio": …}')
    details, ok = [], True
    unknown = [k for k in a if k not in ASSETS]
    if unknown:
        ok = False
        details.append("مفاتيح مش معروفة في assets: " + "، ".join(map(str, unknown)))
    for k, v in a.items():
        if not isinstance(v, bool):
            ok = False
            details.append(f"assets.{k} لازم true/false — لقيت {v!r}")

    kinds = {}
    for f in manifest.get("files") or []:
        if isinstance(f, dict):
            kinds.setdefault(str(f.get("kind") or ""), []).append(str(f.get("path") or ""))

    if kinds.get("video") and not a.get("reel"):
        ok = False
        details.append("فيه ملف فيديو في files[] وassets.reel مش true: " + "، ".join(kinds["video"]))
    if kinds.get("audio") and not a.get("audio"):
        ok = False
        details.append("فيه ملف صوت في files[] وassets.audio مش true: " + "، ".join(kinds["audio"]))
    if (kinds.get("image") or kinds.get("photo")) and not (a.get("card") or a.get("story")):
        ok = False
        details.append("فيه صور في files[] ومفيش card ولا story معلنين")

    decl = []
    for c in manifest.get("caption_files") or []:
        if isinstance(c, dict):
            decl.append(str(c.get("platform") or "") + " " + str(c.get("file") or ""))
    for p in manifest.get("platforms") or []:
        decl.append(str(p))
    decl_txt = " ".join(decl).lower()
    if "reel" in decl_txt and not a.get("reel"):
        ok = False
        details.append("الباقة بتعلن تسليم ريل (caption_files/platforms) وassets.reel مش true")
    if "story" in decl_txt and not a.get("story"):
        ok = False
        details.append("الباقة بتعلن تسليم ستوري وassets.story مش true")

    counter = manifest.get("counter") or {}
    if counter and not a.get("counter"):
        ok = False
        details.append("فيه counter في المانيفست وassets.counter مش true")
    if a.get("counter") and not counter.get("days"):
        ok = False
        details.append("assets.counter = true ومفيش counter.days")

    if ok:
        on = [k for k in ASSETS if a.get(k)]
        off = [k for k in ASSETS if not a.get(k)]
        details.append("الشكل مطابق — موجود: " + ("، ".join(on) if on else "مفيش") +
                       " · مش موجود: " + ("، ".join(off) if off else "مفيش"))
    return Result("pkgshape", "شكل الباقة المعلن ومطابقته للملفات", ok, details,
                  fix="الـassets لازم تطابق الملفات فعلًا واللي الباقة بتقول إنها هتسلّمه")


def check_pkg_date(pkg, manifest):
    """تاريخ الباقة لازم ييجي من publish_at، وميخالفش اسم المجلد.

    publish_at هو اللي الجدولة نفسها بتستخدمه، فهو المصدر الحقيقي. اسم المجلد
    مايقدرش يهرّب فحص: لو مختلفين في اليوم = FAIL، ومفيش publish_at = FAIL.
    """
    details, ok = [], True
    pub = parse_dt(manifest.get("publish_at"))
    fdate = folder_date(pkg)
    if pub is None:
        ok = False
        details.append("مفيش publish_at في المانيفست — مفيش تاريخ انطباق، والباقة مش بتعدّي")
    elif fdate is not None and fdate != pub.date():
        ok = False
        diff = abs((fdate - pub.date()).days)
        details.append(f"اسم المجلد {fdate.isoformat()} ومختلف عن publish_at {pub.date().isoformat()} "
                       f"بفارق {diff} يوم — الاتنين لازم يتفقوا، وفرق كبير معناه إن حقل publish_at بيتلاعب بيه")
    else:
        details.append(f"تاريخ الباقة من publish_at: {pub.date().isoformat()} ✓")
    return Result("pkgdate", "تاريخ الباقة من publish_at ومطابقته لاسم المجلد", ok, details,
                  fix="حطّ publish_at الحقيقي في المانيفست، وسمّي المجلد بنفس اليوم — الاتنين لازم يتفقوا")


def check_screen_text(pkg, manifest):
    """screen_text لازم يوصف اللي على الأصل بالحرف — لا سطر من النية ولا سطر ناقص.

    الأصل = drawn_text.json، اللي المولّد بيكتبه من نفس دالة الرسم اللي بترسم
    السطر على الصورة. أي سطر معلن ومش على الأصل = FAIL، وأي سطر على الأصل
    ومش معلن = FAIL.
    """
    declared = [_norm_screen(x) for x in (manifest.get("screen_text") or [])]
    by_asset = manifest.get("screen_text_by_asset") or {}
    if not declared and not by_asset:
        # «مفيش نص معلن» ≠ «مفيش حاجة تتقارن». لو الباقة فيها ريل، فالمولّد
        # المفروض يسجّل النص اللي رسمه؛ سجل فاضي = المولّد بينسى، مش الباقة نضيفة.
        # (٢ يناير ٢٠٢٧: باقة ٢ يناير طلعت خضرا بمقارنة نص متوقفة.)
        has_video = any(str(f.get("kind", "")).lower() == "video"
                        for f in (manifest.get("files") or []))
        pdate = package_date(pkg, manifest)
        if has_video and (pdate is None or pdate >= SCREEN_TEXT_REQUIRED_FROM):
            return Result("screen_text", "نص الشاشة مقابل الأصل", False,
                          ["الباقة فيها ريل ومفيش screen_text ولا drawn_text.json — "
                           "المولّد مرسمش سجل نص، فمقارنة المكتوب بالمصدر متوقفة"],
                          fix="خلّي المولّد يكتب drawn_text.json في كل تشغيل، "
                              "وبعدها assemble.mjs بيعلن screen_text منه")
        return Result("screen_text", "نص الشاشة مقابل الأصل", True,
                      ["مفيش screen_text معلن — مفيش حاجة تتقارن"])

    path = Path(pkg) / "drawn_text.json"
    if not path.exists():
        pdate = package_date(pkg, manifest)
        if pdate is not None and pdate < SCREEN_TEXT_REQUIRED_FROM:
            return Result("screen_text", "نص الشاشة مقابل الأصل", True,
                          [f"باقة {pdate.isoformat()} — قبل {SCREEN_TEXT_REQUIRED_FROM.isoformat()}، "
                           "فمش مطلوب منها drawn_text.json (الملاحظة للسجل بس)"])
        return Result("screen_text", "نص الشاشة مقابل الأصل", False,
                      ["المانيفست بيعلن نص شاشة ومفيش drawn_text.json في الباقة — "
                       "مفيش أصل نتأكد بيه إن السطر فعلاً على الصورة"],
                      fix="خلّي المولّد يكتب drawn_text.json من نفس دالة الرسم، "
                          "وبعدها اكتب screen_text من الملف ده بالحرف")
    try:
        drawn = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        return Result("screen_text", "نص الشاشة مقابل الأصل", False,
                      [f"drawn_text.json مش مقروء: {exc}"],
                      fix="أعد كتابة drawn_text.json من المولّد")
    if not isinstance(drawn, dict):
        return Result("screen_text", "نص الشاشة مقابل الأصل", False,
                      ["drawn_text.json لازم يكون {أصل: [سطور]}"],
                      fix="اكتب الملف من المولّد من غير تعديل باليد")

    ok = True
    details = []
    union = []
    for lines in drawn.values():
        for t in lines:
            n = _norm_screen(t)
            if n not in union:
                union.append(n)

    for t in declared:
        if t not in union:
            ok = False
            details.append(f"«{t}» مكتوب في screen_text ومش موجود على أي أصل")
    for t in union:
        if t not in declared:
            ok = False
            details.append(f"«{t}» موجود على الأصل ومش مكتوب في screen_text")

    if by_asset:
        for asset, lines in drawn.items():
            if not (Path(pkg) / asset).exists() and not _asset_in_files(manifest, asset):
                ok = False
                details.append(f"«{asset}» في drawn_text.json ومش ملف في الباقة")
            dec = [_norm_screen(x) for x in (by_asset.get(asset) or [])]
            act = [_norm_screen(x) for x in lines]
            for t in dec:
                if t not in act:
                    ok = False
                    details.append(f"{asset}: «{t}» معلن ومش على الأصل")
            for t in act:
                if t not in dec:
                    ok = False
                    details.append(f"{asset}: «{t}» على الأصل ومش معلن")
        for asset in by_asset:
            if asset not in drawn:
                ok = False
                details.append(f"{asset}: معلن في screen_text_by_asset ومش في drawn_text.json")

    if ok:
        details.append(f"مطابق: {len(declared)} سطر معلن = {len(union)} سطر على الأصل، "
                       f"{len(drawn)} أصل")
    return Result("screen_text", "نص الشاشة مقابل الأصل", ok, details,
                  fix="اكتب screen_text من drawn_text.json بالحرف — مفيش سطر من النية، "
                      "ومفيش سطر على الأصل من غير ما يتكتب")


def check_voice_labels(pkg, manifest, opts):
    """التسميات والكريدت كتابة على الشاشة بس (reel/script-rules.md بند ٦ — حمادة ٢٩ ديسمبر ٧:٤١ م):
    اسم السورة/الراوي/الكريدت ممنوع يتقال في الفويس."""
    script = ((manifest.get("voice") or {}).get("script") or "").strip()
    if not script:
        return Result("voice_labels", "التسميات والكريدت مش منطوقة", True,
                      ["مفيش voice.script — مفيش نطق يتفحص"], fatal=False)
    hits = [w for w in LABEL_WORDS if w in script]
    if hits:
        return Result("voice_labels", "التسميات والكريدت مش منطوقة", False,
                      ["السكريبت المنطوق فيه تسمية/كريدت: " + "، ".join(hits),
                       "التسمية تتكتب على الشاشة بس — اسم السورة والراوي والكريدت متنطقش"],
                      fix="شيل التسمية من voice.script وسيبها في screen_text بس")
    return Result("voice_labels", "التسميات والكريدت مش منطوقة", True,
                  ["مفيش تسمية سورة ولا راوي ولا كريدت في النص المنطوق ✓"])


def check_group_rule(pkg, manifest, opts):
    """بوست الجروب نص لوحده من غير صورة (reel/publish-rules.md — حمادة ٢١ ديسمبر و٢٩ ديسمبر ٧:٤٥ م)."""
    pf = manifest.get("platform_files") or {}
    imgs = (".png", ".jpg", ".jpeg", ".webp")
    bad = [k for k, v in pf.items() if "group" in str(k).lower() and str(v).lower().endswith(imgs)]
    if bad:
        return Result("group_rule", "بوست الجروب نص من غير صورة", False,
                      ["معلن صورة للجروب: " + "، ".join(bad),
                       "قاعدة حمادة: الجروب كابشن بس — مفيش كارت جروب ولا صورة"],
                      fix="شيل مدخل الجروب من platform_files، وسيب الكارت للصفحة بس")
    return Result("group_rule", "بوست الجروب نص من غير صورة", True,
                  ["مفيش صورة معلنة للجروب — كابشن بس ✓"])


def check_design_link(pkg, manifest, opts):
    """لينك التصميم جذر الموقع (reel/publish-rules.md بند ٢ — حمادة ٢٩ ديسمبر ٧:٥٧ م)."""
    want = "https://ramadankarym.github.io/"
    link = ((manifest.get("visuals") or {}).get("link") or "").strip()
    if not link:
        return Result("design_link", "لينك التصميم جذر الموقع", False,
                      ["مفيش visuals.link — مش قادر أتحقق من اللينك المكتوب على التصميم"],
                      fix="أعلن visuals.link = https://ramadankarym.github.io/")
    if link != want:
        return Result("design_link", "لينك التصميم جذر الموقع", False,
                      ["visuals.link = " + link + " — المفروض " + want,
                       "صفحة اليوم تتكتب في الكابشن، مش في التصميم"],
                      fix="خلي اللينك على الكارت والستوري والريل جذر الموقع")
    return Result("design_link", "لينك التصميم جذر الموقع", True,
                  ["لينك التصميم جذر الموقع ✓"])


CANNON_MIN_MUZZLE = 150.0       # الحد المطلق لمعان نافذة الفم (المرجع المعتمد ٢٢٧٫٣)
CANNON_MUZZLE_RATIO = 1.6       # ولازم كمان ≥ ١٫٦ × لمعانها في الفريم النضيف اللي قبله
CANNON_MIN_CONTRAST = 0.85      # تباين **جوه صندوق اللوجو** في الذروة ≥ ٨٥٪ من النضيف
CANNON_LOGO_KEY = "logo_box"     # [x, y, w, h] الشعار الكبير — نسبة من الفريم، مقيسة مش مخمّنة
CANNON_LINK_KEY = "link_box"     # [x, y, w, h] سطر اللينك تحت — فحص تالت، مش بديل
# التسامح محسوب من قياسات حقيقية على ريل ١ يناير ٢٠٢٧ (كارت النهاية، ٥٤٠×٩٦٠):
# ضربة سليمة على الشعار +٤٦٫٩ · أصغر تغطية غير شرعية (نص اللوجو) +٨٥٫٤ · تغطية كاملة +١٥٥.
# فالتسامح لازم يقع بينهم: ±٦٥.
CANNON_LOGO_MEAN_TOL = 65.0
CANNON_WINDOW = 40
CANNON_BASELINE_BACK = 0.2      # «الفريم اللي قبله» = ٠٫٢ث قبل لحظة الضربة
CANNON_BRAND_TOL = 0.15         # الضربة في نفس لحظة «رمضان كريم» مكتوبة ومنطوقة
CANNON_REGISTRY = "tools/reel/templates/logo-muzzle.json"


def _cannon_template(template):
    """فم المدفع **وصندوق اللوجو** للقالب من السجل. قالب مش مسجّل = استثناء، مش تخمين.

    صندوق اللوجو إلزامي زي الفم بالظبط: من غيره الفحص بيقيس تباين الفريم كله،
    وده بيزيد لما فلير موضعي يغطي اللوجو — فالشرط بيعدّي وهو مغطي (المراجع،
    ٢ يناير ٢٠٢٧: غطّى اللوجو أبيض والفحص قال PASS).
    """
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    path = os.path.join(root, CANNON_REGISTRY)
    try:
        with open(path, encoding="utf-8") as fh:
            reg = json.load(fh)
    except Exception as e:
        raise RuntimeError(f"مش قادر أقرا {CANNON_REGISTRY}: {e}")
    ent = reg.get(template)
    if not ent or "muzzle" not in ent or "frame" not in ent:
        raise RuntimeError(f"القالب «{template}» مش مسجّل في {CANNON_REGISTRY} — "
                           "فم المدفع بيتقاس مرة واحدة على فريم حقيقي وبيتخزن، مش بيتخمّن")
    boxes = {}
    for key in (CANNON_LOGO_KEY, CANNON_LINK_KEY):
        box = ent.get(key)
        if not (isinstance(box, (list, tuple)) and len(box) == 4
                and all(isinstance(v, (int, float)) for v in box) and box[2] > 0 and box[3] > 0):
            raise RuntimeError(f"القالب «{template}» مسجّل من غير {key} — "
                               "صناديق اللوجو بتتقاس مرة واحدة على فريم حقيقي وبتتخزن، مش بتتخمّن")
        boxes[key] = tuple(float(v) for v in box)
    return {"muzzle": (int(ent["muzzle"][0]), int(ent["muzzle"][1])),
            "frame": (int(ent["frame"][0]), int(ent["frame"][1])),
            "box": boxes[CANNON_LOGO_KEY],
            "link_box": boxes[CANNON_LINK_KEY]}


def _cannon_verdict(muzzle, base_muzzle, boxes, std_peak=None, std_base=None):
    """حكم البكسل من أرقام مقاسة — من غير ملفات، فبيتجرّب مباشرة.

    الاتنين لازم يعدّوا: نافذة الفم ≥ ١٥٠ **و** ≥ ١٫٦ × الفريم النضيف.
    وقيد التغطية بيتقاس **جوه صناديق اللوجو** مش على الفريم كله.

    ليه جوه الصناديق: فلير موضعي بيغطي الشعار **بيرفع** تباين الفريم كله
    (أبيض على أخضر) — قاس المراجع ٣٥٫٧ ← ٨٨٫٥ — فالشرط القديم كان بيعدّي وهو مغطي.

    ليه شرطين على كل صندوق:
    - `std` بيمسك التغطية الكاملة (أبيض على أبيض = صفر).
    - `mean` بيمسك التغطية الجزئية: تغطية نص اللوجو **بترفع** التباين (٨٥٫٨ ← ٩٥٫١)
      بس بتحرّك متوسط اللمعان +٨٥٫٤، والضربة السليمة بتحرّكه +٤٦٫٩ — فالتسامح ±٦٥.

    `boxes` = [(اسم, std_peak, std_base, mean_shift), ...]
    """
    details, ok = [], True
    ratio = (muzzle / base_muzzle) if base_muzzle else 0.0
    details.append(f"فم المدفع: لمعان {muzzle:.1f} · النضيف {base_muzzle:.1f} · النسبة {ratio:.2f}× "
                   f"(الحد {CANNON_MIN_MUZZLE:.0f} و{CANNON_MUZZLE_RATIO:.1f}×)")
    if muzzle < CANNON_MIN_MUZZLE:
        ok = False
        details.append("لمعان نافذة الفم تحت الحد المطلق — مفيش ضربة عند فم المدفع")
    if ratio < CANNON_MUZZLE_RATIO:
        ok = False
        details.append("الضربة مش باينة عند الفم — اللمعان زاد أقل من ١٫٦× عن الفريم النضيف")
    if std_peak is not None and std_base is not None:
        details.append(f"(للمعلومة) تباين الفريم كله: {std_peak:.1f} مقابل {std_base:.1f}")
    for label, b_peak, b_base, shift in boxes:
        c = (b_peak / b_base) if b_base else 0.0
        details.append(f"تباين {label}: {b_peak:.1f} مقابل {b_base:.1f} "
                       f"({c*100:.0f}% · الحد {CANNON_MIN_CONTRAST*100:.0f}%) · "
                       f"اللمعان {shift:+.1f} (الحد ±{CANNON_LOGO_MEAN_TOL:.0f})")
        if c < CANNON_MIN_CONTRAST:
            ok = False
            details.append(f"{label} اتمسح — تباينه جوه الصندوق انهار عن ٨٥٪ من النضيف")
        if abs(shift) > CANNON_LOGO_MEAN_TOL:
            ok = False
            details.append(f"{label} اتغطى — لمعانه اتحرك {shift:+.1f}، أكتر من ±{CANNON_LOGO_MEAN_TOL:.0f} "
                           "(تغطية جزئية كمان، مش بس الكاملة)")
    return ok, details


def _cannon_luma(frame_path, mx, my, fw, fh):
    """(لمعان نافذة الفم ٤٠×٤٠, تباين الفريم) — الإحداثي نسبي فبيشتغل على أي مقاس."""
    from PIL import Image
    import numpy as _np
    a = _np.asarray(Image.open(frame_path).convert("L"), dtype=_np.float32)
    H, W = a.shape
    x = int(round(mx * W / float(fw)))
    y = int(round(my * H / float(fh)))
    half = CANNON_WINDOW // 2
    x0, x1 = max(0, x - half), min(W, x + half)
    y0, y1 = max(0, y - half), min(H, y + half)
    if x1 <= x0 or y1 <= y0:
        raise RuntimeError("نافذة الفم بره الفريم")
    muzzle = float(a[y0:y1, x0:x1].mean())
    return muzzle, float(a.std())


def _cannon_box(frame_path, box):
    """بكسلات صندوق اللوجو (لمعان) — التباين بيتقاس **جواه** مش على الفريم كله."""
    from PIL import Image
    import numpy as _np
    a = _np.asarray(Image.open(frame_path).convert("L"), dtype=_np.float32)
    H, W = a.shape
    bx0 = int(round(box[0] * W)); by0 = int(round(box[1] * H))
    bx1 = bx0 + int(round(box[2] * W)); by1 = by0 + int(round(box[3] * H))
    bx0, by0 = max(0, bx0), max(0, by0)
    bx1, by1 = min(W, bx1), min(H, by1)
    if bx1 - bx0 < 2 or by1 - by0 < 2:
        raise RuntimeError("صندوق اللوجو بره الفريم أو أصغر من بكسلتين")
    return a[by0:by1, bx0:bx1]


def _cannon_box_shift(clean_box, peak_box):
    """فرق متوسط لمعان صندوق اللوجو بين النضيف والذروة.

    التباين لوحده بيمسك التغطية الكاملة (أبيض على أبيض = صفر)، بس **مش** بيمسك
    تغطية نص اللوجو: النص الأبيض على خلفية غامقة بيرفع التباين. قِسنا الحالتين:
    صندوق اللوجو في ريل ١ يناير بيزيد ٢٫٩ في المتوسط، ونص اللوجو مغطي بيزيد ٨٠.
    """
    import numpy as _np
    if clean_box.shape != peak_box.shape:
        raise RuntimeError("صندوق اللوجو بمقاسين مختلفين — مش هقدر أقارن")
    return float(peak_box.mean() - clean_box.mean())


def _cannon_frame(reel_path, at, out):
    run(["ffmpeg", "-v", "error", "-y", "-ss", "%.3f" % max(0.0, at), "-i", reel_path,
         "-frames:v", "1", out])
    return os.path.exists(out) and os.path.getsize(out) > 0


def check_cannon(pkg, manifest, opts=None):
    """المدفع بيضرب (قاعدة حمادة، ٢ يناير ٢٠٢٧: «دا قاعده» مش اقتراح).

    تلات طبقات: إعلان المانيفست · **البكسل** · الصوت المعلن.
    البكسل هو اللي بيمنع «إعلان صح وضربة غلط»: بياخد الفريم عند
    `end_card.cannon_flash_sec` ويقيس نافذة ٤٠×٤٠ حوالين فم المدفع من سجل
    القوالب (`tools/reel/templates/logo-muzzle.json`، الإحداثي نسبي فبيشتغل على
    أي مقاس). تحته الحد = مفيش ضربة. وكمان لمعان باقي الفريم ما يزيدش عن
    المرجع المعتمد — فوق كده الضربة غطّت اللوجو.
    """
    import tempfile as _tf
    assets = manifest.get("assets") or {}
    if not assets.get("reel"):
        return Result("cannon", "المدفع بيضرب في الريل", True,
                      ["مش منطبق — الباقة مش ريل"], fatal=False)
    ec = manifest.get("end_card") or {}
    declared = {str(f.get("path") or "") for f in (manifest.get("files") or []) if isinstance(f, dict)}
    details, ok = [], True
    if ec.get("cannon_fired") is not True:
        ok = False
        details.append("end_card.cannon_fired مش true — القاعدة إن المدفع بيضرب في كل ريل، مش عنصر ثابت")
    try:
        flash_at = float(ec.get("cannon_flash_sec"))
    except (TypeError, ValueError):
        flash_at = None
    if flash_at is None or flash_at <= 0:
        ok = False
        details.append("end_card.cannon_flash_sec ناقص — لحظة الضربة بالثانية من أول الريل")
    sound = str(ec.get("cannon_sound") or "").strip()
    if not sound:
        ok = False
        details.append("end_card.cannon_sound ناقص — صوت ضربة واحدة لازم يكون معلن")
    elif sound not in declared:
        ok = False
        details.append(f"end_card.cannon_sound «{sound}» مش معلن في files[] — الصوت لازم يكون ملف في الباقة")
    # الضربة في نفس لحظة «رمضان كريم» مكتوبة ومنطوقة (حمادة، ٢ يناير ٢٠٢٧).
    try:
        brand_at = float(ec.get("brand_word_sec"))
    except (TypeError, ValueError):
        brand_at = None
    if brand_at is None:
        ok = False
        details.append("end_card.brand_word_sec ناقصة — لحظة ظهور ونطق «رمضان كريم» لازم تتعلن، "
                       "والضربة بتحصل معاها")
    elif flash_at is not None:
        gap = abs(flash_at - brand_at)
        details.append(f"الضربة عند {flash_at:.2f}ث و«رمضان كريم» عند {brand_at:.2f}ث — الفرق {gap:.2f}ث "
                       f"(الحد {CANNON_BRAND_TOL:.2f})")
        if gap > CANNON_BRAND_TOL:
            ok = False
            details.append("الضربة مش في نفس لحظة «رمضان كريم» — القاعدة إنها تضرب مع الكلمة كتابةً ونطقًا")

    # ---- البكسل ----
    reel = None
    for it in (manifest.get("files") or []):
        if str(it.get("path") or "").endswith(".mp4") and "4x5" not in str(it.get("path") or ""):
            reel = str(it["path"])
            break
    if not reel:
        ok = False
        details.append("مفيش ريل ٩:١٦ في files[] — مش قادر أقيس الضربة")
    elif flash_at is not None and flash_at > 0:
        template = str((manifest.get("format") or {}).get("template") or "sting-endcard-1080x1920")
        try:
            tpl = _cannon_template(template)
            mx, my = tpl["muzzle"]; fw, fh = tpl["frame"]
        except RuntimeError as e:
            # بنكمّل عشان الرسالة تحمل كل اللي اتلقى، مش أول حاجة بس
            ok = False
            details.append(str(e))
            details.append(f"سجّل فم المدفع للقالب «{template}» في {CANNON_REGISTRY}")
            mx = None
        path = str((pkg / reel).resolve())
        tmp = _tf.mkdtemp(prefix="gate_cannon_")
        flash_png = os.path.join(tmp, "flash.png")
        base_png = os.path.join(tmp, "base.png")
        try:
            if mx is None:
                raise RuntimeError("مفيش فم مدفع مسجّل — مش هقيس على رقم مخمّن")
            if not _cannon_frame(path, flash_at, flash_png):
                raise RuntimeError("مش قادر أطلّع فريم لحظة الضربة")
            if not _cannon_frame(path, flash_at - CANNON_BASELINE_BACK, base_png):
                raise RuntimeError("مش قادر أطلّع الفريم اللي قبل الضربة")
            muzzle, std_peak = _cannon_luma(flash_png, mx, my, fw, fh)
            base_muzzle, std_base = _cannon_luma(base_png, mx, my, fw, fh)
            boxes = []
            for key, label in ((CANNON_LOGO_KEY, "الشعار الكبير"), (CANNON_LINK_KEY, "سطر اللينك")):
                pa = _cannon_box(flash_png, tpl["box" if key == CANNON_LOGO_KEY else "link_box"])
                ba = _cannon_box(base_png, tpl["box" if key == CANNON_LOGO_KEY else "link_box"])
                boxes.append((label, float(pa.std()), float(ba.std()), _cannon_box_shift(ba, pa)))
        except RuntimeError as e:
            ok = False
            details.append(str(e))
        else:
            pix_ok, pix_details = _cannon_verdict(muzzle, base_muzzle, boxes, std_peak, std_base)
            details.extend(pix_details)
            if not pix_ok:
                ok = False
    if ok:
        details.append("المدفع بيضرب: ومضة مقاسة + صوت معلن ✓")
    return Result("cannon", "المدفع بيضرب في الريل", ok, details,
                  fix="أعلن end_card.cannon_fired=true وcannon_flash_sec (لحظة الضربة) "
                      "وbrand_word_sec (لحظة «رمضان كريم») وcannon_sound، "
                      "وخلّي الضربة فعلًا باينة عند فم المدفع من غير ما تغطي اللوجو")


# ---------------------------------------------------------------- قصة الريل
# قرار حمادة (٢ يناير ٢٠٢٧، ٦:٤٧ م): «العدّاد جزء من الكلام قبل النهاية» — مش كارت
# عدّاد لوحده. والهوك لازم يكون مكتوب ومنطوق في أول ٣ ثواني. البوابة كانت بتعدّي
# ريل ناقص ٣٧/٣٧ لأنها مكانتش بتفحص الاتنين دول خالص.

REEL_HOOK_SEC = 3.0          # الهوك: مكتوب + منطوق قبل كده
REEL_COUNT_GAP_MAX = 2.6     # أقصى فرق بين نهاية العدّاد وبداية كارت النهاية
REEL_COUNT_GAP_SLACK = 0.3   # هامش القياس

_DIAC = re.compile(r"[\u064B-\u0652\u0670\u0640]")


def _story_norm(s):
    """تطبيع للمقارنة: تشكيل وتطويل وتوحيد الألف/الياء/التاء + أرقام عربية-هندية."""
    t = _DIAC.sub("", str(s or ""))
    t = t.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
    t = t.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
    t = re.sub(r"[^\w\s]", " ", t)
    return " ".join(t.split()).lower()


def _story_drawn(pkg):
    """النص المرسوم فعلًا (drawn_text.json) — مش إعلان المانيفست."""
    p = Path(pkg) / "drawn_text.json"
    if not p.exists():
        return None
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None
    out = []
    for _f, items in (data.items() if isinstance(data, dict) else []):
        for it in items or []:
            if isinstance(it, str):
                out.append(it)
    return out


def _story_hook(script, lines, drawn):
    """أول سطر منطوق في أول ٣ ثواني + نصه مكتوب على الشاشة."""
    details = []
    script_lines = [x.strip() for x in re.split(r"[.؟!\n]+", str(script or "")) if x.strip()]
    if not script_lines:
        return False, ["مفيش سكريبت معلن — مش قادر أتحقق من الهوك"]
    first = script_lines[0]
    if not lines:
        return False, ["مفيش توقيتات كلام (voice.lines) — مش قادر أعرف الهوك بدأ إمتى"]
    try:
        start = float(lines[0][0])
    except Exception:
        return False, ["voice.lines أول سطر مش رقمين — مش قادر أقرا بداية الهوك"]
    details.append(f"أول سطر منطوق: «{first}» عند {start:.2f}ث")
    if start > REEL_HOOK_SEC:
        return False, details + [f"الهوك بيبدأ بعد {REEL_HOOK_SEC:.0f}ث — لازم يكون في أول {REEL_HOOK_SEC:.0f} ثواني"]
    if drawn is None:
        return False, details + ["مفيش drawn_text.json — مفيش دليل إن الهوك مكتوب على الشاشة"]
    flat = _story_norm(" ".join(drawn))
    words = [w for w in _story_norm(first).split() if len(w) > 1]
    missing = [w for w in words if w not in flat]
    if missing:
        return False, details + [f"الهوك منطوق ومش مكتوب: ناقص «{' '.join(missing[:6])}»"]
    return True, details + ["الهوك مكتوب ومنطوق في أول ٣ ثواني ✓"]


def _story_countdown(script, lines, drawn, end_start, site_days):
    """العدّاد مكتوب ومنطوق قبل كارت النهاية، والرقم مطابق لعداد الموقع."""
    details = []
    if drawn is None:
        return False, ["مفيش drawn_text.json — مفيش دليل إن العدّاد مكتوب"]
    nums = []
    for d in drawn:
        n = _story_norm(d)
        if re.fullmatch(r"\d{1,3}", n):
            nums.append(int(n))
    if not nums:
        return False, ["مفيش رقم عدّاد مرسوم على الشاشة"]
    shown = nums[0]
    details.append(f"العدّاد المرسوم: {shown}")
    if site_days is not None and shown != site_days:
        return False, details + [f"رقم العدّاد المرسوم {shown} مختلف عن عداد الموقع {site_days} يوم النشر"]
    flat = _story_norm(" ".join(drawn))
    if "باقي" not in flat:
        return False, details + ["مفيش سطر «باقي … يوم على رمضان» مكتوب — العدّاد لازم يبقى جزء من الكلام"]
    script_lines = [x.strip() for x in re.split(r"[.؟!\n]+", str(script or "")) if x.strip()]
    idx = next((i for i, l in enumerate(script_lines) if "باقي" in _story_norm(l)), None)
    if idx is None:
        return False, details + ["العدّاد مش منطوق في السكريبت — لازم يتقال في الكلام قبل النهاية"]
    try:
        spoken_end = float(lines[idx][1])
    except Exception:
        return False, details + ["مفيش توقيت لنهاية سطر العدّاد في voice.lines"]
    if end_start is None:
        return False, details + ["مش قادر أحدد بداية كارت النهاية (brand_word_sec / cannon_flash_at_sec)"]
    gap = end_start - spoken_end
    details.append(f"نهاية العدّاد {spoken_end:.2f}ث · بداية الإند كارد {end_start:.2f}ث · الفرق {gap:.2f}ث")
    if gap < 0:
        return False, details + ["كارت النهاية بدأ قبل ما الكلام عن العدّاد يخلص"]
    if gap > REEL_COUNT_GAP_MAX + REEL_COUNT_GAP_SLACK:
        return False, details + [f"الفرق {gap:.2f}ث أكبر من {REEL_COUNT_GAP_MAX}ث — العدّاد بعيد عن النهاية، مش جزء منها"]
    return True, details + ["العدّاد جزء من الكلام قبل النهاية ✓"]


def _site_days(pkg_date):
    """عداد الموقع يوم النشر — من نفس countdown-core.js اللي الصفحة بتشغّله.

    مش من الرقم المخبوز في الصفحات: المخبوز بيتأخر لو الرندر ماوصلش، والريل
    بيتعمل على الرقم الصح. بنحسب بـnode على لحظة السلوت (٢٠:٤٥ القاهرة).
    """
    root = Path(__file__).resolve().parent.parent
    core = root / "countdown-core.js"
    if not core.exists() or not pkg_date:
        return None
    code = ("global.window={};" + core.read_text(encoding="utf-8")
            + ";const t=Date.parse(process.argv[1]);"
              "if(isNaN(t)){process.exit(3)}"
              "process.stdout.write(String(window.RK.daysLeft(t)));")
    try:
        out = subprocess.run(["node", "-e", code, f"{pkg_date}T20:45:00+02:00"],
                             capture_output=True, text=True, timeout=20)
        v = out.stdout.strip()
        return int(v) if v.isdigit() else None
    except Exception:
        return None


def check_reel_story(pkg, manifest, opts):
    """قصة الريل: هوك مكتوب ومنطوق، وعدّاد جزء من الكلام قبل النهاية.

    البوابة عدّت ريل ٢ يناير ٣٧/٣٧ وهو ناقص، لأن مفيش فحص كان بيسأل:
    هل في هوك في أول ٣ ثواني؟ وهل العدّاد قبل النهاية بكلام مش كارت لوحده؟
    """
    details, ok = [], True
    assets = manifest.get("assets") or {}
    if not assets.get("reel"):
        return Result("reelstory", "قصة الريل: هوك + عدّاد قبل النهاية", True,
                      ["مش منطبق — الباقة مش ريل"], fatal=False)
    voice = manifest.get("voice") or {}
    script = voice.get("script")
    lines = voice.get("lines") or []
    drawn = _story_drawn(pkg)
    ec = manifest.get("end_card") or {}
    end_start = None
    for k in ("brand_word_sec", "cannon_flash_at_sec", "cannon_flash_sec"):
        try:
            if ec.get(k) is not None:
                end_start = float(ec[k]); break
        except (TypeError, ValueError):
            pass
    pkg_date = str(manifest.get("package_id") or "")[:10]
    days = _site_days(pkg_date)

    hook_ok, hook_d = _story_hook(script, lines, drawn)
    details.append("— الهوك —"); details.extend(hook_d)
    if not hook_ok:
        ok = False
    cnt_ok, cnt_d = _story_countdown(script, lines, drawn, end_start, days)
    details.append("— العدّاد —"); details.extend(cnt_d)
    if not cnt_ok:
        ok = False
    return Result("reelstory", "قصة الريل: هوك + عدّاد قبل النهاية", ok, details,
                  fix="اكتب الهوك على الشاشة وقوله في أول ٣ ثواني، وخلي العدّاد جزء من "
                      "الكلام قبل كارت النهاية بفرق ≤ ٢٫٦ث ورقمه مطابق لعداد الموقع")


def check_end_link(pkg, manifest, opts):
    """لينك كارت النهاية: ذهبي، تحت الكلام الختامي مباشرة (حمادة ٢٩ ديسمبر ٢٠٢٦ ٩:٣٩ م).
    بيقرا مكان اللينك من reel/template-lock.md ويقيس لون البكسلات في الشريط ده
    على آخر فريم — مش بيثق في إعلان."""
    import os as _os
    import tempfile as _tf
    details, ok = [], True
    fmt = manifest.get("format") or {}
    eff = str(fmt.get("rules_effective_from") or "").strip()
    pkg_date = str(manifest.get("package_id") or "")[:10]
    if eff and pkg_date and pkg_date < eff:
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", True,
                      [f"القاعدة سارية من {eff} — الباقة {pkg_date} قبلها، مش منطبقة"],
                      fatal=False)
    root = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
    lock_rel = "reel/template-lock.md"
    lock_state = rule_file_state(lock_rel)
    if lock_state == "missing":
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", True,
                      [f"مش منطبق — {lock_rel} مش موجود في الريبو (لا في الفرع ولا على main)"],
                      fatal=False)
    lock_p = _os.path.join(root, lock_rel)
    if lock_state == "on_main":
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", False,
                      [f"{lock_rel} موجود على main ومش موجود في الفرع — حد ناى بيه، مش عيب في الباقة"],
                      fix="رجّع الملف للفرع أو شغّل البوابة من فرع فيه الملف")
    txt = open(lock_p, encoding="utf-8").read()
    m = re.search(r"```json\n(.*?)```", txt, re.S)
    try:
        lock = json.loads(m.group(1))
        y0, y1 = lock["end"]["link"]
    except Exception as e:
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", False,
                      [f"مش قادر أقرا مكان اللينك من القالب: {e}"],
                      fix="تأكد إن end.link موجود في JSON القالب")
    reel = None
    for it in (manifest.get("files") or []):
        if it.get("path", "").endswith(".mp4") and "4x5" not in it.get("path", ""):
            reel = it["path"]
            break
    if not reel:
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", False,
                      ["مفيش ريل ٩:١٦"], fix="أعلن reel.mp4 في المانيفست")
    path = str((pkg / reel).resolve())
    code, out, err = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path])
    try:
        dur = float(out.strip().splitlines()[0])
    except Exception:
        return Result("end_link", "لينك النهاية ذهبي تحت الختام", False,
                      ["مش قادر أقرا مدة الريل"], fix="اتأكد إن reel.mp4 سليم")
    tmp = _tf.mkdtemp(prefix="gate_endlink_")
    frame = _os.path.join(tmp, "end.png")
    run(["ffmpeg", "-v", "error", "-y", "-ss", "%.2f" % max(0.0, dur - 0.4), "-i", path,
         "-frames:v", "1", frame])
    try:
        from PIL import Image
        import numpy as _np
        a = _np.asarray(Image.open(frame).convert("RGB"), dtype=_np.int16)
        H = a.shape[0]
        k = H / 1920.0
        band = a[int(y0 * k):int(y1 * k) + int(40 * k), :, :]
        if band.size == 0:
            raise RuntimeError("شريط اللينك فاضي")
        r, g, b = band[:, :, 0], band[:, :, 1], band[:, :, 2]
        gold = (r > 150) & (g > 110) & (b < 140) & ((r - b) > 40)
        white = (r > 200) & (g > 200) & (b > 200)
        ng, nw = int(gold.sum()), int(white.sum())
        details.append(f"الشريط {int(y0)}–{int(y1)}: ذهبي {to_int_ar(ng)} بكسل · أبيض {to_int_ar(nw)} بكسل")
        if ng < 300:
            ok = False
            details.append("مفيش لينك ذهبي في شريط النهاية — لازم ذهبي تحت الكلام الختامي")
        elif nw > ng:
            ok = False
            details.append("اللينك في شريط النهاية مش ذهبي (بكسلات أبيض أكتر من الذهبي)")
        else:
            details.append("اللينك ذهبي تحت الكلام الختامي ✓")
    except Exception as e:
        ok = False
        details.append(f"مش قادر أقيس لون اللينك: {e}")
    return Result("end_link", "لينك النهاية ذهبي تحت الختام", ok, details,
                  fix="ارسم اللينك بلون GOLD وحجم أوضح تحت سطر الختام مباشرة")


# ملفات الباقة اللي مش لازم تتعلن في المانيفست: المانيفست نفسه، نتيجة البوابة،
# ملف النص اللي المولّد كتبه (sidecar)، وخريطة التسليم.
MANIFEST_EXEMPT = {"manifest.json", "manifest.src.json", "gate_result.json", "MAPPING.txt"}
MANIFEST_EXEMPT_PREFIX = ("drawn_",)
MANIFEST_REQUIRED = ("package_id", "publish_at", "counter", "files", "caption_file", "assets")


IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp"}


def declares_slides(manifest):
    """الباقة بتعلن سلايدات؟ (assets.slides = true)"""
    a = manifest.get("assets") if isinstance(manifest, dict) else None
    return bool(isinstance(a, dict) and a.get("slides") is True)


def package_images(pkg, manifest):
    """كل صور الباقة: من files[] في المانيفست + أي صورة في المجلد."""
    rels = []
    for f in (manifest.get("files") or []) if isinstance(manifest, dict) else []:
        rel = (f or {}).get("path")
        if rel and Path(rel).suffix.lower() in IMAGE_EXT:
            rels.append(rel)
    for q in sorted(pkg.rglob("*")):
        if q.is_file() and q.suffix.lower() in IMAGE_EXT:
            rel = str(q.relative_to(pkg))
            if rel not in rels:
                rels.append(rel)
    return rels


def image_library():
    """مكتبة الصور المفحوصة (tools/images/library.json) — فاضية لو مش موجودة."""
    path = Path(__file__).resolve().parent / "images" / "library.json"
    if not path.exists():
        return {}
    try:
        raw = path.read_text(encoding="utf-8").strip()
        if not raw:
            return {}
        return (json.loads(raw) or {}).get("images") or {}
    except (json.JSONDecodeError, OSError):
        return {}


def library_verdict(lib, path):
    """حكم props المسجّل للصورة بالبصمة، أو None لو مش مسجّلة."""
    try:
        h = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    except OSError:
        return None
    return lib.get(h)


HUMAN_REVIEW_FIELDS = ("by", "at", "reason", "evidence")


def human_review(entry):
    """الإعفاء البشري المسجّل على الصورة، أو None.

    قرار ٢ يناير ٢٠٢٧: الكاشف بيمسك الشكل مش الحاجة (مطحنة فلفل · أغطية طواجن
    اتقروا قزايز)، فالعين اللي شافت الصورة تقدر تعفيها — **بشرط توثيق كامل**:
    by (اسم المراجع) · at (التاريخ) · reason · evidence. مفيش إعفاء مجهول،
    والإعفاء مربوط بالبصمة: الصورة لو اتغيّرت بتبقى بصمة تانية ومدخل تاني،
    فالإعفاء بيسقط لوحده — الإعفاء للصورة مش للمسار.
    """
    hr = entry.get("human_review") if isinstance(entry, dict) else None
    if not isinstance(hr, dict):
        return None
    if any(not str(hr.get(k) or "").strip() for k in HUMAN_REVIEW_FIELDS):
        return None
    return hr


def library_verdict_errors(entry, lib_size):
    """block دايمًا · warn تحت ٢٠ صورة · من ٢٠ بقى block · مفيش حكم = أحمر."""
    if not entry:
        return ["مفيش حكم props مسجّل في المكتبة"]
    hr = entry.get("human_review")
    if isinstance(hr, dict):
        missing = [k for k in HUMAN_REVIEW_FIELDS if not str(hr.get(k) or "").strip()]
        if missing:
            return ["إعفاء بشري ناقص (" + " · ".join(missing) + ") — مفيش إعفاء مجهول"]
        if human_review(entry):
            return []
    pg = entry.get("props") or {}
    verdict = pg.get("verdict")
    if verdict == "block":
        return list(pg.get("problems") or ["props مرفوضة"])
    if verdict == "warn":
        if lib_size >= 20:
            return ["props warn واتحوّل block (المكتبة "
                    f"{lib_size} صورة ≥ 20): " + " · ".join(pg.get("warnings") or [])]
        return []
    if verdict in ("clean",):
        return []
    return [f"حكم props مش معروف «{verdict}» — اعتبره غير مفحوص"]


def _library_dirty():
    """المكتبة معدّلة وغير متكومتة؟ (حارس ٢ يناير ٢٠٢٧).

    الحكاية: `images/gate.py --intake-dir` بيكتب `tools/images/library.json` في
    الشجرة، وأنا كومتت الباقة بس — فالبوابة عدّت عندي وفشلت على main برسالة
    «صور من غير حكم props مسجّل». الفحص كان شغال صح؛ الشجرة هي اللي كانت بتكدب.
    """
    import subprocess as _sp
    root = Path(__file__).resolve().parents[1]
    lib = root / "tools" / "images" / "library.json"
    if not lib.exists():
        return False
    try:
        r = _sp.run(["git", "-C", str(root), "status", "--porcelain", "--",
                     "tools/images/library.json"], capture_output=True, text=True, timeout=10)
    except Exception:
        return False
    return bool(r.stdout.strip())


def check_props(pkg, manifest):
    """props الصورة — ممنوع أي حاجة بتتقري خمر.

    حمادة (١ يناير ٢٠٢٧) على سلايد فيه كأسين بساق وديكانتر: «في سياق علامة دينية
    رمضانية ده بيتقرا خمر، حتى لو هو عصير». فالفحص ده أوتوماتيك:

      · أي prop فيه wine · stemware · wine glass · decanter · champagne · cocktail
        (+ المقابلات العربي) → أحمر.
      · المشروبات من قايمة مسموحة بس: water · juice · tea · coffee · qamar al-din · laban.
      · قزازة أو صب (٢ يناير ٢٠٢٧) → أحمر: قزازة في الكادر بأي ثقة، وقزازة مع كوب
        أو مع شخص، ومهما كان المشروب. المشهد بيتقري مش الشيء.
      · `props` و`drinks` إجباريين في كل سطر — السطر اللي مش معلن مش بينتجه.

    الفحص بيشتغل على الـspec (وقبل التوليد كمان في build_collection.py)، ومش
    مستني صورة تتولد عشان يمسك الغلطة.
    """
    if _library_dirty():
        return Result("props", "props الصورة (ممنوع الخمر)", False,
                      ["مكتبة الصور معدّلة وغير متكومتة — الحكم اللي شايفه مش موجود على main. "
                       "كومت tools/images/library.json الأول (أو اعمله PR) وبعدين أعد البوابة."],
                      fix="git add tools/images/library.json && git commit — أي حكم مش متكومت مش حكم")
    problems = []
    warnings = []
    checked = 0
    spec_path = None
    for name in ("spec.json", "slides.json"):
        if (pkg / name).exists():
            spec_path = pkg / name
            break
    if spec_path is not None:
        try:
            data = json.loads(spec_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          [f"{spec_path.name} مش JSON سليم: {exc}"])
        items = data.get("slides") if isinstance(data, dict) else data
        if not isinstance(items, list) or not items:
            # spec فاضي = نفس «مفيش spec»: ملف فاضي مش تهرّب.
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          [f"{spec_path.name} موجود بس فاضي — مفيش ولا سطر متفحص"],
                          fix="اكتب سطر لكل سلايد: key + time_of_day + props + drinks")
        pkg_imgs = package_images(pkg, manifest)
        if declares_slides(manifest) and not pkg_imgs:
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          ["الباقة بتعلن سلايدات (assets.slides) ومفيها ولا صورة"],
                          fix="ضيف صور السلايدات أو شيل إعلان السلايدات")
        if pkg_imgs and len(items) != len(pkg_imgs):
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          [f"الـspec معلن {len(items)} سلايد والباقة فيها {len(pkg_imgs)} صورة — "
                           "كل صورة لازم يكون لها سطر"],
                          fix="طابق الـspec مع صور الباقة (سطر لكل صورة)")
        checked += len(items)
        # طبقة الإعلان + طبقة الرؤية (لو مفتاح الرؤية مضبوط في البيئة).
        res = propscheck.check_all(items, images_dir=str(pkg))
        problems = list(res["problems"])
        vis = res["vision"]
        if vis["status"] == "ready":
            vision_line = (f"الرؤية شافت {vis['checked']} صورة "
                           f"(مزوّد {vis['provider']})")
            warns = vis.get("warnings") or []
            if warns:
                vision_line += f" · {len(warns)} ملاحظة (warn مش رفض)"
                warnings = warns
        elif vis["status"] in ("error", "missing_dependency"):
            # الفحص متوقّع ومش قادر يشتغل (مكتبة ناقصة / نداء فشل) → فشل مغلق.
            problems.append(f"طبقة الرؤية متوقّعة بس مش قادرة تشتغل: {vis.get('error')}")
            vision_line = ""
        else:
            vision_line = f"طبقة الرؤية مش منطبق ({vis.get('error') or 'مفيش مفتاح'})"
    mprops = manifest.get("props") if isinstance(manifest, dict) else None
    if mprops is not None:
        mdrinks = manifest.get("drinks")
        problems += propscheck.check_slide({"key": "manifest", "props": mprops,
                                            "drinks": mdrinks if mdrinks is not None else []})
        checked += 1
    if spec_path is None and mprops is None:
        # مفيش spec: لو الباقة بتعلن سلايدات → أحمر (لازم spec).
        # غير كده: كل صورة في الباقة لازم يكون لها حكم props مسجّل في المكتبة.
        if declares_slides(manifest):
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          ["الباقة بتعلن سلايدات ومفيهاش spec.json — الصور مش متفحصة"],
                          fix="ضيف spec.json فيه key + time_of_day + props + drinks لكل سلايد")
        imgs = package_images(pkg, manifest)
        if not imgs:
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          ["مفيش spec.json ومفيش صور في الباقة — مفيش حاجة اتفحصت"])
        lib = image_library()
        missing = [rel for rel in imgs if not library_verdict(lib, pkg / rel)]
        if missing:
            return Result("props", "props الصورة (ممنوع الخمر)", False,
                          ["صور من غير حكم props مسجّل في مكتبة الصور: "
                           + " · ".join(missing[:10])],
                          fix="python3 tools/images/gate.py --intake-dir <مجلد الباقة> "
                              "--source .. --license .. --checked-by ..")
        problems, warnings = [], []
        for rel in imgs:
            problems += [f"{rel}: {e}" for e in
                         library_verdict_errors(library_verdict(lib, pkg / rel), len(lib))]
        if problems:
            return Result("props", "props الصورة (ممنوع الخمر)", False, problems,
                          fix="بدّل الصورة أو ارفع حكمها في المكتبة")
        exempt = []
        for rel in imgs:
            hr = human_review(library_verdict(lib, pkg / rel))
            if hr:
                exempt.append(f"{rel} — إعفاء بشري: {hr.get('by')} · {hr.get('reason')}")
        details = [f"{len(imgs)} صورة في الباقة، كلها لها حكم props في المكتبة"]
        if exempt:
            details.append(f"إعفاء بشري مستخدم: {len(exempt)} صورة")
            details += exempt
        return Result("props", "props الصورة (ممنوع الخمر)", True, details)
    if problems:
        return Result("props", "props الصورة (ممنوع الخمر)", False, problems,
                      fix="شيل الـprop أو بدّل الصورة، والمشروب من القايمة المسموحة")
    details = [f"{checked} سطر مفيهوش prop ممنوع · المشروبات من القايمة المسموحة"]
    if vision_line:
        details.append(vision_line)
    details += warnings[:12]
    return Result("props", "props الصورة (ممنوع الخمر)", True, details)


def check_timeofday(pkg, manifest):
    """وقت الصورة = وقت السطر.

    حمادة: «جو الفطار ساعة المغرب لازم صور المغرب تطابق والفجر تطابق»،
    وقال «عينك مش كفايه» — يعني الفحص أوتوماتيك.

    الباقة بتحمل `spec.json`: لستة السلايدات، كل واحد فيه `key` (اسم الملف)
    و`time_of_day` (asr / maghrib / night / fajr). الفحص بيقيس ضو كل سلايد
    من البكسلات (مش من الـspec) وبيقارنه بالوقت المعلن:
      · مخالف  → أحمر، الباقة ما تعديش.
      · مطابق  → الفحص عدّى للسلايد ده.
      · مفيش دليل حاسم → «مش منطبق» للسلايد ده (مش أحمر ومش شهادة كدب).

    لو الباقة مفيهاش spec، أو الـspec مفيهوش `time_of_day`، الفحص «مش منطبق»
    — مش أخضر. والعمود نفسه إجباري في أي spec موجود: سطر من غير وقت = أحمر.
    """
    spec_path = None
    for name in ("spec.json", "slides.json"):
        if (pkg / name).exists():
            spec_path = pkg / name
            break
    if spec_path is None:
        if declares_slides(manifest):
            return Result("timeofday", "وقت الصورة = وقت السطر", False,
                          ["الباقة بتعلن سلايدات ومفيهاش spec.json — وقت الصور مش متفحص"],
                          fix="ضيف spec.json فيه key + time_of_day لكل سلايد")
        return Result("timeofday", "وقت الصورة = وقت السطر", True,
                      ["باقة مش سلايدات — فحص وقت اليوم مش منطبق (الصور بتتفحص "
                       "بمكتبة الصور)"], fatal=False)
    try:
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return Result("timeofday", "وقت الصورة = وقت السطر", False,
                      [f"spec.json مش JSON سليم: {exc}"])
    if isinstance(spec, dict):
        spec = spec.get("slides") or []
    if not isinstance(spec, list) or not spec:
        return Result("timeofday", "وقت الصورة = وقت السطر", False,
                      [f"{spec_path.name} موجود بس فاضي — مفيش ولا سطر متفحص"],
                      fix="اكتب سطر لكل سلايد: key + time_of_day")

    details, bad, passed, na, missing = [], [], 0, 0, []
    for item in spec:
        if not isinstance(item, dict):
            continue
        key = item.get("key") or item.get("out") or ""
        tod_value = (item.get("time_of_day") or "").strip()
        if not tod_value:
            missing.append(key or "(سطر من غير اسم)")
            continue
        if tod_value.lower() not in tod.ALLOWED_TIMES:
            bad.append(f"{key}: وقت غير معروف «{tod_value}» — القايمة المقفولة: "
                       + " · ".join(tod.ALLOWED_TIMES))
            continue
        rel = item.get("out") or (key + ".png")
        fpath = pkg / rel
        if not fpath.exists():
            bad.append(f"{rel}: الملف مش في الباقة")
            continue
        try:
            r = tod.check(fpath, tod_value)
        except Exception as exc:  # صورة تالفة = أحمر، مش تجاوز
            bad.append(f"{rel}: مش قادر أقرا الصورة ({exc})")
            continue
        m = r["metrics"]
        line = (f"{rel} [{tod_value}]: {r['reason']} · "
                f"سطوع {m['bright']} · محروق {m['hi']} · دافية {m['mid_warm']}")
        if r["verdict"] == "fail":
            bad.append(line)
        elif r["verdict"] == "pass":
            passed += 1
            details.append(line)
        else:
            na += 1
            details.append("مش منطبق — " + line)
    if missing:
        bad.append("سطور من غير وقت يوم (time_of_day): " + " · ".join(missing))
    summary = f"{passed} مطابق · {na} مش منطبق · {len(bad)} مخالف"
    if bad:
        return Result("timeofday", "وقت الصورة = وقت السطر", False,
                      bad + details, fix="بدّل الصورة بصورة وقتها مطابق للسطر")
    return Result("timeofday", "وقت الصورة = وقت السطر", True, [summary] + details)

def check_clip_sources(pkg, manifest):
    """مصدر كل لقطة في الريل مسجّل — بالرخصة.

    ١ يناير ٢٠٢٧: ريل ١ يناير فيه لقطة حارة مصدرها ما كانش مسجّل في أي مكان
    في الريبو وقت النشر. والكريدت اللي على الشاشة («المصدر: كانفا») كان
    **سطر ثابت** في reel/video-in-video/viv.py بيترسم على كل ريل — مش بيانات
    عن الفيديو ده. محتواه طلع صح (حمادة أكّد ١ يناير ٦:١٩م إن اللقطة إنشاء
    كانفا)، بس مكانه غلط: سطر في مولّد بيقول نفس الحكاية عن كل فيديو.

    القاعدة: كل لقطة ليها source وlicense. ولو الريل كله من كروت المشروع،
    سجّل clip.sources: [] صريح — الإعلان الفاضي مقبول، الغياب مش مقبول.
    """
    videos = [f for f in manifest.get("files") or []
              if isinstance(f, dict) and str(f.get("kind") or "").lower() == "video"]
    if not videos:
        return Result("clipsrc", "مصدر كل لقطة مسجّل", True,
                      ["مفيش فيديو في الباقة — الفحص مش منطبق"], fatal=False)

    clip = manifest.get("clip") or {}
    sources = clip.get("sources")
    if sources is None:
        return Result("clipsrc", "مصدر كل لقطة مسجّل", False,
                      ["مفيش clip.sources في المانيفست — الباقة فيها ريل ومصدر لقطاته مش مسجّل",
                       "لو الريل كله من كروت المشروع، سجّل clip.sources: [] صريح"],
                      fix="سجّل كل لقطة: source + license. اللقطة اللي مصدرها مش مثبت ما تتستخدمش")

    if not isinstance(sources, list):
        return Result("clipsrc", "مصدر كل لقطة مسجّل", False,
                      [f"clip.sources لازم تكون قايمة — لقيت {type(sources).__name__}"],
                      fix="clip.sources: [] أو [{source, license}, …]")

    bad = []
    for i, item in enumerate(sources, 1):
        if not isinstance(item, dict):
            bad.append(f"بند {to_int_ar(i)}: مش كائن")
            continue
        if not str(item.get("source") or "").strip():
            bad.append(f"بند {to_int_ar(i)}: مفيش source")
        if not str(item.get("license") or "").strip():
            bad.append(f"بند {to_int_ar(i)}: مفيش license")

    if bad:
        return Result("clipsrc", "مصدر كل لقطة مسجّل", False, bad,
                      fix="كل بند محتاج source (من فين) وlicense (بأي حق)")

    if sources:
        return Result("clipsrc", "مصدر كل لقطة مسجّل", True,
                      [f"{to_int_ar(len(sources))} لقطة، كلها بمصدر ورخصة ✓"])
    return Result("clipsrc", "مصدر كل لقطة مسجّل", True,
                  ["clip.sources: [] — الريل كله من كروت المشروع، مفيش لقطات خارجية ✓"])


def check_manifest(pkg, manifest, present=True):
    """الباقة لازم يكون فيها مانيفست كامل — من غيره مفيش فحص أصلًا.

    ليه (١ يناير ٢٠٢٧): باقة ١ يناير اتبنت بالإيد من غير `manifest.json`،
    و`tools/pipeline/check_isnad_voice.py` بياخد المانيفست كمدخل — فما اشتغلش
    خالص، وفحص الإسناد (ممنوع رقم يتنطق) اتعطّل من غير ما حد ياخد باله.
    وكمان `check_files` كان بيعدّي على «الباقة نص بس» لما `files[]` فاضية،
    فالملف اللي على القرص ومش معلن كان بيمر من غير بصمة ولا مراجعة.

    الفحص بيقفل الاتنين:
      ١) المانيفست موجود، JSON سليم، وفيه الحقول الإلزامية.
      ٢) كل ملف في مجلد الباقة معلن في `files[]` أو `caption_files` — مفيش
         ملف بيتسلّم من غير ما يكون مذكور (وبالتالي من غير بصمة).
    """
    if not present:
        return Result("manifest", "الباقة فيها مانيفست كامل", False,
                      [f"مفيش {pkg.name}/manifest.json — الباقة مش باقة",
                       "من غير المانيفست: بصمات الملفات · التوقيعات · فحص الإسناد · الكابشنات المعلنة — كلهم بيتعطّلوا"],
                      fix="جمّع المانيفست: node tools/delivery/assemble.mjs --package <dir>")

    details = []
    ok = True

    missing = [k for k in MANIFEST_REQUIRED if not manifest.get(k)]
    if missing:
        ok = False
        details.append("ناقص في المانيفست: " + " · ".join(missing))
    else:
        details.append("الحقول الإلزامية موجودة ✓")

    declared = set()
    for item in manifest.get("files") or []:
        rel = str(item.get("path") or "").strip()
        if rel:
            declared.add(rel)
    main_cap = str(manifest.get("caption_file") or "").strip()
    if main_cap:
        declared.add(main_cap)
    cap_files = manifest.get("caption_files") or {}
    if isinstance(cap_files, dict):
        declared.update(str(k).strip() for k in cap_files)
    elif isinstance(cap_files, list):
        declared.update(str(x).strip() for x in cap_files)

    undeclared = []
    for path in sorted(pkg.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(pkg).as_posix()
        if rel in MANIFEST_EXEMPT:
            continue
        if any(rel.startswith(pre) for pre in MANIFEST_EXEMPT_PREFIX):
            continue
        if rel not in declared:
            undeclared.append(rel)
    if undeclared:
        ok = False
        details.append("ملفات في الباقة ومش معلنة في المانيفست: " + " · ".join(undeclared))
    else:
        details.append(f"كل ملفات الباقة معلنة ({len(declared)} بند) ✓")

    if not (manifest.get("files") or []) and any(
            p.suffix.lower() in (".mp4", ".mov", ".wav", ".mp3", ".png", ".jpg", ".jpeg", ".webp")
            for p in pkg.rglob("*") if p.is_file()):
        ok = False
        details.append("الباقة فيها وسائط و`files[]` فاضية — مفيش بصمة على أي ملف")

    return Result("manifest", "الباقة فيها مانيفست كامل", ok, details,
                  fix="جمّع المانيفست بـassemble.mjs (بيحسب البصمات من الملفات نفسها) وعلن كل ملف في الباقة")


def check_files(pkg, manifest):
    """سلامة الملفات: موجودة وبصمتها مطابقة."""
    details = []
    ok = True
    files = manifest.get("files") or []
    if not files:
        return Result("files", "ملفات الباقة", True,
                      ["الباقة نص بس (كابشنات) — مفيش ملفات وسائط، والبصمة على الكابشن"], fatal=False)
    for item in files:
        path = (pkg / item["path"]).resolve()
        if not path.exists():
            ok = False
            details.append(f"مش موجود: {item['path']}")
            continue
        want = item.get("sha256")
        if want:
            got = sha256_file(path)
            if got != want:
                ok = False
                details.append(f"{item['path']}: البصمة مختلفة (اتغير بعد المراجعة)")
            else:
                details.append(f"{item['path']}: البصمة مطابقة ✓")
        else:
            details.append(f"{item['path']}: من غير بصمة (اتسجل)")
    return Result("files", "ملفات الباقة وبصماتها", ok, details,
                  fix="أعد حساب البصمة أو استبدل الملف — الملف اللي اتغير مش اللي اتراجع")




def check_voicesign(pkg, manifest):
    """توقيع وكيل النطق: النطق + السرعة مطابقة للمرجع."""
    details = []
    ok = True
    has_media = any(str(f.get("kind", "")).lower() in ("video", "audio")
                    for f in manifest.get("files", []))
    if not has_media:
        return Result("voicesign", "توقيع وكيل النطق (نطق + سرعة)", True,
                      ["مفيش فيديو ولا صوت في الباقة — توقيع النطق مش منطبق"], fatal=False)

    sign = (manifest.get("signoffs") or {}).get("voice") or {}
    if not sign:
        _script = str(((manifest.get("voice") or {}).get("script")) or "")
        sv = _source_verification_ok(manifest, _script if _script.strip() else None)
        if sv:
            return Result("voicesign", "توقيع وكيل النطق (نطق + سرعة)", True,
                          ["مفيش وكيل نطق وتشكيل شغال — تحقق بديل معلن في source_verification",
                           f"اللفظ المطابَق: {sv.get('text')}",
                           "قرار Main مكتوب ٣٠ ديسمبر ٢٠٢٦ · مسجّل في manifest.gate_changes"],
                          fatal=False)
        return Result("voicesign", "توقيع وكيل النطق (نطق + سرعة)", False,
                      ["مفيش signoffs.voice — التوقيع لازم يشمل السرعة مش النطق بس"],
                      fix="وكيل النطق يسجّل: الاسم + الوقت + بصمة النص + pace_ok: true")

    for field, label in (("agent", "اسم الموقّع"), ("at", "وقت التوقيع"),
                         ("script_sha256", "بصمة النص المنطوق")):
        if not sign.get(field):
            ok = False
            details.append(f"ناقص في توقيع النطق: {label}")

    if sign.get("pace_ok") is not True:
        ok = False
        details.append("التوقيع مفيهوش «السرعة مطابقة للمرجع» (pace_ok: true)")

    script = ((manifest.get("voice") or {}).get("script") or "").strip()
    if sign.get("script_sha256") and script:
        actual = hashlib.sha256(script.encode("utf-8")).hexdigest()
        if sign["script_sha256"] != actual:
            ok = False
            details.append("بصمة النص المنطوق مختلفة — النص اتغير بعد التوقيع")

    if ok:
        details.append(f"موقّع من {sign.get('agent')} في {sign.get('at')} — نطق + سرعة ✓")

    return Result("voicesign", "توقيع وكيل النطق (نطق + سرعة)", ok, details,
                  fix="وكيل النطق يوقّع على النص والسرعة (pace_ok) قبل التسليم")




# ---------------------------------------------------------------- تزامن الصوت مع الصورة

def detect_cuts(media_path, fps=10.0, threshold=1.5):
    """بيرجع أوقات قطع الكروت (لحظات تغيّر الصورة) — بفروق الفريمات."""
    import numpy as np
    from PIL import Image
    tmp = tempfile.mkdtemp(prefix="gate_sync_")
    try:
        code, out, err = run([
            "ffmpeg", "-v", "error", "-y", "-i", str(media_path),
            "-vf", f"fps={fps},scale=320:-1", str(Path(tmp) / "s%04d.png"),
        ])
        if code != 0:
            raise RuntimeError(f"ffmpeg فشل في استخراج فريمات المزامنة: {err.strip()[:200]}")
        files = sorted(Path(tmp).glob("s*.png"))
        frames = [np.asarray(Image.open(f).convert("RGB")).astype(np.float32) for f in files]
        diffs = []
        for i in range(1, len(frames)):
            diffs.append(float(np.abs(frames[i] - frames[i - 1]).mean()))
        if not diffs:
            return [], 0.0
        arr = np.array(diffs, dtype=np.float32)
        med = float(np.median(arr))
        thr = max(threshold, med + 2.0)
        cuts = []
        for i, d in enumerate(diffs):
            if d <= thr:
                continue
            near = [diffs[j] for j in range(max(0, i - 2), min(len(diffs), i + 3)) if j != i]
            local = float(np.median(near)) if near else 0.0
            if d < 3.0 * max(local, 0.35):
                continue
            t = (i + 1) / fps
            a = max(0, i - 1)
            b = min(len(frames) - 1, i + max(2, int(0.3 * fps)))
            if b > a and float(np.abs(frames[b] - frames[a]).mean()) < 0.5 * d:
                continue
            if not cuts or t - cuts[-1] > 0.5:
                cuts.append(round(t, 2))
        return cuts, round(med, 2)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def speech_segments(media_path, noise="-35dB", min_sil=0.25):
    """بيرجع فترات الكلام [start, end] — عكس السكوت."""
    code, out, err = run([
        "ffmpeg", "-hide_banner", "-i", str(media_path),
        "-af", f"silencedetect=noise={noise}:d={min_sil}", "-f", "null", "-",
    ])
    starts, ends = [], []
    for line in err.splitlines():
        if "silence_start:" in line:
            try:
                starts.append(float(line.split("silence_start:")[1].split()[0]))
            except Exception:
                pass
        elif "silence_end:" in line:
            try:
                ends.append(float(line.split("silence_end:")[1].split()[0]))
            except Exception:
                pass
    code, dout, derr = run(["ffprobe", "-v", "error", "-select_streams", "a:0",
                            "-show_entries", "stream=duration", "-of", "csv=p=0", str(media_path)])
    try:
        dur = float(dout.strip().splitlines()[0])
    except Exception:
        dur = 0.0
    sil = []
    for i, st in enumerate(starts):
        en = ends[i] if i < len(ends) else dur
        sil.append((st, en))
    segs, cursor = [], 0.0
    for st, en in sil:
        if st - cursor > 0.12:
            segs.append((round(cursor, 2), round(st, 2)))
        cursor = en
    if dur - cursor > 0.12:
        segs.append((round(cursor, 2), round(dur, 2)))
    return segs, dur


def check_sync(pkg, manifest, opts):
    """الصوت مزامن مع الصورة: كل جملة جوّه كارت واحد، وتبدأ قريب من بداية الكارت.

    محتاج `voice.lines` في الـmanifest: [{text, start, end}] بتوقيتات الجمل من خطة المشاهد.
    """
    details = []
    videos = [f for f in manifest.get("files", []) if f.get("kind") == "video"]
    if not videos:
        return Result("sync", "تزامن الصوت مع الصورة", True,
                      ["مفيش فيديو — الفحص مش منطبق"], fatal=False)

    media = (pkg / videos[0]["path"]).resolve()
    if not media.exists():
        return Result("sync", "تزامن الصوت مع الصورة", False, [f"الملف مش موجود: {media}"])

    cuts, med_diff = detect_cuts(media)
    code, dout, derr = run(["ffprobe", "-v", "error", "-select_streams", "a:0",
                            "-show_entries", "stream=duration", "-of", "csv=p=0", str(media)])
    try:
        dur = float(dout.strip().splitlines()[0])
    except Exception:
        dur = 0.0
    bounds = [0.0] + cuts + [round(dur, 2)]
    cards = list(zip(bounds[:-1], bounds[1:]))
    details.append(f"الكروت: {to_int_ar(len(cards))}" + (
        " (قطع عند: " + "، ".join(to_int_ar(c) for c in cuts) + " ث)" if cuts else " — مفيش قطع"))

    lines = (manifest.get("voice") or {}).get("lines") or []
    if not lines:
        details.append("مفيش voice.lines (توقيتات الجمل) — مينفعش أحكم على التزامن، "
                       "بس القطع اتقاست والمقارنة جاهزة لما التوقيتات تتسجل")
        return Result("sync", "تزامن الصوت مع الصورة", True, details, fatal=False)

    tol = opts.sync_cross_tolerance
    bad, leads = [], []
    for i, ln in enumerate(lines, 1):
        try:
            st = float(ln["start"]); en = float(ln["end"])
        except Exception:
            bad.append((i, None, None, 0.0))
            continue
        host = None
        for (cs, ce) in cards:
            if st >= cs - 0.15 and en <= ce + 0.15:
                host = (cs, ce)
                break
        if host is None:
            best, over = None, 0.0
            for (cs, ce) in cards:
                ov = min(en, ce) - max(st, cs)
                if best is None or ov > best[0]:
                    best = (ov, cs, ce)
            if best:
                over = max(0.0, en - best[2], best[1] - st)
            bad.append((i, st, en, round(over, 2)))
        else:
            leads.append(round(st - host[0], 2))

    if bad:
        for i, st, en, over in bad[:6]:
            if st is None:
                details.append(f"جملة {to_int_ar(i)}: توقيت ناقص")
            else:
                details.append(
                    f"جملة {to_int_ar(i)} ({to_int_ar(st)}–{to_int_ar(en)} ث) بتعدّي على قطع كارت "
                    f"بـ{to_int_ar(over)} ث"
                )
        worst = max((b[3] for b in bad), default=0)
        if worst <= tol:
            details.append(f"التعدّي في حدود السماحية ({to_int_ar(tol)} ث)")
            bad = []
    else:
        details.append("كل جملة جوّه كارت واحد ✓")

    if leads:
        details.append("تأخير بداية الجملة عن بداية الكارت: "
                       + "، ".join(to_int_ar(l) + " ث" for l in leads))
        if max(leads) > opts.sync_max_lead:
            details.append(f"أطول تأخير {to_int_ar(max(leads))} ث أكبر من الحد {to_int_ar(opts.sync_max_lead)} ث")

    ok = not bad and (not leads or max(leads) <= opts.sync_max_lead)
    return Result("sync", "تزامن الصوت مع الصورة", ok, details,
                  fix="أعد توقيت الكروت على جمل الكلام: كل جملة تبدأ بعد بداية الكارت مباشرة وتخلص قبله")


# ---------------------------------------------------------------- تغطية سجل الأخطاء

def parse_error_log(path):
    """بيرجع (إجمالي البنود، بنود ليها فحص حقيقي، تفاصيل)."""
    if not path or not Path(path).exists():
        return None
    text = Path(path).read_text(encoding="utf-8")
    blocks = re.split(r"^##\s+", text, flags=re.M)[1:]
    items = []
    for b in blocks:
        head = b.splitlines()[0].strip() if b.strip() else ""
        m = re.search(r"^([٠-٩0-9]+)\s*—\s*(.+)$", head)
        if not m:
            continue
        num = ar_to_int(m.group(1))
        title = m.group(2).strip()
        title = re.sub(r"^[٠-٩0-9]{4}[-/][٠-٩0-9]{1,2}[-/][٠-٩0-9]{1,2}\s*[—-]?\s*", "", title)
        status = ""
        check = ""
        code = "__missing__"
        for line in b.splitlines():
            ls = line.strip()
            if ls.startswith("- **الحالة:**"):
                status = ls.split(":**", 1)[-1].strip()
            if ls.startswith("- **الفحص:**"):
                check = ls.split(":**", 1)[-1].strip()
            if ls.startswith("- **كود الفحص:**"):
                val = ls.split(":**", 1)[-1].strip()
                code = None if val in ("—", "-", "") else val
        if code == "__missing__":
            # بنود قديمة من غير حقل الكود: نفس التقدير النصي القديم
            auto = bool(re.search(r"بوابة|gate\.py", check))
            partial = bool(re.search(r"جزئي", check))
            manual = bool(re.search(r"يدوي|محتاج|مش موجود|لسه", check))
            covered = auto and not partial and not manual
        else:
            covered = code is not None
        items.append({"num": num, "title": title, "status": status, "check": check,
                      "code": code if code != "__missing__" else None, "covered": covered})
    total = len(items)
    covered = sum(1 for i in items if i["covered"])
    return {"total": total, "covered": covered, "items": items}


# ---------------------------------------------------------------------------
# كابشن الريل: ١٥٠ حرف حد أدنى.
# قرار مكتوب من صاحب المشروع ٢٨ ديسمبر ٢٠٢٦ ٢١:٤٤:
#   «وضيف تشيك في البوابة: أي ريل كابشنه أقل من ١٥٠ حرف = FAIL».
# السبب: scripts/schedule-posts.mjs كان بيقدّم post.description على post.text،
# فأدخالات ٢٧ و٢٨ ديسمبر (description = سطر التاريخ بس) نزّلت ريلين بكابشن
# ٤٠ و٤٢ حرف بدل ١٠٠٢. الفحص بيقرا schedule/posts.json مش المانيفست.
CAPTION_MIN = 150
CAPTION_MIN_FROM = "2026-12-27"


END_CARD_HOLD_MIN = 1.9   # AGENTS.md: كارت النهاية يثبت ≥ ١٫٩ ث بعد آخر كلمة
END_CARD_HOLD_TOL = 0.05  # تسامح تقريب المدة (ffprobe بيرجّع كسور)


def media_seconds(path):
    """مدة أي ملف وسائط بالثواني من ffprobe."""
    return float(ffprobe_json(str(path))["format"]["duration"])


def end_card_hold(last_word_end, duration):
    """الثبات بعد آخر كلمة = مدة الريل − نهاية آخر سطر منطوق (ثانية)."""
    return round(float(duration) - float(last_word_end), 3)


def check_endhold(pkg, manifest, duration=None):
    """كارت النهاية لازم يثبت ≥ ١٫٩ ث بعد آخر كلمة.

    العيب اللي بيمنعه: ريل بيقفل على الكارت فورًا بعد آخر كلمة، فالمشاهد مش
    بيلحق يقرا الدعوة واللينك. المولّد `reel/anim.py` كان بيحط ٠٫٨ ث بس
    (ريل ٣١ ديسمبر: آخر كلمة ١٦٫٧٤ والريل ١٧٫٦ = ٠٫٨٦ ث).
    """
    voice = manifest.get("voice") or {}
    ends = []
    for ln in voice.get("lines") or []:
        if isinstance(ln, (list, tuple)) and len(ln) >= 2:
            try:
                ends.append(float(ln[1]))
            except (TypeError, ValueError):
                pass
    if not ends:
        return Result("endhold", "ثبات كارت النهاية (≥ ١٫٩ ث)", True,
                      ["مفيش voice.lines في المانيفست — الفحص مش منطبق"], fatal=False)

    last_end = max(ends)
    videos = [str(f.get("path")) for f in manifest.get("files") or []
              if isinstance(f, dict) and str(f.get("kind") or "").lower() == "video"]
    if not videos:
        return Result("endhold", "ثبات كارت النهاية (≥ ١٫٩ ث)", True,
                      ["مفيش ريل في الباقة — الفحص مش منطبق"], fatal=False)
    reel = next((v for v in videos if Path(v).name == "reel.mp4"), sorted(videos)[0])

    if duration is None:
        path = Path(pkg) / reel
        if not path.exists():
            return Result("endhold", "ثبات كارت النهاية (≥ ١٫٩ ث)", False,
                          [f"{reel}: مش موجود في الباقة — مش قادر أقيس الثبات"],
                          fix="اتأكد إن الريل النهائي جوّه الباقة قبل التسليم")
        try:
            duration = media_seconds(path)
        except Exception as e:
            return Result("endhold", "ثبات كارت النهاية (≥ ١٫٩ ث)", False,
                          [f"{reel}: ffprobe مش قادر يقيس المدة ({e})"],
                          fix="اتأكد إن ffmpeg متاح وإن الملف سليم")

    hold = end_card_hold(last_end, duration)
    ok = hold + END_CARD_HOLD_TOL >= END_CARD_HOLD_MIN
    details = [f"{reel}: المدة {float(duration):.2f} ث · آخر كلمة عند {last_end:.2f} ث "
               f"· الثبات بعدها {hold:.2f} ث"]
    details.append(f"الثبات ≥ {END_CARD_HOLD_MIN} ث ✓" if ok
                   else f"الثبات أقل من {END_CARD_HOLD_MIN} ث — الكارت بيقفل قبل ما المشاهد يقراه")
    return Result("endhold", "ثبات كارت النهاية (≥ ١٫٩ ث)", ok, details,
                  fix="طوّل نهاية الريل: TOTAL في reel/anim.py = آخر كلمة + ١٫٩ ث على الأقل، وأعد الرندر")


# الرابط من المصدر الوحيد — مش نسخة تانية منه هنا (المراجع، ١ يناير ٢٠٢٧)
import sys as _sys
_sys.path.insert(0, str(Path(__file__).resolve().parent / "caption"))
from link_block import BLOG as BLOG_URL  # noqa: E402


def check_blog_link(pkg, manifest):
    """سطر المدونة في بلوك اللينكات — وسط اللستة مش في الآخر.

    قاعدة حمادة ١ يناير ٢٠٢٧ ٤:١٨ م: «المدونه ليها دور في وسط لينكات التواصل».
    كابشن قناة واتساب مستثنى: قاعدته من ١٨ ديسمبر إنه لينك واحد بس (لينك الموقع).
    """
    pkg = Path(pkg)
    details, ok, checked = [], True, 0
    for cap in sorted(pkg.glob("cap_*.txt")):
        if cap.name == "cap_wa_channel.txt":
            continue
        try:
            text = cap.read_text(encoding="utf-8")
        except Exception as e:
            ok = False
            details.append(f"{cap.name}: مش مقروء — {e}")
            continue
        if "http" not in text:
            continue
        checked += 1
        lines = [ln for ln in text.splitlines() if "http" in ln]
        blog_lines = [i for i, ln in enumerate(lines) if BLOG_URL in ln]
        if not blog_lines:
            ok = False
            details.append(f"{cap.name}: مفيش سطر المدونة ({BLOG_URL}) في بلوك اللينكات")
            continue
        idx = blog_lines[0]
        # «وسط اللستة» معناها حاجة قبله وحاجة بعده. لو الكابشن أصلاً فيه لينكين
        # بس (الموقع والمدونة) مفيش وسط — بنقبل التاني.
        if len(lines) >= 3 and idx == len(lines) - 1:
            ok = False
            details.append(f"{cap.name}: سطر المدونة آخر سطر في اللستة — لازم يبقى في وسطها")
    if ok:
        details.append(f"سطر المدونة موجود في وسط اللستة في {checked} كابشن" if checked
                       else "مفيش كابشنات فيها لينكات — الفحص مش منطبق")
    return Result("bloglink", "سطر المدونة في وسط بلوك اللينكات", ok, details,
                  fix="ضيف «📖 المدونة: " + BLOG_URL + "» بعد المجموعة وقبل المجتمعات في بلوك اللينكات")


def check_slot_captions(pkg, manifest):
    """كابشن الجروب (٨م) وكابشن قناة واتساب لازم يكونوا في الباقة.

    حمادة بينشر الجروب بنفسه، فالنص لازم يوصله مع الباقة زي أي كابشن تاني.
    باقة ١ يناير ٢٠٢٧ وصلت من غير كابشن جروب، ومحدش خد باله غير قبل ميعاده
    بساعتين — والفحص ده بيمنع تكرارها.

    وكمان: كل منصة معلنة في platforms لازم يكون ليها سلوت في delivery_items
    بكابشن موجود ومش فاضي. الجروب وواتساب شرط ثابت بالاسم لأنهم سلوتات بإيد
    حمادة وسهل ينسوا؛ وباقي المنصات بتتفحص من إعلان الباقة نفسها — فلو باقة
    نهار معلنة إنستجرام ومفيهاش كابشن، بتفشل.
    """
    pkg = Path(pkg)
    details, ok = [], True
    wanted = [
        ("الجروب (٨م)", ("cap_2000_group.txt", "cap_group.txt"), "cap_2000_group.txt"),
        ("قناة واتساب", ("cap_wa_channel.txt",), "cap_wa_channel.txt"),
    ]
    for label, names, canonical in wanted:
        found = [pkg / n for n in names if (pkg / n).exists()]
        if not found:
            extra = sorted(x.name for x in pkg.glob("cap_*group*.txt")) if "group" in canonical else []
            if extra:
                found = [pkg / extra[0]]
        if not found:
            ok = False
            details.append(f"مفيش كابشن {label} في الباقة — المتوقع {canonical}")
            continue
        try:
            text = found[0].read_text(encoding="utf-8").strip()
        except Exception as e:
            ok = False
            details.append(f"{found[0].name}: مش مقروء — {e}")
            continue
        if not text:
            ok = False
            details.append(f"{found[0].name}: فاضي — كابشن {label} مفيش فيه نص")
    # كل منصة معلنة في الباقة لازم يكون ليها سلوت بكابشن حقيقي
    platforms = [str(x) for x in (manifest.get("platforms") or [])]
    items = manifest.get("delivery_items")
    if platforms and items is None:
        ok = False
        details.append("الباقة معلنة منصات (" + "، ".join(platforms) + ") ومفيش delivery_items — "
                       "مفيش سلوت معلن لكل منصة، فمفيش كابشن نتحقق منه")
    elif platforms:
        covered = {}
        for it in items or []:
            key = str(it.get("platform") or it.get("slot") or "").strip()
            cf = it.get("caption_file")
            if key and cf:
                covered[key] = str(cf)
        for pf in platforms:
            cf = covered.get(pf)
            if not cf:
                ok = False
                details.append(f"المنصة {pf} معلنة في الباقة ومفيش ليها سلوت بكابشن في delivery_items")
                continue
            f = pkg / cf
            if not f.exists():
                ok = False
                details.append(f"{pf}: الكابشن المعلن {cf} مش موجود في الباقة")
                continue
            try:
                txt = f.read_text(encoding="utf-8").strip()
            except Exception as e:
                ok = False
                details.append(f"{pf}: {cf} مش مقروء — {e}")
                continue
            if not txt:
                ok = False
                details.append(f"{pf}: {cf} فاضي")
        if ok:
            details.append("كل منصة معلنة ليها كابشن موجود وفيه نص: " + "، ".join(platforms))

    if ok:
        details.append("كابشن الجروب وكابشن قناة واتساب موجودين وفيهم نص")
    return Result("slotcaptions", "كابشن لكل سلوت معلن (الجروب وواتساب + كل منصة)", ok, details,
                  fix="اكتب كابشن لكل سلوت معلن قبل التسليم: cap_2000_group.txt و cap_wa_channel.txt، "
                      "وكل منصة في platforms لازم ليها سلوت في delivery_items بكابشن موجود")


def check_reel_caption(pkg, manifest, opts):
    """كابشن كل ريل في schedule/posts.json ≥ ١٥٠ حرف."""
    root = Path(pkg).resolve().parent.parent
    path = root / "schedule" / "posts.json"
    if not path.exists():
        return Result("reelcaption", "طول كابشن الريل (≥ ١٥٠ حرف)", True,
                      ["مفيش schedule/posts.json جانب الباقة — الفحص مش منطبق"],
                      fatal=False)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return Result("reelcaption", "طول كابشن الريل (≥ ١٥٠ حرف)", False,
                      [f"posts.json مش مقروء: {e}"], fix="صلّح JSON في posts.json")

    details, ok, checked = [], True, 0
    for p in data.get("posts", []):
        if str(p.get("kind", "")).lower() != "reel":
            continue
        when = str(p.get("when", ""))
        if when[:10] < CAPTION_MIN_FROM:
            continue
        cap = str(p.get("text") or p.get("description") or "").strip()
        checked += 1
        if len(cap) < CAPTION_MIN:
            ok = False
            details.append(f"{p.get('id')} ({when}): الكابشن {len(cap)} حرف — أقل من {CAPTION_MIN}")
    if checked == 0:
        details.append("مفيش ريل في posts.json بعد الحد — الفحص مش منطبق")
    elif ok:
        details.append(f"{checked} ريل — كلهم ≥ {CAPTION_MIN} حرف ✓")
    return Result("reelcaption", "طول كابشن الريل (≥ ١٥٠ حرف)", ok, details,
                  fix="النص الكامل في post.text وdescription احتياطي بس — شيل أي description قصير")


# ---------------------------------------------------------------- حدود الكابشن حسب المنصة

# حدود المنصات الفعلية (أحرف). البوابة هي المرجع، وأي أداة كابشن تانية تتبعها:
#   فيسبوك ٦٣٢٠٦ · إنستجرام ٢٢٠٠ · تيك توك ٢٢٠٠ · وصف يوتيوب ٥٠٠٠ · واتساب ٦٥٥٣٦.
# الحد الأضيق اللي بيحكم علينا فعلًا هو ٢٢٠٠ (إنستجرام/تيك توك).
PLATFORM_CAPTION_MAX = {
    "facebook": 63206,
    "instagram": 2200,
    "tiktok": 2200,
    "youtube": 5000,
    "whatsapp": 65536,
}

KIND_PLATFORM = {
    "reel": "facebook", "photo": "facebook", "story": "facebook", "link": "facebook",
    "feed": "facebook", "post": "facebook",
    "ig_reel": "instagram", "ig_post": "instagram", "ig_card": "instagram",
    "tiktok": "tiktok", "shorts": "youtube",
}

CAPTION_MAX_FROM = "2026-12-31"


def caption_limit_for(kind):
    """حد أحرف الكابشن لبند في الطابور حسب نوعه، أو None لو النوع مش معروف."""
    plat = KIND_PLATFORM.get(str(kind or "").lower())
    return PLATFORM_CAPTION_MAX.get(plat) if plat else None


def check_caption_limits(pkg, manifest, opts):
    """كل كابشن مجدول لازم يقع جوّه حد منصته.

    كان فيه أداة قديمة بحد ٦٠٠ حرف، والبوابة مفيش فيها حد أعلى خالص — يعني كابشن
    ٩١١ حرف بيعدّي البوابة ويقع في الأداة. المرجع بقى هنا: حد المنصة الحقيقي.
    """
    root = Path(pkg).resolve().parent.parent
    path = root / "schedule" / "posts.json"
    if not path.exists():
        return Result("caplimit", "حد طول الكابشن حسب المنصة", True,
                      ["مفيش schedule/posts.json جانب الباقة — الفحص مش منطبق"], fatal=False)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return Result("caplimit", "حد طول الكابشن حسب المنصة", False,
                      [f"posts.json مش مقروء: {e}"], fix="صلّح JSON في posts.json")

    details, ok, checked = [], True, 0
    for p in data.get("posts", []):
        when = str(p.get("when", ""))
        if when[:10] < CAPTION_MAX_FROM:
            continue
        kind = str(p.get("kind") or "").lower()
        limit = caption_limit_for(kind)
        cap = str(p.get("text") or p.get("description") or "").strip()
        checked += 1
        # النوع المجهول بيفشل — الفحص مش بيعدّي على العمياني. نوع جديد أو مكتوب
        # غلط كان بياخد `continue` ويعني «مفيش حد» بدل «مش عارف الحد».
        if limit is None:
            ok = False
            details.append(f"{p.get('id')} ({when}): النوع «{kind or 'فاضي'}» مش في جدول "
                           f"المنصات — مفيش حد أقدر أطبقه، والفحص مش هيعدّيه")
            continue
        if len(cap) > limit:
            ok = False
            details.append(f"{p.get('id')} ({when}): {len(cap)} حرف — فوق حد "
                           f"{KIND_PLATFORM[str(p.get('kind')).lower()]} ({limit})")
    if checked == 0:
        details.append(f"مفيش كابشن مجدول بعد {CAPTION_MAX_FROM} — الفحص مش منطبق")
    elif ok:
        details.append(f"{to_int_ar(checked)} كابشن — كلهم جوّه حد منصتهم ✓")
    return Result("caplimit", "حد طول الكابشن حسب المنصة", ok, details,
                  fix="قصّر الكابشن لحد منصته، أو غيّر النوع لو الحد مش هو الصح")


def check_errorlog(log_path, min_coverage):
    data = parse_error_log(log_path)
    if data is None:
        return Result("errorlog", "تغطية سجل الأخطاء", True,
                      [f"مفيش سجل على المسار {log_path} — التغطية مش محسوبة"], fatal=False), None
    pct = (100.0 * data["covered"] / data["total"]) if data["total"] else 0.0
    uncovered = [i for i in data["items"] if not i["covered"]]
    details = [
        f"إجمالي البنود: {to_int_ar(data['total'])}",
        f"ليها فحص بيمنع التكرار: {to_int_ar(data['covered'])} ({to_int_ar(round(pct))}%)",
        f"من غير فحص: {to_int_ar(len(uncovered))}",
    ]
    if uncovered:
        sample = "، ".join(f"{to_int_ar(i['num'])} {i['title'][:40]}" for i in uncovered[:6])
        details.append("أول اللي من غير فحص: " + sample)
    ok = True
    if min_coverage and pct < min_coverage:
        ok = False
        details.append(f"التغطية أقل من الحد المطلوب {to_int_ar(min_coverage)}%")
    return Result("errorlog", "تغطية سجل الأخطاء", ok, details, fatal=False), data


# ---------------------------------------------------------------- حسابات العدّاد

def parse_dt(s):
    if not s:
        return None
    try:
        dt = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=CAIRO)
    return dt.astimezone(CAIRO)


def cairo_sunset(y, mo, d, lat=30.0626, lon=31.2497):
    """مغرب القاهرة — نفس معادلة countdown-core.js (sunset) بالحرف."""
    from datetime import datetime, timedelta, timezone
    def o(deg): return deg * math.pi / 180.0
    def i(rad): return 180.0 * rad / math.pi
    s_ = lon / 15.0
    epoch_days = (datetime(y, mo, d, tzinfo=timezone.utc) - datetime(y, 1, 1, tzinfo=timezone.utc)).days
    u = epoch_days + (18 - s_) / 24.0
    h = 0.9856 * u - 3.289
    c = h + 1.916 * math.sin(o(h)) + 0.02 * math.sin(o(2 * h)) + 282.634
    c = (c % 360 + 360) % 360
    l_ = i(math.atan(0.91764 * math.tan(o(c))))
    l_ = ((l_ % 360 + 360) % 360 + (90 * math.floor(c / 90) - 90 * math.floor(l_ / 90))) / 15.0
    M = 0.39782 * math.sin(o(c))
    m = math.cos(math.asin(M))
    A = (math.cos(o(90.833)) - M * math.sin(o(lat))) / (m * math.cos(o(lat)))
    if A > 1 or A < -1:
        return None
    dd = ((i(math.acos(A)) / 15.0 + l_ - 0.06571 * u - 6.622 - s_) % 24 + 24) % 24
    return datetime(y, mo, d, tzinfo=timezone.utc) + timedelta(hours=dd)


def expected_counter_days(publish_at):
    """نفس قاعدة countdown-core.js: يوم القاهرة، +١ لو عدّى مغربها، ثم الطرح من ٧ فبراير ٢٠٢٧.
    (قرار Main ٢٩ ديسمبر ٦:٥٧ م — ممنوع قراءة id="days" من HTML لأنها قيمة وقت البناء.)"""
    from datetime import date
    cairo = publish_at.astimezone(CAIRO)
    maghrib = cairo_sunset(cairo.year, cairo.month, cairo.day)
    day_index = (date(cairo.year, cairo.month, cairo.day) - date(1970, 1, 1)).days
    if maghrib is not None and cairo >= maghrib:
        day_index += 1
    target_index = (date(2027, 2, 7) - date(1970, 1, 1)).days
    return max(0, target_index - day_index)


def minutes_to_flip(publish_at):
    """كام دقيقة بين لحظة النشر وأقرب لحظة قلب للعدّاد (كل ٢٤ ساعة من نقطة الصفر)."""
    delta = (COUNTER_TARGET - publish_at).total_seconds()
    rem = delta % 86400
    return min(rem, 86400 - rem) / 60.0




# ---------------------------------------------------------------- سرعة الصوت (pace)

FRAME_MS = 20          # فريم القياس
GAP_MERGE = 0.12       # أي فجوة أقصر من كده بتتجمع جوه الكلام
FLOOR_DB = 15          # عتبة النطق = أرضية الخلفية + ١٥ dB
DIGITAL_FLOOR_DB = -100.0   # تحت كده الملف صامت رقميًا، مش تسجيل فيه خلفية
FIXED_SPEECH_DB = -50.0     # عتبة ثابتة للملفات الرقمية


def _pcm_16k(media_path):
    """بيفك الصوت لـPCM أحادي ١٦ كيلو — القياس على العينات مش على نص ffmpeg."""
    import numpy as np
    tmp = tempfile.mkdtemp(prefix="gate_pcm_")
    raw = Path(tmp) / "a.raw"
    try:
        code, _out, err = run([
            "ffmpeg", "-v", "error", "-y", "-i", str(media_path),
            "-ac", "1", "-ar", "16000", "-f", "s16le", str(raw),
        ])
        if code != 0 or not raw.exists():
            raise RuntimeError(f"ffmpeg فشل في فك الصوت: {err.strip()[:200]}")
        data = np.fromfile(raw, dtype=np.int16).astype(np.float32) / 32768.0
        return data, 16000
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


PACE_ALGO_VERSION = 1


def pace_algo_line():
    """وصف الخوارزمية اللي اتقاس بيها الرقم — بيتطبع في كل تشغيل.

    السبب: نفس الملف طلع ٢٫٥٢ و٢٫٣٩ في تشغيلين. قبل أي نقاش عن عتبة أو تسامح، لازم
    اللي بيقرا النتيجة يشوف بالظبط إيه اللي اتحسب. أي تغيير في ثوابت القياس لازم
    يتغيّر معاه PACE_ALGO_VERSION، و`gate-tests.py` بيمسك التغيير الصامت.
    """
    return (f"pace-v{PACE_ALGO_VERSION} · PCM ١٦ كيلو أحادي · فريم {num_to_ar(FRAME_MS)} مللي · "
            f"عتبة النطق = أرضية (شريحة ١٠٪) + {num_to_ar(FLOOR_DB)} dB · تجميع فجوات "
            f"{num_to_ar(int(GAP_MERGE * 1000))} مللي")


def _speech_threshold(db):
    """عتبة النطق: أرضية الخلفية + ١٥ dB — عتبة واحدة، مفيش فرع تاني.

    كان فيه فرع «أو منتصف المجموعتين» وطلع على نفس الملف ١.٨٨ و٢.٠٠ (فرق ١٠٪)
    — الاختيار بين اتنين كان هو الحكم. اتشال (بند ٥٣).

    استثناء الصمت الرقمي (قرار Main ٣٠ ديسمبر ٢٠٢٦ ٣:٤٧ م): ملف الصوت اللي
    أرضيته تحت −١٠٠ dB صامت رقميًا، فـ«الأرضية + ١٥» بتطلع −١٦٥ dB — يعني
    العتبة تحت أي صوت، وذيول الصدى بتتعدّ كلام فزمن النطق بيتضخم والسرعة
    بتطلع أقل من حقيقتها. على الملفات دي بنستخدم عتبة ثابتة −٥٠ dB.
    """
    import numpy as np
    floor = float(np.percentile(db, 10))
    if floor < DIGITAL_FLOOR_DB:
        return floor, FIXED_SPEECH_DB, FIXED_SPEECH_DB
    return floor, floor + FLOOR_DB, floor + FLOOR_DB


def measure_pace(media_path, noise="-35dB", min_sil=0.35, exclude=None, card=None, declared_pause=0.0):
    """زمن النطق الفعلي: فريمات ٢٠ مللي وعتبة نسبية وتجميع الفجوات.

    العتبة الثابتة (−٣٥ dB / ٠.٣٥ ث) كانت بتفوّت فواصل قصيرة (نقط مطر مثلًا)،
    فالسكوت كان بيتحسب واحد وزمن الكلام بيطلع مساوي للمدة تقريبًا.

    exclude=(start, end) بالثواني: مدى متلو (آية/حديث) بيتشال من البسط والمقام
    مع بعض، عشان التلاوة البطيئة ما تسحبش سرعة الكلام العادي. المدى ده مش سكوت،
    فبيتعامل كلام في حساب الوقفات — ما يتخلقش وقفة على حدوده (بند ٦٤).

    card=(start, end) بالثواني: كارت آية ساكت (آية على الشاشة والصوت مينطقهاش).
    بيتشال من المدة بس — فنسبة الكلام وwps_total بيتقاسوا على وقت التشغيل الفعلي —
    ومش بيتحسب وقفة، لأنه مقطع مقصود مش سكوت زيادة (بند ٦٥).
    """
    import numpy as np
    path = str(media_path)

    code, out, err = run([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=duration", "-of", "csv=p=0", path,
    ])
    try:
        dur = float(out.strip().splitlines()[0])
    except Exception:
        raise RuntimeError(f"مفيش مسار صوت في {path}")

    data, rate = _pcm_16k(path)
    step = int(rate * FRAME_MS / 1000)
    if len(data) < step:
        raise RuntimeError(f"الصوت أقصر من فريم قياس واحد: {path}")
    n = len(data) // step
    frames = data[:n * step].reshape(n, step)
    rms = np.sqrt((frames ** 2).mean(axis=1))
    db = 20.0 * np.log10(rms + 1e-9)

    floor, thr, by_floor = _speech_threshold(db)
    voiced = db > thr

    # تجميع الفجوات القصيرة جوه الكلام (أقل من ١٢٠ مللي)
    merge_frames = max(1, int(GAP_MERGE * 1000 / FRAME_MS))
    i = 0
    while i < n:
        if voiced[i]:
            i += 1
            continue
        j = i
        while j < n and not voiced[j]:
            j += 1
        if i > 0 and j < n and (j - i) < merge_frames:
            voiced[i:j] = True
        i = j

    frame_s = FRAME_MS / 1000.0
    speech_total = float(voiced.sum()) * frame_s
    total = float(n) * frame_s

    # المدى المتلو: بيتشال من زمن الكلام ومن المدة مع بعض
    span_mask = np.zeros(n, dtype=bool)
    span_time = 0.0
    if exclude:
        try:
            ex_start, ex_end = float(exclude[0]), float(exclude[1])
        except (TypeError, ValueError, IndexError):
            ex_start = ex_end = None
        if ex_start is not None and ex_end is not None and ex_end > ex_start:
            i0 = max(0, int(round(ex_start / frame_s)))
            i1 = min(n, int(round(ex_end / frame_s)))
            if i1 > i0:
                span_mask[i0:i1] = True
                span_time = float(i1 - i0) * frame_s
    # كارت الآية الساكت: مقطع مقصود من غير كلام
    card_mask = np.zeros(n, dtype=bool)
    card_time = 0.0
    if card:
        try:
            c_start, c_end = float(card[0]), float(card[1])
        except (TypeError, ValueError, IndexError):
            c_start = c_end = None
        if c_start is not None and c_end is not None and c_end > c_start:
            i0 = max(0, int(round(c_start / frame_s)))
            i1 = min(n, int(round(c_end / frame_s)))
            if i1 > i0:
                card_mask[i0:i1] = True
                card_time = float(i1 - i0) * frame_s
    span_speech = float((voiced & span_mask).sum()) * frame_s
    speech = max(0.0, speech_total - span_speech)
    duration = max(0.0, total - span_time - card_time)

    # الوقفات بتتحسب على خط زمني المدى المتلو فيه متعامل كلام، مش سكوت
    gaps_mask = voiced | span_mask | card_mask
    internal = []
    i = 0
    while i < n:
        if gaps_mask[i]:
            i += 1
            continue
        j = i
        while j < n and not gaps_mask[j]:
            j += 1
        if i > 0 and j < n:
            internal.append((j - i) * frame_s)
        i = j

    # الوقفات المعلنة في المانيفست (بداية/بين السطور/ختام) جزء من التصميم، مش سكوت ميت.
    # قرار Main ٣٠ ديسمبر ٢٠٢٦ ٤:١١ م: نسبة الكلام تتحسب على المدى المنطوق بس.
    declared = max(0.0, float(declared_pause or 0.0))
    ratio_base = max(0.0, duration - declared)
    ratio = speech / ratio_base if ratio_base else 0.0
    warning = None
    if ratio >= 0.97:
        warning = ("الخلفية عالية أو مفيش فواصل — نسبة الكلام "
                   f"{round(ratio * 100)}٪ من المدة، فمتوسط الوقفة مش مقاس. "
                   "السرعة محسوبة على زمن النطق المقاس، والوقفات مش بتتحكم في الحكم.")
    elif not internal:
        warning = "مفيش فجوة كلام واحدة ≥ ١٢٠ مللي — متوسط الوقفة مش مقاس"

    return {
        "bed_mean_db": round(float(db.mean()), 1),
        "floor_db": round(floor, 1),
        "threshold_db": round(thr, 1),
        "duration": round(duration, 2),
        "duration_total": round(max(0.0, total - card_time), 2),
        "speech": round(max(0.01, speech), 2),
        "speech_total": round(speech_total, 2),
        "quote_span": round(span_time, 2),
        "verse_card": round(card_time, 2),
        "card_db": (round(float(db[card_mask].mean()), 1) if card_mask.any() else None),
        "silence_total": round(max(0.0, duration - speech), 2),
        "speech_ratio": round(ratio, 3),
        "declared_pause_s": round(declared, 2),
        "ratio_base_s": round(ratio_base, 2),
        "pauses": len(internal),
        "avg_pause": round(sum(internal) / len(internal), 2) if internal else 0.0,
        "longest_pause": round(max(internal), 2) if internal else 0.0,
        "warning": warning,
    }


def load_pace_reference(pkg, opts):
    # الباقة مش من حقها تفرض مرجع السرعة: اتشال pkg/pace_reference.json من الترتيب.
    for cand in (getattr(opts, "pace_reference", None),
                 Path(__file__).resolve().parent.parent / "pace_reference.json"):
        if not cand:
            continue
        path = Path(cand)
        if not path.is_absolute():
            path = pkg / path
        if path.exists():
            try:
                return json.loads(path.read_text(encoding="utf-8")), str(path)
            except Exception:
                return None, str(path)
    return None, ""


def count_words(text):
    """عدّ الكلمات: الكلمة = أي تسلسل غير مسافة (re.split(r"\s+")).

    التشكيل جزء من الكلمة · «مش» و«في» والواو المنفصلة والأرقام كلمات ·
    الترقيم الملتصق جزء من الكلمة · «ﷺ» كلمة واحدة رغم إنها بتتنطق أربع.
    """
    return len([w for w in re.split(r"\s+", text) if w.strip()])


def check_pace(pkg, manifest, opts):
    """السرعة: كلمات/ثانية ومتوسط الوقفة مقابل مرجع الريلز المعتمدة."""
    details = [pace_algo_line()]
    ok = True

    has_media = any(str(f.get("kind", "")).lower() in ("video", "audio")
                    for f in manifest.get("files", []))
    if not has_media:
        return Result("pace", "سرعة الصوت مقابل المرجع", True,
                      ["مفيش فيديو ولا صوت في الباقة — فحص السرعة مش منطبق"], fatal=False)

    voice = manifest.get("voice") or {}
    script = (voice.get("script") or "").strip()
    if not script:
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      ["مفيش voice.script في الـmanifest — مفيش عدّ كلمات من غير النص المنطوق"],
                      fix="سجّل النص المنطوق كامل في voice.script")

    # السرعة بتتقاس على الصوت النضيف (voice.wav) بس — مش على الريل.
    # الميكس بيخلط المطر بالكلام فكشف الكلام بيتلخبط والرقم بيتحرك ١٠٪ (بند ٥٣).
    wav = voice.get("wav")
    if not wav:
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      ["مفيش voice.wav في الـmanifest — السرعة بتتقاس على الصوت النضيف "
                       "(السكريبت كامل: بودي + ختام) مش على الريل"],
                      fix="المولّد يطلّع wav نضيف واحد بالسكريبت كامل ويسجّله في voice.wav")
    media = (pkg / wav).resolve()
    if not media.exists():
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      [f"voice.wav مذكور في الـmanifest ومش موجود: {wav}"],
                      fix="حط ملف الصوت النضيف في الباقة أو صحّح voice.wav")

    ref_early, _ = load_pace_reference(pkg, opts)
    noise = (ref_early or {}).get("noise") or opts.pace_noise
    min_sil = (ref_early or {}).get("min_silence") or opts.pace_min_sil

    # المدى المتلو (آية/حديث): بيتشال من السرعة ومن عدّ الكلمات مع بعض.
    # لو خدنا وقته بس وسيبنا كلماته، الرقم بيطلع أعلى من الحقيقة (بند ٦٤).
    exclude = None
    quote_words = 0
    quote = voice.get("quote_span")
    if quote is not None:
        if not isinstance(quote, dict) or quote.get("start") is None or quote.get("end") is None:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.quote_span لازم يكون {start, end} بالثواني"],
                          fix="سجّل المدى المتلو في voice.quote_span: {start, end, text}")
        try:
            q_start, q_end = float(quote["start"]), float(quote["end"])
        except (TypeError, ValueError):
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.quote_span فيه قيمة مش رقم: start/end لازم ثواني"],
                          fix="اكتب start وend أرقام بالثواني")
        if not (0 <= q_start < q_end):
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          [f"voice.quote_span غير منطقي: {q_start} إلى {q_end}"],
                          fix="start لازم يكون أصغر من end وبداية من صفر")
        q_text = (quote.get("text") or "").strip()
        if not q_text:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.quote_span من غير text — كلمات المدى المتلو مش هتتشال من العد، "
                           "فالسرعة تطلع أعلى من الحقيقة"],
                          fix="حط نص المدى المتلو في voice.quote_span.text")
        if q_text not in script:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.quote_span.text مش موجود في voice.script — النص مش مطابق"],
                          fix="طابق نص quote_span مع اللي في voice.script بالحرف")
        # لازم يكون مقتبس معلن كمان — عشان أي مقطع بطيء ما يتعلنش «تلاوة» ويتشال
        def _norm(s):
            return " ".join(str(s).split())
        quoted = [_norm(x) for x in (manifest.get("quoted_text") or []) if str(x).strip()]
        if _norm(q_text) not in quoted:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.quote_span.text مش موجود في quoted_text — المدى المتلو لازم يكون مقتبس معلن"],
                          fix="حط نفس النص في quoted_text في المانيفست")
        # لو فيه محاذاة كلمات، حدود المدى لازم تقع على حدود كلمات.
        # المانيفست الحقيقي بيطلع المسار في alignment_file، وبنقبل الشكلين.
        align = voice.get("voice_alignment")
        align_file = voice.get("alignment_file") or manifest.get("alignment_file")
        if align is None and align_file:
            apath = (pkg / str(align_file)).resolve()
            if not apath.exists():
                return Result("pace", "سرعة الصوت مقابل المرجع", False,
                              [f"alignment_file مذكور في المانيفست ومش موجود: {align_file}"],
                              fix="حط ملف المحاذاة في الباقة أو صحّح alignment_file")
            try:
                align = json.loads(apath.read_text(encoding="utf-8"))
            except Exception:
                return Result("pace", "سرعة الصوت مقابل المرجع", False,
                              [f"alignment_file مش JSON صالح: {align_file}"],
                              fix="صحّح ملف المحاذاة")
            if isinstance(align, dict):
                align = align.get("words") or align.get("alignment") or align.get("items") or []
        if align:
            try:
                inside = [str(w.get("text", "")) for w in align
                          if float(w.get("start", -1)) >= q_start - 0.05
                          and float(w.get("end", 1e9)) <= q_end + 0.05]
            except (TypeError, ValueError, AttributeError):
                return Result("pace", "سرعة الصوت مقابل المرجع", False,
                              ["ملف المحاذاة فيه عنصر مش صحيح — كل عنصر لازم يكون {text, start, end}"],
                              fix="صحّح عناصر المحاذاة")
            if _norm(" ".join(inside)) != _norm(q_text):
                return Result("pace", "سرعة الصوت مقابل المرجع", False,
                              ["voice.quote_span مش مطابق لكلمات المحاذاة جوه المدى"],
                              fix="ظبط start/end على حدود الكلمات اللي في ملف المحاذاة")
        exclude = (q_start, q_end)
        quote_words = count_words(q_text)

    # كارت الآية الساكت: آية كاملة ورقمها على الشاشة والصوت مينطقهمش
    # (قرار صاحب المشروع ٢٤ ديسمبر). المقطع مقصود، فمش سكوت زيادة (بند ٦٥).
    card = None
    card_span = voice.get("verse_card_span")
    if card_span is not None:
        if not isinstance(card_span, dict) or card_span.get("start") is None or card_span.get("end") is None:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.verse_card_span لازم يكون {start, end} بالثواني"],
                          fix="سجّل مقطع كارت الآية الساكت في voice.verse_card_span")
        try:
            c_start, c_end = float(card_span["start"]), float(card_span["end"])
        except (TypeError, ValueError):
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["voice.verse_card_span فيه قيمة مش رقم: start/end لازم ثواني"],
                          fix="اكتب start وend أرقام بالثواني")
        if not (0 <= c_start < c_end):
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          [f"voice.verse_card_span غير منطقي: {c_start} إلى {c_end}"],
                          fix="start لازم يكون أصغر من end وبداية من صفر")
        card = (c_start, c_end)

    # نص على الشاشة بس (مفيش quote_span) ممنوع يكون في السكريبت: كلماته بتتحسب
    # في البسط من غير زمن، فالرقم يطلع أعلى من الحقيقة (بند ٦٦).
    if quote is None:
        script_norm = " ".join(script.split())
        for q in (manifest.get("quoted_text") or []):
            qs = " ".join(str(q).split())
            if qs and qs in script_norm:
                return Result("pace", "سرعة الصوت مقابل المرجع", False,
                              ["نص مقتبس موجود في voice.script ومفيش quote_span — "
                               f"«{qs[:40]}…» نص على الشاشة مش منطوق، وكلماته بتكبّر رقم السرعة"],
                              fix="شيل النص من voice.script لو مش منطوق، أو سجّل quote_span لو منطوق")

    # الوقفات المعلنة في المانيفست بتتخصم من مقام نسبة الكلام
    declared_total = 0.0
    try:
        dp = ((manifest.get("voice") or {}).get("declared_pauses") or {})
        if isinstance(dp, dict):
            declared_total = (float(dp.get("lead_s") or 0) + float(dp.get("tail_s") or 0)
                              + float(dp.get("between_s") or 0) * int(dp.get("between_count") or 0))
    except (TypeError, ValueError):
        declared_total = 0.0
    m = measure_pace(media, noise=noise, min_sil=min_sil, exclude=exclude, card=card, declared_pause=declared_total)
    # duration_total في القياس بيطلع **ناقص الكارت**، والمقارنة لازم تكون مع مدة الـwav
    # الكاملة. قبل كده كان quote_span بيتقارن بالمدة الناقصة، فباقة فيها كارت ساكت
    # وتلاوة مع بعض كانت بتترفض وهي سليمة (مراجعة #228).
    wav_total = m.get("duration_total")
    if card and wav_total:
        wav_total = float(wav_total) + float(m.get("verse_card") or 0.0)
        if c_end > wav_total + 0.05:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          [f"voice.verse_card_span بيخلص عند {c_end} ث والـwav طوله {wav_total} ث"],
                          fix="صحّح نهاية verse_card_span حسب الصوت النضيف")
    if wav_total and exclude and q_end > wav_total + 0.05:
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      [f"voice.quote_span بيخلص عند {q_end} ث والـwav طوله {wav_total} ث"],
                      fix="صحّح نهاية quote_span حسب الصوت النضيف")

    # الكارت لازم يكون ساكت فعلًا، مش إعلان في المانيفست: قبل كده أي سكوت حقيقي
    # (٩ ث) كان يعدّي لو اتعمل عليه إعلان كارت، ونسبة الكلام تتلغي (مراجعة #228).
    if card and m.get("card_db") is not None and m.get("threshold_db") is not None:
        if m["card_db"] > m["threshold_db"]:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          [f"مقطع كارت الآية مش ساكت: متوسط {m['card_db']} dB وعتبة الكلام {m['threshold_db']} dB — "
                           "الإعلان في المانيفست مش كفاية، لازم الصوت جوّه المقطع يبقى سكوت فعلًا"],
                          fix="سجّل verse_card_span على مقطع ساكت فعلًا، أو شيل الكلام/الموسيقى منه")
    if card and m.get("verse_card") and wav_total:
        share = float(m["verse_card"]) / float(wav_total)
        if share > VERSE_CARD_MAX_SHARE:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          [f"كارت الآية {to_int_ar(round(share * 100))}٪ من مدة الـwav — السقف "
                           f"{to_int_ar(round(VERSE_CARD_MAX_SHARE * 100))}٪، وأكتر من كده سكوت كبير بيعدّي على إنه كارت"],
                          fix="قصّر مقطع الكارت أو اعمله على جزء من السكوت بس")

    # القياس بيرتكز على المئين العاشر كأرضية. لو السكوت قليل جدًا، الأرضية بتطلع
    # من الكلام نفسه والعتبة فوقه، فزمن النطق بيتقاس ٠.٠١ ث والسرعة تطلع رقم فاضي.
    speech_total = m.get("speech_total")
    if speech_total is None:
        speech_total = m.get("speech", 0)
    if speech_total < 1.0 or (m.get("speech_ratio") or 0) < 0.05:
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      ["القياس مش صالح: زمن النطق المقاس قرّب من صفر — السكوت في الملف أقل من الحد "
                       "اللي القياس بيشتغل عنده (حوالي ١٥٪ من مدة الـwav)"],
                      fix="سيب سكوت ≥ ١٥٪ في الـwav (فواصل الكلام + موسيقى الختام) قبل ما تعيد القياس")

    words = count_words(script) - quote_words
    if words <= 0:
        return Result("pace", "سرعة الصوت مقابل المرجع", False,
                      ["مفيش كلام عادي بعد استثناء المدى المتلو — مفيش سرعة تتقاس"],
                      fix="تأكد إن quote_span بيغطي المدى المتلو بس")
    wps_raw = (words / m["speech"]) if m["speech"] else 0.0   # المقارنة على الرقم قبل التقريب
    wps = round(wps_raw, 2)

    details.append(
        f"المقاس: {to_int_ar(words)} كلمة في {to_int_ar(m['speech'])} ثانية كلام "
        f"= {to_int_ar(wps)} كلمة/ثانية"
    )
    if card and m.get("verse_card"):
        details.append(
            f"كارت الآية الساكت: {to_int_ar(round(m['verse_card'], 2))} ث متشالة من المدة — مقطع مقصود مش سكوت"
        )
    if exclude:
        details.append(
            f"استثناء التلاوة: {to_int_ar(round(m['quote_span'], 2))} ث متشالة من {to_int_ar(m['duration_total'])} ث "
            f"({to_int_ar(quote_words)} كلمة) — السرعة على الكلام العادي بس"
        )
    total_dur = m.get("duration_total") or m["duration"]
    words_total = count_words(script)
    wps_total = round(words_total / total_dur, 2) if total_dur else 0.0
    details.append(
        f"على المدة كلها: {to_int_ar(wps_total)} كلمة/ثانية "
        f"({to_int_ar(total_dur)} ث)"
    )
    details.append(
        f"زمن النطق المقاس: {to_int_ar(m['speech'])} ث من {to_int_ar(m['duration'])} ث "
        f"(أرضية الخلفية {to_int_ar(m.get('floor_db'))} dB، عتبة النطق {to_int_ar(m.get('threshold_db'))} dB)"
    )
    if m.get("warning"):
        details.append(f"تحذير قياس: {m['warning']}")
    details.append(
        f"الوقفات: {to_int_ar(m['pauses'])} وقفة، متوسط {to_int_ar(m['avg_pause'])} ث، "
        f"أطول وقفة {to_int_ar(m['longest_pause'])} ث"
    )
    if m.get("bed_mean_db") is not None:
        details.append(f"مستوى الصوت الكلي: {to_int_ar(m['bed_mean_db'])} dB")
    if m["pauses"] == 0 and abs(m["speech"] - m["duration"]) < 0.05:
        details.append("تنبيه: مفيش سكوت متقاس — الخلفية عالية، فزمن الكلام = مدة الفيديو والسرعة ممكن تكون أقل من الحقيقة")

    ref, ref_path = load_pace_reference(pkg, opts)
    if not ref or ref.get("wps_min") is None or ref.get("wps_max") is None:
        ok = False
        details.append("مفيش مرجع سرعة معتمد — مفيش قياس من غير مرجع")
        return Result("pace", "سرعة الصوت مقابل المرجع", ok, details,
                      fix="حط pace_reference.json (من ٣ ريلز معتمدة) في الباقة أو جنب البوابة")

    wmin, wmax = float(ref["wps_min"]), float(ref["wps_max"])
    pmin = float(ref.get("avg_pause_min") or 0)
    pmax = float(ref.get("avg_pause_max") or 99)
    src = ref.get("source") or ref_path

    slow_is_warn = bool(ref.get("slow_is_warn"))
    # النطاق نصف مفتوح: [wps_min, wps_max) — السقف نفسه مرفوض
    if wps_raw >= wmax:
        ok = False
        details.append(
            f"السرعة أسرع من المرجع: {to_int_ar(wps)} كلمة/ثانية، "
            f"والمرجع {to_int_ar(wmin)}–{to_int_ar(wmax)} (المصدر: {src})"
        )
    elif wps_raw < wmin:
        # البطء تحذير مش رفض — المرجع بيقول كده صراحة (slow_is_warn)
        if not slow_is_warn:
            ok = False
        details.append(
            f"السرعة أبطأ من المرجع: {to_int_ar(wps)} كلمة/ثانية، "
            f"والمرجع {to_int_ar(wmin)}–{to_int_ar(wmax)} (المصدر: {src})"
            + (" — تحذير مش رفض" if slow_is_warn else "")
        )
    else:
        details.append(f"السرعة داخل المرجع {to_int_ar(wmin)}–{to_int_ar(wmax)} ✓")

    # سقف سرعة الريل كله: السرعة على الكلام العادي لوحدها مش كفاية، لأن مدى متلو
    # طويل بيرفع رقم الكلام العادي وبيقصر الريل في نفس الوقت.
    total_min = float(ref.get("wps_total_min") or 0)
    total_max = float(ref.get("wps_total_max") or 99)
    if total_min and wps_total < total_min:
        ok = False
        details.append(
            f"سرعة الريل كله {to_int_ar(wps_total)} كلمة/ثانية أقل من المرجع "
            f"{to_int_ar(total_min)} على المدة الكاملة (المصدر: {src})"
        )
    elif total_max < 99 and wps_total >= total_max:
        ok = False
        details.append(
            f"سرعة الريل كله {to_int_ar(wps_total)} كلمة/ثانية فوق المرجع "
            f"{to_int_ar(total_max)} على المدة الكاملة (المصدر: {src})"
        )

    # نسبة الكلام: السرعة بتتقاس على زمن النطق، فمن غير الفحص ده ريل كلامه سريع
    # وسكوته كتير هيعدي — والسكوت هو اللي بيبطّأ الريل في الإحساس (بند ٦٤).
    ratio_min = float(ref.get("speech_ratio_min") or 0)
    ratio = m.get("speech_ratio")
    if ratio_min and ratio is not None:
        if ratio < ratio_min:
            ok = False
            details.append(
                f"نسبة الكلام {to_int_ar(round(ratio * 100))}٪ أقل من المرجع "
                f"{to_int_ar(round(ratio_min * 100))}٪ — السكوت بياكل السرعة (المصدر: {src})"
            )
        else:
            details.append(
                f"نسبة الكلام {to_int_ar(round(ratio * 100))}٪ ≥ "
                f"{to_int_ar(round(ratio_min * 100))}٪ ✓"
            )

    if m["pauses"] < 2:
        details.append("وقفات أقل من ٢ — السرعة اتقاست، ومتوسط الوقفة مش كفاية للحكم")
    elif not (pmin <= m["avg_pause"] <= pmax):
        details.append(
            f"متوسط الوقفة {to_int_ar(m['avg_pause'])} ث برّه المرجع {to_int_ar(pmin)}–{to_int_ar(pmax)} ث (المصدر: {src}) — تحذير مش رفض"
        )

    return Result("pace", "سرعة الصوت مقابل المرجع", ok, details,
                  fix="أعد ضبط الفويس لحد ما يدخل في مرجع السرعة، وسجّل توقيع النطق الجديد")


# ---------------------------------------------------------------- التشغيل

# تاريخ إدخال كل فحص — من تاريخ الريبو نفسه (أول كوميت ظهر فيه كود الفحص).
# الباقة اللي تاريخها أقدم من الفحص: الفحص «مش منطبق» عليها، ويتسجل بسببه، ومش بيتحسب أحمر.
# قاعدة الكتابة: لو مش متأكد من تاريخ فحص، حطّ أقدم تاريخ تتأكد منه — الغلط في الاتجاه ده أرحم.
# ١ يناير ٢٠٢٧ — قرار Main: إعلانات الـ١٣ فحص دي بقت **إلزامية** من ٢٠٢٧-٠١-٠٢.
# الباقات اللي اتبنت قبل كده اتحاكمت بقواعد وقت بنائها (باقة ١ يناير كانت FAIL
# على ١٣ إعلان ناقص: assets.card/story · script_rules · voice.line_words · format ·
# audio.sources · signoffs · allowed_numbers · كابتن مكرر — مش على عيب في المحتوى).
# الفحوص اللي في ALWAYS_ON (coverage · signoff · voicesign) مش بتتخطى بالتاريخ:
# التوقيعات أرضية صلبة، فباقة ١ يناير لسه بتقع عليها لحد ما تتوقّع.
INTRODUCED = {
    "textsign": "2026-12-29",
    "clipsrc": "2027-01-02",
    "manifest": "2027-01-02",
    "files": "2026-12-22",
    "numbers": "2027-01-02",
    "logo": "2027-01-02",
    "audio": "2027-01-02",
    "signoff": "2027-01-02",
    "captions": "2027-01-02",
    "pace": "2027-01-02",
    "dates": "2026-12-22",
    "errorlog": "2026-12-22",
    "sync": "2026-12-23",
    "voicesign": "2027-01-02",
    "coverage": "2027-01-02",
    "charset": "2026-12-24",
    "refnums": "2027-01-02",
    "attribution": "2027-01-02",
    "captiondecl": "2026-12-27",
    "pkgconfig": "2026-12-27",
    "reelcaption": "2026-12-28",
    "script_rules": "2027-01-02",
    "text_lead": "2027-01-02",
    "format_rules": "2027-01-02",
    "voice_labels": "2026-12-29",
    "group_rule": "2026-12-29",
    "design_link": "2026-12-29",
    "end_link": "2026-12-29",
    "screen_text": "2026-12-30",
    "pkgage": "2026-12-31",
    "pkgdate": "2026-12-30",
    "pkgshape": "2027-01-02",
    "cannon": "2027-01-02",
    "endhold": "2026-12-31",
    "caplimit": "2026-12-31",
    "props": "2027-01-02",
    "timeofday": "2027-01-02",
    "slotcaptions": "2027-01-02",
    "bloglink": "2027-01-02",
    "reelstory": "2027-01-02",
}

# فحوصات مستثناة من قاعدة التاريخ: بتشتغل على أي باقة مهما كان تاريخها.
# المعيار: الفحص إما بيحدد انطباق فحوصات تانية (التاريخ)، أو بيتحقق من هوية
# الباقة وسلامتها وتوقيعاتها. اللي بيحرس البوابة نفسها مايتقفلش بقاعدة البوابة.
ALWAYS_ON = {
    "pkgage",     # عمر الباقة — أرضية صلبة، مايتخطاش بقاعدة التاريخ
    "pkgdate",     # تاريخ الباقة — بيحكم على انطباق كل الفحوصات التانية
    "files",       # البصمات: الملف اللي اتراجع هو الملف اللي بيتسلّم
    "coverage",    # كل ملف في files[] مغطّى بتوقيع — مفيش ملف بيتزرّق بعد التوقيع
    "signoff",     # بلوكات التوقيع نفسها (مين وقّع وإمتى)
    "voicesign",   # توقيع وكيل النطق — جزء من سلسلة التوقيعات
    "pkgconfig",   # إعدادات البوابة للباقة (gate_config) — بتغيّر سلوك الفحوصات
    "captiondecl", # المعلن من الكابشنات = اللي بيتفحص فعلًا — بيحكم على فحص captions
    "pkgshape",    # شكل الباقة بيحدد انطباق فحوصات الريل/الصوت/العدّاد
}

# الشكل اللي الباقة بتعلنه: أنهي أصول موجودة فعلًا. الفحوصات بتتحسب على المُعلن بس،
# وpkgshape بيتأكد إن الإعلان ده مطابق للملفات ولللي الباقة نفسها بتقوله إنها هتسلّمه.
ASSETS = ("reel", "story", "card", "counter", "audio")

# الفحص محتاج الأصل ده. لو الأصل مش معلن في الباقة، الفحص «مش منطبق» مش أحمر.
ASSET_REQUIRED = {
    "reel": ("script_rules", "text_lead", "format_rules", "end_link", "reelcaption", "pace", "sync", "endhold", "cannon"),
    "audio": ("audio", "voicesign"),
    "counter": ("numbers", "refnums"),
    "story": (),
    "card": ("design_link",),
}


def declared_assets(manifest):
    a = manifest.get("assets")
    return a if isinstance(a, dict) else None


def asset_present(manifest, asset):
    a = declared_assets(manifest)
    return bool(a and a.get(asset) is True)


def check_applicable(code, pdate, manifest=None):
    """الفحص منطبق لو الباقة مش أقدم من تاريخ إدخال الفحص — إلا لو في ALWAYS_ON.
    ولو الفحص محتاج أصل مش معلن في الباقة (ريل/صوت/عدّاد) → مش منطبق كمان."""
    if manifest is not None and declared_assets(manifest) is not None:
        for asset, codes in ASSET_REQUIRED.items():
            if code in codes and not asset_present(manifest, asset):
                return False
    if code in ALWAYS_ON:
        return True
    intro = INTRODUCED.get(code)
    if pdate is None or intro is None:
        return True
    return pdate >= date.fromisoformat(intro)


def gate_version():
    """بصمة نسخة البوابة اللي حكمت — sha256 للملف + كوميت الريبو لو موجود."""
    import hashlib
    import subprocess as _sp
    here = Path(__file__).resolve()
    ver = {"sha256": hashlib.sha256(here.read_bytes()).hexdigest()[:16], "commit": ""}
    try:
        out = _sp.run(["git", "-C", str(here.parent.parent), "rev-parse", "--short", "HEAD"],
                      capture_output=True, text=True, timeout=10)
        if out.returncode == 0:
            ver["commit"] = out.stdout.strip()
    except Exception:
        pass
    if not ver["commit"]:
        ver["commit"] = (os.environ.get("GITHUB_SHA") or "")[:7] or "unknown"
    ver["label"] = f"gate.py@{ver['commit']}+{ver['sha256']}"
    return ver


def write_gate_result(pkg, verdict, results, checked_at):
    """بيسجّل نتيجة البوابة ونسختها جوّه الباقة نفسها (gate_result.json)."""
    data = {
        "verdict": verdict,
        "checked_at": checked_at,
        "gate_version": gate_version(),
        "checks": len(results),
        "red": [r.code for r in results if not r.ok],
        "results": [{"code": r.code, "ok": r.ok, "title": r.title} for r in results],
    }
    path = Path(pkg) / "gate_result.json"
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return path
# ---------------------------------------------------------------- مولّد سجل الأخطاء (ledger)
#
# الفكرة: السجل ما يتكتبش بدراع. كل بند بيقول أنهي «كود فحص» بيحرسه، والبوابة لما
# بتشتغل بتحدّث حالة كل كود في `docs/error-log.state.json`، وبعدين بتعيد توليد بنود
# السجل من الحالة دي: كود وقع = بند مفتوح بتاريخه، كود عدّى = البند بيتقفل.
# البنود اللي كودها «—» (يدوي) البوابة مش بتلمسها خالص.
#
# مفيش كتابة على `main` من الـCI: `--ledger` بيتشغّل محليًا وبيتدفع مع نفس الـPR،
# والـCI بيشغّل `--ledger --check` فبيرفض الـPR لو السجل مش متزامن مع الحالة.

LEDGER_STATE_DEFAULT = "docs/error-log.state.json"

CODE_AREA = {
    "clipsrc": "محتوى / ترخيص",
    "manifest": "تسليم",
    "files": "محتوى / تسليم",
    "script_rules": "محتوى",
    "text_lead": "محتوى",
    "format_rules": "محتوى",
    "voice_labels": "صوت",
    "group_rule": "نشر",
    "design_link": "محتوى",
    "end_link": "محتوى",
    "coverage": "تسليم",
    "numbers": "محتوى",
    "dates": "محتوى",
    "caption": "محتوى",
    "captiondecl": "محتوى",
    "pkgconfig": "تسليم",
    "charset": "محتوى",
    "logo": "محتوى / تصميم",
    "audio": "صوت",
    "pace": "صوت",
    "sync": "صوت",
    "signoff": "نشر",
    "voicesign": "صوت",
    "refnums": "محتوى",
    "attribution": "محتوى",
    "reelcaption": "نشر",
    "errorlog": "أتمتة",
}

AUTO_OWNER = "البوابة (تلقائي)"

# فحوصات نتيجتها ممكن تتغير مع بيئة التشغيل (خطوط عربية، إصدار ffmpeg). المفروض تفضل
# فاضية: أول ما حطيت `end_link` هنا افتكرت إنه بيفشل محليًا بس — الـCI أثبت العكس
# (فشل في الاتنين)، فاتشال. لو حاجة اتأكدت إنها بتتغير بالبيئة، تتضاف هنا بشرط إن
# `--ledger-check` يفضل بيفرضها لما تقع على CI (عشان ما تبقاش أعمى).
ENV_DEPENDENT = set()


def ledger_load(path):
    path = Path(path)
    if not path.exists():
        return {"codes": {}}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {"codes": {}}
    data.setdefault("codes", {})
    return data


def ledger_dump(state):
    return json.dumps(state, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def ledger_update(state, results, package, now, skip=()):
    """بيحدّث حالة كل كود من نتايج تشغيل واحد. بيرجع قايمة تغييرات مقروءة."""
    codes = state.setdefault("codes", {})
    stamp = now.strftime("%Y-%m-%d")
    changes = []
    for r in results:
        if r.code == "errorlog":
            continue  # الحالة نفسها مش بتتحرس بحالة
        if r.code in skip:
            continue  # بيتأثر ببيئة التشغيل — مش بيتكتب من تشغيل محلي
        cur = codes.get(r.code) or {}
        prev = cur.get("status")
        new = "ok" if r.ok else "fail"
        cur["title"] = r.title
        cur["area"] = CODE_AREA.get(r.code, "أتمتة")
        cur["fatal"] = bool(r.fatal)
        if new == "fail":
            cur["last_fail"] = stamp
            cur["last_fail_package"] = package
            first = next((d for d in r.details if d), "")
            cur["last_fail_detail"] = first
            if r.fix:
                cur["last_fail_fix"] = r.fix
        else:
            cur["last_ok"] = stamp
            cur["last_ok_package"] = package
        if prev != new:
            changes.append((r.code, prev, new))
        cur["status"] = new
        codes[r.code] = cur
    return changes


def _ar_num(x):
    return str(x).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))


def ledger_item_block(num, code, st):
    """بند السجل المولّد لكود واحد."""
    status = st.get("status")
    title = st.get("title") or code
    area = st.get("area") or "أتمتة"
    lines = [f"## {_ar_num(num)} — {_ar_num(st.get('last_fail') or st.get('last_ok') or '')} — {title} (تلقائي: `{code}`)"]
    lines.append(f"- **المنطقة:** {area}")
    if st.get("last_fail"):
        detail = st.get("last_fail_detail") or ""
        lines.append(f"- **إيه اللي حصل:** آخر فشل {_ar_num(st['last_fail'])} على باقة `{st.get('last_fail_package','')}`" + (f": {detail}" if detail else "."))
        if st.get("last_fail_fix"):
            lines.append(f"- **الإصلاح المقترح:** {st['last_fail_fix']}")
    if status == "fail":
        lines.append("- **الحالة:** مفتوح — الفحص واقف حاليًا.")
    else:
        lines.append(f"- **الحالة:** اتصلح — الفحص عدّى في {_ar_num(st.get('last_ok',''))} (باقة `{st.get('last_ok_package','')}`).")
    lines.append(f"- **الفحص:** بوابة التسليم — `gate.py: {code}`")
    lines.append(f"- **كود الفحص:** {code}")
    lines.append(f"- **مين لاقاه:** {AUTO_OWNER}")
    return "\n".join(lines)


ITEM_SPLIT = re.compile(r"\n(?=## )")


def _item_code(block):
    m = re.search(r"^- \*\*كود الفحص:\*\*\s*([^\s—]+)", block, flags=re.M)
    if not m:
        return None
    val = m.group(1).strip()
    return None if val in ("—", "-", "") else val


def _item_num(block):
    m = re.match(r"## ([٠-٩0-9]+) —", block)
    return ar_to_int(m.group(1)) if m else None


def _item_status_line(block):
    m = re.search(r"^- \*\*الحالة:\*\*\s*(.*)$", block, flags=re.M)
    return (m.group(0), m.group(1).strip()) if m else (None, "")


def ledger_apply_to_log(log_path, state):
    """بيرجع (نص السجل المتوقّع، قايمة تغييرات). مفيش كتابة على القرص هنا.

    قاعدة الأمان: البند المكتوب بإيد بيتلمس منه **سطر الحالة بس**، وبس لما الحالة
    تختلف. السبب والقاعدة والتفاصيل ملك صاحبها ومش بيتولّدوا.

    قاعدة التغطية: الكود الواحد ممكن يكون حارس على أكتر من بند (logo على ٣ بنود،
    caption على ٥). لو الفحص وقع، **كل** بنود الكود بتتفتح — مش أول واحد بس.
    """
    log_path = Path(log_path)
    text = log_path.read_text(encoding="utf-8")
    blocks = ITEM_SPLIT.split(text)
    codes = state.get("codes") or {}
    changes = []
    nums = [n for n in (_item_num(b) for b in blocks) if n]
    nxt = (max(nums) + 1) if nums else 1
    for code in sorted(codes):
        st = codes[code]
        want_open = st.get("status") == "fail"
        hits = [i for i, b in enumerate(blocks) if _item_code(b) == code]
        if not hits:
            if not want_open:
                continue  # السجل سجل أخطاء: فحص عدّى مالهوش بند
            blocks.append(ledger_item_block(nxt, code, st))
            changes.append(f"بند جديد {nxt} للكود {code} ({st.get('status')})")
            nxt += 1
            continue
        for idx in hits:
            block = blocks[idx]
            num = _item_num(block)
            line, cur = _item_status_line(block)
            if not line:
                continue
            is_open = cur.startswith("مفتوح")
            if want_open and not is_open:
                new_line = (f"- **الحالة:** مفتوح — رجع في {_ar_num(st.get('last_fail',''))} "
                            f"(باقة `{st.get('last_fail_package','')}`).")
            elif not want_open and is_open:
                new_line = (f"- **الحالة:** اتصلح — الفحص عدّى في {_ar_num(st.get('last_ok',''))} "
                            f"(باقة `{st.get('last_ok_package','')}`).")
            else:
                continue
            blocks[idx] = block.replace(line, new_line, 1)
            changes.append(f"بند {num} ({code}): {'فتح' if want_open else 'قفل'}")
    return "\n".join(blocks), changes


def ledger_check_problems(results, log_text):
    """قاعدة أحادية الاتجاه: الفحص واقع دلوقتي ⇒ البند لازم يكون مفتوح.

    الاتجاه التاني مفتوح (فحص عدّى وبنده مفتوح مش تناقض). بيرجع قايمة مشاكل بالعربي.
    """
    statuses = {}
    for blk in ITEM_SPLIT.split(log_text):
        c = _item_code(blk)
        if not c:
            continue
        _line, cur = _item_status_line(blk)
        statuses.setdefault(c, []).append((_item_num(blk), cur.startswith("مفتوح")))
    problems = []
    for r in results:
        if r.ok or not r.fatal or r.code == "errorlog":
            continue
        items = statuses.get(r.code) or []
        if not items:
            problems.append(f"{r.code}: {r.title} — واقع ومالوش بند خالص")
            continue
        closed = [n for n, is_open in items if not is_open]
        if closed:
            nums = "، ".join(_ar_num(n) for n in closed)
            problems.append(f"{r.code}: {r.title} — واقع والبند {nums} مكتوب عليه «اتصلح»")
    return problems



# توقيع المراجعة الكتابية واللغوية — قرار صاحب المشروع ٢٨ ديسمبر ٢٠٢٦.
# القاعدة في AGENTS.md بتقول الباقة متتسلّمش قبل توقيع manifest.signoffs.text،
# والبوابة كانت بتفحص signoffs.proofreader وsignoffs.voice بس — يعني القاعدة
# مكتوبة ومفيش حاجة بتمنع باقة من غير التوقيع ده إنها تعدّي (ملاحظة المراجع
# المستقل، ٢٨ ديسمبر).
#
# النص اللي بيتوقّع = نص الفويس + كل الكابشنات المعلنة، بترتيب إعلانها، مفصولة
# بسطرين فاضيين. المراجع بياخد البصمة بنفس دالة البوابة:
#   python3 tools/gate.py --package <pkg> --print-text-sha


def reviewed_text(pkg, manifest):
    """النص الكامل اللي بيتوقّعه المراجع — الفويس + كل الكابشنات المعلنة."""
    parts = []
    script = str(((manifest.get("voice") or {}).get("script")) or "").strip()
    if script:
        parts.append(script)
    for _name, text in caption_texts(pkg, manifest):
        if text and text.strip():
            parts.append(text.strip())
    return "\n\n".join(parts)


def text_sha(pkg, manifest):
    return hashlib.sha256(reviewed_text(pkg, manifest).encode("utf-8")).hexdigest()


TEXTSIGN_FROM = "2026-12-29"   # القاعدة سارية من بكرة القرار — الباقات الأقدم متتحاكمش عليها


def _textsign_day(pkg):
    m = re.search(r"(\d{4}-\d{2}-\d{2})", Path(pkg).name)
    return m.group(1) if m else None


def check_textsign(pkg, manifest):
    """توقيع المراجعة الكتابية واللغوية: موجود + بصمته مطابقة للنص الحالي."""
    title = "توقيع المراجعة الكتابية واللغوية"
    day = _textsign_day(pkg)
    if day and day < TEXTSIGN_FROM:
        return Result("textsign", title, True,
                      [f"الباقة بتاريخ {day} — قبل بدء قاعدة توقيع المراجعة "
                       f"({TEXTSIGN_FROM})، فالفحص مش منطبق"], fatal=False)

    sign = (manifest.get("signoffs") or {}).get("text") or {}
    if not sign:
        return Result("textsign", title, False,
                      ["مفيش signoffs.text — المراجعة الكتابية واللغوية إجبارية قبل التسليم"],
                      fix="المراجع يسجّل agent + at + sha256 للنص اللي راجعه "
                          "(البصمة من: python3 tools/gate.py --package <pkg> --print-text-sha)")

    details, ok = [], True
    for field, label in (("agent", "اسم المراجع"), ("at", "وقت المراجعة"),
                         ("sha256", "بصمة النص")):
        if not sign.get(field):
            ok = False
            details.append(f"ناقص في توقيع المراجعة: {label}")

    actual = text_sha(pkg, manifest)
    if sign.get("sha256") and str(sign["sha256"]).strip().lower() != actual.lower():
        ok = False
        details.append("بصمة النص مش مطابقة — النص اتغير بعد المراجعة، أو التوقيع على نص تاني")
        details.append(f"البصمة الحالية {actual[:16]}… · الموقّعة {str(sign['sha256'])[:16]}…")

    if ok:
        details.append(f"موقّع من {sign.get('agent')} في {sign.get('at')} — النص مطابق ✓")
    return Result("textsign", title, ok, details,
                  fix="راجع النص الحالي من جديد ووقّع على بصمته")


def main(argv=None):
    ap = argparse.ArgumentParser(description="بوابة تسليم الباقة — بتمنع التسليم لو أي فحص وقع")
    ap.add_argument("--package", required=True, help="مجلد الباقة (فيه manifest.json)")
    ap.add_argument("--manifest", default="manifest.json", help="اسم ملف الـmanifest")
    ap.add_argument("--log", default="docs/ERROR-LOG.md", help="مسار docs/ERROR-LOG.md لحساب التغطية")
    ap.add_argument("--min-coverage", type=int, default=0, help="أقل نسبة تغطية مقبولة في السجل")
    ap.add_argument("--fps", type=float, default=2.0, help="كام فريم في الثانية لفحص اللوجو")
    ap.add_argument("--follow-word", default="تابعونا", help="الكلمة الإلزامية في الكابشن")
    ap.add_argument("--gate-config", default=None,
                    help="ملف إعدادات البوابة (gate_config.json) — الحروف الممنوعة")
    ap.add_argument("--pace-reference", default=None,
                    help="ملف مرجع السرعة (JSON) — الافتراضي pace_reference.json جنب الباقة أو البوابة")
    ap.add_argument("--pace-noise", default="-35dB", help="حد السكوت في قياس السرعة")
    ap.add_argument("--pace-min-sil", type=float, default=0.35, help="أقل مدة تتcount كوقفة (ث)")
    ap.add_argument("--sync-max-lead", type=float, default=1.2, help="أقصى تأخير مسموح بين بداية الكارت وبداية الجملة (ث)")
    ap.add_argument("--sync-cross-tolerance", type=float, default=0.35, help="سماحية تعدّي الجملة على قطع الكارت (ث)")
    ap.add_argument("--now", default=None,
                    help="وقت 'دلوقتي' للاختبار (ISO) — الافتراضي ساعة الجهاز")
    ap.add_argument("--json", action="store_true", help="مخرج JSON")
    ap.add_argument("--record", action="store_true",
                    help="اكتب نتيجة البوابة ونسختها في الباقة (gate_result.json)")
    ap.add_argument("--ledger", action="store_true",
                    help="حدّث docs/error-log.state.json وولّد بنود السجل من نتايج التشغيل")
    ap.add_argument("--ledger-check", action="store_true",
                    help="اتأكد إن السجل متزامن مع الحالة (بيرجع ١ لو مش متزامن)")
    ap.add_argument("--state", default=LEDGER_STATE_DEFAULT, help="مسار ملف حالة السجل")
    ap.add_argument("--include-env", action="store_true",
                    help="اكتب برضه الفحوصات اللي بتتأثر ببيئة التشغيل (end_link) — لما تعيد إنتاج فشل الـCI محليًا")
    ap.add_argument("--print-text-sha", action="store_true",
                    help="يطبع بصمة النص اللي بيتوقّعه المراجع وبس")
    opts = ap.parse_args(argv)

    global NOW
    NOW = parse_dt(opts.now) or datetime.now(CAIRO)

    pkg = Path(opts.package).resolve()
    mpath = pkg / opts.manifest
    # المانيفست الناقص مش «استخدام غلط» — ده باقة مش باقة. لازم يطلع FAIL
    # ويتسجل في gate_result.json، عشان أي حد (أو workflow) يقرا النتيجة
    # يشوف الفشل بدل ما يشوف مفيش نتيجة خالص.
    manifest_present = mpath.exists()
    manifest = {}
    caption = ""
    if manifest_present:
        try:
            manifest = json.loads(mpath.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            log(f"المانيفست مش JSON سليم: {exc}")
            manifest, manifest_present = {}, False
    if opts.print_text_sha:
        if not manifest_present:
            log(f"مفيش manifest: {mpath}")
            return EXIT_USAGE
        print(text_sha(pkg, manifest))
        return 0
    if manifest_present:
        cap_rel = manifest.get("caption_file") or "caption.txt"
        cpath = pkg / cap_rel
        if not cpath.exists():
            log(f"مفيش كابشن: {cpath}")
            return EXIT_USAGE
        caption = cpath.read_text(encoding="utf-8")

    caps = caption_texts(pkg, manifest)
    all_caption_text = "\n".join(t for _n, t in caps if t)

    pdate = package_date(pkg, manifest)

    def _not_applicable(code, intro):
        return Result(code, "فحص مش منطبق على الباقة", True,
                      [f"الفحص دخل العمل {intro} والباقة تاريخها {pdate.isoformat()} — "
                       "مش منطبق عليها، ومش بيتحسب أحمر"], fatal=False)

    checks = [
        ("manifest", lambda: check_manifest(pkg, manifest, manifest_present)),
        ("clipsrc", lambda: check_clip_sources(pkg, manifest)),
    ]
    if manifest_present:
        checks += [
        ("files", lambda: check_files(pkg, manifest)),
        ("pkgdate", lambda: check_pkg_date(pkg, manifest)),
        ("pkgage", lambda: check_pkg_age(pkg, manifest)),
        ("pkgshape", lambda: check_pkgshape(pkg, manifest)),
        ("cannon", lambda: check_cannon(pkg, manifest, opts)),
        ("reelstory", lambda: check_reel_story(pkg, manifest, opts)),
        ("screen_text", lambda: check_screen_text(pkg, manifest)),
        ("props", lambda: check_props(pkg, manifest)),
        ("timeofday", lambda: check_timeofday(pkg, manifest)),
        ("script_rules", lambda: check_script_rules(pkg, manifest, opts)),
        ("text_lead", lambda: check_text_lead(pkg, manifest, opts)),
        ("format_rules", lambda: check_format_rules(pkg, manifest, opts)),
        ("voice_labels", lambda: check_voice_labels(pkg, manifest, opts)),
        ("group_rule", lambda: check_group_rule(pkg, manifest, opts)),
        ("design_link", lambda: check_design_link(pkg, manifest, opts)),
        ("end_link", lambda: check_end_link(pkg, manifest, opts)),
        ("coverage", lambda: check_coverage(pkg, manifest)),
        ("numbers", lambda: check_numbers_all(pkg, manifest, opts)),
        ("dates", lambda: check_dates_all(pkg, manifest, opts)),
        ("captions", lambda: check_captions_all(pkg, manifest, opts)),
        ("captiondecl", lambda: check_caption_declarations(pkg, manifest)),
        ("pkgconfig", lambda: check_package_config(pkg, opts)),
        ("charset", lambda: check_charset(pkg, manifest, all_caption_text, opts)),
        ("logo", lambda: check_logo(pkg, manifest, opts)),
        ("audio", lambda: check_audio(pkg, manifest, opts)),
        ("pace", lambda: check_pace(pkg, manifest, opts)),
        ("sync", lambda: check_sync(pkg, manifest, opts)),
        ("signoff", lambda: check_signoff(pkg, manifest, caption)),
        ("textsign", lambda: check_textsign(pkg, manifest)),
        ("voicesign", lambda: check_voicesign(pkg, manifest)),
        ("refnums", lambda: check_refnums(pkg, manifest, all_caption_text)),
        ("attribution", lambda: check_attribution(pkg, manifest, all_caption_text)),
        ("reelcaption", lambda: check_reel_caption(pkg, manifest, opts)),
        ("endhold", lambda: check_endhold(pkg, manifest)),
        ("caplimit", lambda: check_caption_limits(pkg, manifest, opts)),
        ("slotcaptions", lambda: check_slot_captions(pkg, manifest)),
        ("bloglink", lambda: check_blog_link(pkg, manifest)),
        ("errorlog", lambda: check_errorlog(opts.log, opts.min_coverage)[0]),
        ]

    results = []
    for code, fn in checks:
        if not check_applicable(code, pdate, manifest):
            results.append(_not_applicable(code, INTRODUCED[code]))
            continue
        results.append(fn())

    log_res, log_data = check_errorlog(opts.log, opts.min_coverage)

    if opts.ledger or opts.ledger_check:
        state_path = Path(opts.state)
        state = ledger_load(state_path)
        if opts.ledger_check:
            # قاعدة أحادية الاتجاه: الفحص واقع دلوقتي (وده حكم الـCI نفسه) فالبند لازم
            # يكون مفتوح. الاتجاه التاني مفتوح — فحص عدّى وبنده لسه مفتوح مش تناقض،
            # لأن البند ممكن يكون مستني حاجة تانية غير الفحص.
            # مفيش استثناء لأكواد البيئة هنا: لو end_link وقع على CI لازم يبقى له بند
            # مفتوح، وإلا الفحص يبقى أعمى عنه للأبد.
            problems = ledger_check_problems(results, Path(opts.log).read_text(encoding="utf-8"))
            if problems:
                log("السجل مش متزامن مع الفحص:")
                for pr in problems:
                    log("  - " + pr)
                log("شغّل محليًا: python3 tools/gate.py --package <dir> --ledger وادفع السجل مع نفس الـPR")
                return EXIT_FAIL
            log("كل فحص واقع وله بند مفتوح ✓")
            return EXIT_PASS
        if opts.include_env:
            env_skip = set()
        else:
            env_skip = set(ENV_DEPENDENT)
        state_changes = ledger_update(state, results, pkg.name, NOW or datetime.now(CAIRO), skip=env_skip)
        new_log, log_changes = ledger_apply_to_log(Path(opts.log), state)
        Path(opts.log).write_text(new_log, encoding="utf-8")
        state_path.parent.mkdir(parents=True, exist_ok=True)
        state_path.write_text(ledger_dump(state), encoding="utf-8")
        log(f"السجل اتحدّث: {len(state_changes)} تغيير حالة · {len(log_changes)} تعديل بند")
        return EXIT_PASS

    failed = [r for r in results if not r.ok and r.fatal]
    verdict = "FAIL" if failed else "PASS"
    record_path = None
    if getattr(opts, "record", False):
        stamp = (NOW or datetime.now(CAIRO)).isoformat(timespec="seconds")
        record_path = write_gate_result(pkg, verdict, results, stamp)
        if not opts.json:
            log(f"سجلت النتيجة في {record_path}")

    if opts.json:
        out = {
            "verdict": verdict,
            "package": str(pkg),
            "checked_at": (NOW or datetime.now(CAIRO)).isoformat(timespec="seconds"),
            "results": [r.as_dict() for r in results],
            "gate_result": str(record_path) if record_path else None,
            "errorlog": {
                "total": (log_data or {}).get("total"),
                "covered": (log_data or {}).get("covered"),
            },
        }
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        log("=" * 62)
        log(f"بوابة التسليم — {pkg.name}")
        log(f"الوقت: {(NOW or datetime.now(CAIRO)):%Y-%m-%d %H:%M} (القاهرة)")
        log("=" * 62)
        for r in results:
            mark = "PASS" if r.ok else ("FAIL" if r.fatal else "تنبيه")
            log(f"\n[{mark}] {r.title}")
            for d in r.details:
                log(f"   • {d}")
            if not r.ok and r.fix:
                log(f"   ← الإصلاح: {r.fix}")
        log("\n" + "=" * 62)
        if failed:
            log(f"الحكم: FAIL — {to_int_ar(len(failed))} فحص وقع. الباقة مش بتتبعت.")
            for r in failed:
                log(f"   - {r.title}")
        else:
            log("الحكم: PASS — الباقة تعدّي.")
        log("=" * 62)

    return EXIT_PASS if verdict == "PASS" else EXIT_FAIL


if __name__ == "__main__":
    sys.exit(main())
