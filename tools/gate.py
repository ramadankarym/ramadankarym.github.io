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
from datetime import datetime, timedelta, timezone
from pathlib import Path

# ---------------------------------------------------------------- ثوابت المشروع

CAIRO = timezone(timedelta(hours=2))          # EET — القاهرة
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

    SCALES = (0.4, 0.5, 0.62, 0.75, 0.9, 1.05, 1.25, 1.5)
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
        ok = False
        details.append("أرقام مكتوبة بالحروف: " + "، ".join(sorted(set(spelled))[:6]))

    # العدّاد: مطابقة الرقم المتوقع للحظة النشر
    counter = manifest.get("counter", {}) or {}
    publish_at = parse_dt(counter.get("publish_at") or manifest.get("publish_at"))
    declared_days = counter.get("days")
    if publish_at is None:
        ok = False
        details.append("مفيش publish_at في الـmanifest — مش قادر أتحقق من العدّاد")
    else:
        # قرار Main ٢٩ ديسمبر ٦:٥٧ م: ممنوع قراءة id="days" من HTML (قيمة وقت البناء،
        # بتتأخر يوم بعد المغرب). البوابة بتحسب بنفس قاعدة countdown-core.js.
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
    tpl_rel = (manifest.get("visuals") or {}).get("logo_template") or "assets/logo_template.png"
    tpl = (pkg / tpl_rel).resolve()
    if not tpl.exists():
        tpl = Path(__file__).resolve().parent.parent / "assets" / "logo_template.png"
    if not tpl.exists():
        return Result("logo", "لوجو واحد في كل فريم", False,
                      [f"ملف اللوجو المرجعي مش موجود: {tpl_rel}"],
                      fix="حدّد visuals.logo_template في الـmanifest", fatal=False)

    det = LogoDetector(str(tpl))
    media = [f for f in manifest.get("files", []) if f.get("kind") in ("video", "image")]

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
                dur = float(subprocess.run(
                    ["ffprobe", "-v", "error", "-show_entries", "format=duration",
                     "-of", "default=nw=1:nk=1", str(path)],
                    capture_output=True, text=True).stdout.strip() or 0)
                for i, fr in enumerate(frames):
                    n, score, peaks = det.detect(str(fr))
                    sec = i * step
                    # كارت الختام: اللوجو كبير بقرار صاحب المشروع (٢٤ ديسمبر) وأكده Main
                    # ٢٩ ديسمبر — بنصغّر الفريم للنص ونعيد البحث قبل ما نحكم إنه ناقص.
                    if n == 0 and sec >= max(0.0, dur - 1.05):
                        from PIL import Image as _Im
                        half = Path(tmpdir) / (fr.stem + "_half.png")
                        _im = _Im.open(fr)
                        _im.resize((_im.width // 2, _im.height // 2), _Im.LANCZOS).save(half)
                        n2, s2, _p2 = det.detect(str(half))
                        if n2 >= 1:
                            n, score = n2, s2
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


def check_caption(pkg, manifest, caption, opts):
    """٥) الكابشن: التاريخ، اللينك، الهاشتاجات، «تابعونا»، الكريدت."""
    details = []
    ok = True
    missing = []

    if not re.search(r"https?://\S+", caption):
        missing.append("لينك")
    if not re.search(r"#[\w\u0600-\u06FF_]+", caption):
        missing.append("هاشتاج")
    if opts.follow_word not in caption:
        missing.append(f"«{opts.follow_word}»")
    if not re.search(r"تابعونا|تابعنا", caption) and opts.follow_word not in caption:
        pass

    credits = manifest.get("credits") or {}
    # ٢٧ ديسمبر (Main، قرار أ): كريدت ناقص + سبب مكتوب = استثناء معلن، بيتطبع في اللوج مش pass صامت.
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
            ok = False
            details.append(f"كريدت «{token}» مش مكتوب في نص الكابشن (مكتوب في الـmanifest بس)")

    # التشكيل في كلامنا ممنوع — إلا جوه نص قرآني/حديث معلن في quoted_text
    stripped = caption
    for q in manifest.get("quoted_text", []) or []:
        stripped = stripped.replace(q, " ")
    diacritics = re.findall(r"[\u064B-\u0655\u0670]", stripped)
    if diacritics:
        ok = False
        uniq = "".join(sorted(set(diacritics)))
        details.append(f"تشكيل في كلامنا: {uniq} — التشكيل للقرآن/الحديث بس، ولو جوه اقتباس حطه في quoted_text")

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

    return Result("caption", "الكابشن: تاريخ + لينك + هاشتاجات + تابعونا + كريدت", ok, details,
                  fix="زوّد الناقص في الكابشن قبل التسليم")


def check_signoff(pkg, manifest, caption):
    """٦) توقيع وكيل التدقيق اللغوي/النطق قبل التسليم، على نفس نسخة النص."""
    details = []
    ok = True
    sign = (manifest.get("signoffs") or {}).get("proofreader") or {}
    if not sign:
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



RULES_PATH = "reel/script-rules.md"


def check_script_rules(pkg, manifest, opts):
    """قواعد كتابة الريلز (حمادة ٢٩ ديسمبر): الملف موجود والـmanifest بيعلن إنها اتحققت."""
    import os as _os
    details, ok = [], True
    root = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
    rules = _os.path.join(root, RULES_PATH)
    if not _os.path.exists(rules):
        ok = False
        details.append("ملف القواعد مش موجود: " + RULES_PATH)
    else:
        details.append("ملف القواعد موجود: " + RULES_PATH + " ✓")
    sr = manifest.get("script_rules") or {}
    if sr.get("checked") is not True:
        ok = False
        details.append("مش متأكد: مفيش script_rules.checked = true — القواعد مش معلنة كمتحققة")
    else:
        if not str(sr.get("quote_verified_at") or "").strip():
            ok = False
            details.append("ناقص script_rules.quote_verified_at (وقت التحقق من النص الشرعي)")
        if not str(sr.get("quote_source") or "").strip():
            ok = False
            details.append("ناقص script_rules.quote_source (مصدر النص الشرعي)")
        if sr.get("explanation_separate") is not True:
            ok = False
            details.append("script_rules.explanation_separate لازم true (الشرح مفصول عن النص)")
        if sr.get("no_fabricated_promises") is not True:
            ok = False
            details.append("script_rules.no_fabricated_promises لازم true (مفيش وعود مختلقة)")
        if ok:
            details.append("القواعد معلنة متحققة — النص اتحقق في %s من %s"
                           % (sr.get("quote_verified_at"), sr.get("quote_source")))
    return Result("script_rules", "قواعد كتابة الريلز", ok, details,
                  fix="اقرا reel/script-rules.md وحقق النص الشرعي، وبعدين سجّل script_rules في المانيفست")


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

def detect_cuts(media_path, fps=5.0, threshold=1.5):
    """بيرجع أوقات قطع الكروت (لحظات تغيّر الصورة) — بفروق الفريمات."""
    import numpy as np
    from PIL import Image
    tmp = tempfile.mkdtemp(prefix="gate_sync_")
    try:
        code, out, err = run([
            "ffmpeg", "-v", "error", "-y", "-i", str(media_path),
            "-vf", f"fps={fps},scale=160:-1", str(Path(tmp) / "s%04d.png"),
        ])
        if code != 0:
            raise RuntimeError(f"ffmpeg فشل في استخراج فريمات المزامنة: {err.strip()[:200]}")
        files = sorted(Path(tmp).glob("s*.png"))
        frames = [np.asarray(Image.open(f).convert("L")).astype(np.float32) for f in files]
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
            t = (i + 1) / fps
            a = max(0, i - int(0.2 * fps))
            b = min(len(frames) - 1, i + int(0.6 * fps))
            if b > a and float(np.abs(frames[b] - frames[a]).mean()) < 3.0:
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
        for line in b.splitlines():
            ls = line.strip()
            if ls.startswith("- **الحالة:**"):
                status = ls.split(":", 1)[-1].strip()
            if ls.startswith("- **الفحص:**"):
                check = ls.split(":", 1)[-1].strip()
        auto = bool(re.search(r"بوابة|gate\.py", check))
        partial = bool(re.search(r"جزئي", check))
        manual = bool(re.search(r"يدوي|محتاج|مش موجود|لسه", check))
        covered = auto and not partial and not manual
        items.append({"num": num, "title": title, "status": status, "check": check, "covered": covered})
    total = len(items)
    covered = sum(1 for i in items if i["covered"])
    return {"total": total, "covered": covered, "items": items}


# ---------------------------------------------------------------- تشيك ليست الباقة
# قرار حمادة/Main ٢٨ ديسمبر ٦:٠٨ م: ٨ بنود إجبارية في كل باقة يومية، أي بند ناقص = FAIL.
CHECKLIST_FROM = "2026-12-29"
PACKAGE_ITEMS = [
    ("story", "ستوري", "image", [(1080, 1920)]),
    ("reel_9x16", "ريل ٩:١٦", "video", [(1080, 1920)]),
    ("reel_4x5", "ريل ٤:٥", "video", [(1080, 1350)]),
    ("page_card", "كارت الصفحة", "image", [(1080, 1350)]),
    ("group_card", "كارت الجروب", "image", [(1080, 1350), (1080, 1920)]),
    ("tiktok", "تيك توك", "video", [(1080, 1920), (1080, 1350)]),
    ("youtube", "يوتيوب شورت", "video", [(1080, 1920), (1080, 1350)]),
    ("youtube_cover", "غلاف يوتيوب", "image", [(1280, 720)]),
]


def _media_size(path):
    """(w, h, kind) — صورة أو فيديو."""
    from PIL import Image
    if str(path).lower().endswith((".mp4", ".mov", ".m4v", ".webm")):
        info = ffprobe_json(path)
        for s in info.get("streams", []):
            if s.get("codec_type") == "video":
                return int(s.get("width") or 0), int(s.get("height") or 0), "video"
        return 0, 0, "video"
    with Image.open(path) as im:
        w, h = im.size
    return w, h, "image"


def check_package_items(pkg, manifest, opts):
    """تشيك ليست الباقة: ٨ بنود، كل بند وجود + مقاس + إعلان في manifest.files ببصمة مطابقة."""
    details = []
    ok = True

    pub = str(manifest.get("publish_at") or manifest.get("package_id") or "")
    day = pub[:10]
    pf = manifest.get("platform_files") or {}
    if not pf and day and day < CHECKLIST_FROM:
        return Result("items", "تشيك ليست الباقة (٨ بنود)", True,
                      [f"الباقة بتاريخ {day} — قبل قرار التشيك ليست (يبدأ من {CHECKLIST_FROM})، "
                       "والمانيفست مفيهوش platform_files، فالفحص مش منطبق"],
                      fatal=False)
    if not pf:
        return Result("items", "تشيك ليست الباقة (٨ بنود)", False,
                      ["مفيش platform_files في المانيفست — التشيك ليست بيقرا البنود التمانية منه"],
                      fix="ضيف platform_files في manifest.json بالمفاتيح: " +
                          " · ".join(k for k, _t, _k, _d in PACKAGE_ITEMS))

    by_name = {str(f.get("path", "")): (f.get("sha256") or "").strip().lower()
               for f in (manifest.get("files") or [])}

    for key, title, want_kind, sizes in PACKAGE_ITEMS:
        rel = pf.get(key)
        if not rel:
            ok = False
            details.append(f"{title}: مش معلن في platform_files — البند الناقص: {title}")
            continue
        path = (pkg / rel).resolve()
        if not path.exists():
            ok = False
            details.append(f"{title}: الملف مش موجود في الباقة ({rel}) — البند الناقص: {title}")
            continue
        try:
            w, h, kind = _media_size(path)
        except Exception as exc:
            ok = False
            details.append(f"{title}: الملف مش مقروء ({rel}: {exc})")
            continue
        if want_kind == "video" and kind != "video":
            ok = False
            details.append(f"{title}: المفروض فيديو وطلع {kind} ({rel})")
            continue
        if (w, h) not in sizes:
            ok = False
            details.append(f"{title}: المقاس {to_int_ar(w)}×{to_int_ar(h)} — المطلوب " +
                           " أو ".join(f"{to_int_ar(a)}×{to_int_ar(b)}" for a, b in sizes))
            continue
        sha = by_name.get(rel)
        if sha is None:
            ok = False
            details.append(f"{title}: {rel} مش معلن في manifest.files — مفيش بصمة ولا تغطية توقيع")
            continue
        if sha != sha256_file(path):
            ok = False
            details.append(f"{title}: بصمة {rel} في manifest.files مش مطابقة للملف")
            continue
        details.append(f"{title}: {rel} · {to_int_ar(w)}×{to_int_ar(h)} · معلن وبصمته مطابقة ✓")

    if ok:
        details.append(f"كل بنود التشيك ليست ({to_int_ar(len(PACKAGE_ITEMS))}) موجودة بالمقاس الصح ✓")

    return Result("items", "تشيك ليست الباقة (٨ بنود)", ok, details,
                  fix="البند الناقص مكتوب بالاسم فوق — كمّله (وجود + مقاس + إعلان في manifest.files "
                      "ببصمة مطابقة) قبل التسليم")


def check_cover(pkg, manifest, opts):
    """غلاف يوتيوب ١٢٨٠×٧٢٠ — بند إجباري في أي باقة فيها فيديو (قرار Main ٢٨ ديسمبر ٦:٠١ م)."""
    from PIL import Image

    details = []
    ok = True

    has_video = any(str(f.get("kind", "")).lower() == "video"
                    for f in (manifest.get("files") or []))
    if not has_video:
        return Result("cover", "غلاف يوتيوب ١٢٨٠×٧٢٠", True,
                      ["الباقة مفيهاش فيديو — فحص الغلاف مش منطبق"], fatal=False)

    declared = ((manifest.get("visuals") or {}).get("yt_cover") or {})
    rel = declared.get("file_16x9")
    cand = None
    if rel:
        cand = (pkg / rel).resolve()
        if not cand.exists():
            ok = False
            details.append(f"الغلاف المعلن في visuals.yt_cover.file_16x9 مش موجود: {rel}")
            cand = None
    if cand is None:
        found = sorted(pkg.glob("yt_cover_*.png")) or sorted(pkg.glob("*yt*cover*.png"))
        pref = [f for f in found if "1280" in f.name] or found
        if pref:
            cand = pref[0]
            if not rel:
                details.append(f"الغلاف مش معلن في visuals.yt_cover — اتلقط من الفولدر: {cand.name}")

    if cand is None:
        return Result("cover", "غلاف يوتيوب ١٢٨٠×٧٢٠", False,
                      ["مفيش غلاف يوتيوب في الباقة — كل باقة يومية فيها فيديو لازم غلاف ١٢٨٠×٧٢٠"],
                      fix="اعمل الغلاف على القالب المعتمد (mk_cover_*.py) بمحتوى اليوم وعدّاده، "
                          "وحطّه في الباقة وأعلنه في manifest.files + visuals.yt_cover.file_16x9")

    try:
        with Image.open(cand) as im:
            w, h = im.size
    except Exception as exc:
        return Result("cover", "غلاف يوتيوب ١٢٨٠×٧٢٠", False,
                      [f"الغلاف مش مقروء: {cand.name} ({exc})"])

    if (w, h) != (1280, 720):
        ok = False
        details.append(f"{cand.name}: المقاس {to_int_ar(w)}×{to_int_ar(h)} — المطلوب ١٢٨٠×٧٢٠")
    else:
        details.append(f"{cand.name}: ١٢٨٠×٧٢٠ ✓")

    files = {str(f.get("path")): str(f.get("sha256", "")).lower()
             for f in (manifest.get("files") or [])}
    got = sha256_file(cand)
    if cand.name not in files:
        ok = False
        details.append(f"{cand.name} مش معلن في manifest.files — من غيره مفيش بصمة ولا تغطية توقيع")
    elif files[cand.name] != got:
        ok = False
        details.append(f"{cand.name}: بصمته في manifest.files مش مطابقة للملف")
    else:
        details.append(f"{cand.name}: معلن في manifest.files وبصمته مطابقة ✓")

    if ok:
        details.append("غلاف اليوم موجود بالمقاس الصح ومعلن ✓")

    return Result("cover", "غلاف يوتيوب ١٢٨٠×٧٢٠", ok, details,
                  fix="غلاف ١٢٨٠×٧٢٠ على القالب المعتمد بمحتوى اليوم، معلن في manifest.files "
                      "ومغطّى بتوقيع المراجع")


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
    import math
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
    base = datetime(y, mo, d, tzinfo=timezone.utc)
    return base + timedelta(hours=dd)


def expected_counter_days(publish_at):
    """نفس قاعدة countdown-core.js: يوم القاهرة، ولو عدّى مغربها يزوّد يوم، ثم يطرح من ٧ فبراير ٢٠٢٧."""
    from datetime import date
    cairo = publish_at.astimezone(CAIRO)
    maghrib = cairo_sunset(cairo.year, cairo.month, cairo.day)
    day_index = (date(cairo.year, cairo.month, cairo.day) - date(1970, 1, 1)).days
    if maghrib is not None and cairo >= maghrib:
        day_index += 1
    target_index = (date(2027, 2, 7) - date(1970, 1, 1)).days
    return max(0, target_index - day_index)


def expected_counter_days(publish_at):
    """نفس قاعدة الموقع: الأيام الكاملة الباقية لغروب ٧ فبراير ٢٠٢٧ بتوقيت القاهرة."""
    delta = COUNTER_TARGET - publish_at
    return int(math.floor(delta.total_seconds() / 86400))


def minutes_to_flip(publish_at):
    """كام دقيقة بين لحظة النشر وأقرب لحظة قلب للعدّاد (كل ٢٤ ساعة من نقطة الصفر)."""
    delta = (COUNTER_TARGET - publish_at).total_seconds()
    rem = delta % 86400
    return min(rem, 86400 - rem) / 60.0




# ---------------------------------------------------------------- سرعة الصوت (pace)

def measure_pace(media_path, noise="-35dB", min_sil=0.35):
    """بيقيس كلام/سكوت من مسار الصوت: المدة، عدد الوقفات، متوسط الوقفة، زمن الكلام."""
    path = str(media_path)
    code, out, err = run([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=duration", "-of", "csv=p=0", path,
    ])
    try:
        dur = float(out.strip().splitlines()[0])
    except Exception:
        raise RuntimeError(f"مفيش مسار صوت في {path}")

    code, out, err = run([
        "ffmpeg", "-hide_banner", "-i", path,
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
    silences = []
    for i, st in enumerate(starts):
        en = ends[i] if i < len(ends) else dur
        silences.append(max(0.0, min(en, dur) - st))

    total_sil = sum(silences)
    speech = max(0.01, dur - total_sil)

    internal = []
    for i, st in enumerate(starts):
        en = ends[i] if i < len(ends) else dur
        if st <= 0.05 or en >= dur - 0.05:
            continue
        internal.append(max(0.0, en - st))

    code, vout, verr = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "volumedetect", "-f", "null", "-"])
    bed = None
    for line in verr.splitlines():
        if "mean_volume:" in line:
            try:
                bed = float(line.split("mean_volume:")[1].split()[0])
            except Exception:
                pass

    return {
        "bed_mean_db": bed,
        "duration": round(dur, 2),
        "speech": round(speech, 2),
        "silence_total": round(total_sil, 2),
        "pauses": len(internal),
        "avg_pause": round(sum(internal) / len(internal), 2) if internal else 0.0,
        "longest_pause": round(max(internal), 2) if internal else 0.0,
    }


def load_pace_reference(pkg, opts):
    for cand in (getattr(opts, "pace_reference", None), pkg / "pace_reference.json",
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


def check_pace(pkg, manifest, opts):
    """السرعة: كلمات/ثانية ومتوسط الوقفة مقابل مرجع الريلز المعتمدة."""
    details = []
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

    wav = voice.get("wav")
    if wav:
        media = (pkg / wav).resolve()
    else:
        videos = [f for f in manifest.get("files", []) if f.get("kind") == "video"]
        if not videos:
            return Result("pace", "سرعة الصوت مقابل المرجع", False,
                          ["مفيش فيديو ولا wav أقيس منه السرعة"], fatal=False)
        media = (pkg / videos[0]["path"]).resolve()

    if not media.exists():
        return Result("pace", "سرعة الصوت مقابل المرجع", False, [f"الملف مش موجود: {media}"])

    ref_early, _ = load_pace_reference(pkg, opts)
    noise = (ref_early or {}).get("noise") or opts.pace_noise
    min_sil = (ref_early or {}).get("min_silence") or opts.pace_min_sil
    m = measure_pace(media, noise=noise, min_sil=min_sil)
    words = len([w for w in re.split(r"\s+", script) if w.strip()])
    wps = round(words / m["speech"], 2) if m["speech"] else 0.0

    details.append(
        f"المقاس: {to_int_ar(words)} كلمة في {to_int_ar(m['speech'])} ثانية كلام "
        f"= {to_int_ar(wps)} كلمة/ثانية"
    )
    wps_total = round(words / m["duration"], 2) if m["duration"] else 0.0
    details.append(
        f"ومقياس تاني مش متأثر بالخلفية: {to_int_ar(wps_total)} كلمة/ثانية على مدة الفيديو كلها "
        f"({to_int_ar(m['duration'])} ث)"
    )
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

    if not (wmin <= wps <= wmax):
        ok = False
        direction = "أسرع" if wps > wmax else "أبطأ"
        details.append(
            f"السرعة {direction} من المرجع: {to_int_ar(wps)} كلمة/ثانية، "
            f"والمرجع {to_int_ar(wmin)}–{to_int_ar(wmax)} (المصدر: {src})"
        )
    else:
        details.append(f"السرعة داخل المرجع {to_int_ar(wmin)}–{to_int_ar(wmax)} ✓")

    if m["pauses"] < 2:
        details.append("وقفات أقل من ٢ — السرعة اتقاست، ومتوسط الوقفة مش كفاية للحكم")
    elif not (pmin <= m["avg_pause"] <= pmax):
        ok = False
        details.append(
            f"متوسط الوقفة {to_int_ar(m['avg_pause'])} ث برّه المرجع {to_int_ar(pmin)}–{to_int_ar(pmax)} ث (المصدر: {src})"
        )

    return Result("pace", "سرعة الصوت مقابل المرجع", ok, details,
                  fix="أعد ضبط الفويس لحد ما يدخل في مرجع السرعة، وسجّل توقيع النطق الجديد")


# ---------------------------------------------------------------- التشغيل

def main(argv=None):
    ap = argparse.ArgumentParser(description="بوابة تسليم الباقة — بتمنع التسليم لو أي فحص وقع")
    ap.add_argument("--package", required=True, help="مجلد الباقة (فيه manifest.json)")
    ap.add_argument("--manifest", default="manifest.json", help="اسم ملف الـmanifest")
    ap.add_argument("--log", default="docs/ERROR-LOG.md", help="مسار docs/ERROR-LOG.md لحساب التغطية")
    ap.add_argument("--min-coverage", type=int, default=0, help="أقل نسبة تغطية مقبولة في السجل")
    ap.add_argument("--fps", type=float, default=2.0, help="كام فريم في الثانية لفحص اللوجو")
    ap.add_argument("--follow-word", default="تابعونا", help="الكلمة الإلزامية في الكابشن")
    ap.add_argument("--pace-reference", default=None,
                    help="ملف مرجع السرعة (JSON) — الافتراضي pace_reference.json جنب الباقة أو البوابة")
    ap.add_argument("--pace-noise", default="-35dB", help="حد السكوت في قياس السرعة")
    ap.add_argument("--pace-min-sil", type=float, default=0.35, help="أقل مدة تتcount كوقفة (ث)")
    ap.add_argument("--sync-max-lead", type=float, default=1.2, help="أقصى تأخير مسموح بين بداية الكارت وبداية الجملة (ث)")
    ap.add_argument("--sync-cross-tolerance", type=float, default=0.35, help="سماحية تعدّي الجملة على قطع الكارت (ث)")
    ap.add_argument("--now", default=None,
                    help="وقت 'دلوقتي' للاختبار (ISO) — الافتراضي ساعة الجهاز")
    ap.add_argument("--json", action="store_true", help="مخرج JSON")
    opts = ap.parse_args(argv)

    global NOW
    NOW = parse_dt(opts.now) or datetime.now(CAIRO)

    pkg = Path(opts.package).resolve()
    mpath = pkg / opts.manifest
    if not mpath.exists():
        log(f"مفيش manifest: {mpath}")
        return EXIT_USAGE

    manifest = json.loads(mpath.read_text(encoding="utf-8"))
    cap_rel = manifest.get("caption_file") or "caption.txt"
    cpath = pkg / cap_rel
    if not cpath.exists():
        log(f"مفيش كابشن: {cpath}")
        return EXIT_USAGE
    caption = cpath.read_text(encoding="utf-8")

    results = [
        check_files(pkg, manifest),
        check_script_rules(pkg, manifest, opts),
        check_numbers(pkg, manifest, caption),
        check_dates(pkg, manifest, caption),
        check_logo(pkg, manifest, opts),
        check_audio(pkg, manifest, opts),
        check_caption(pkg, manifest, caption, opts),
        check_pace(pkg, manifest, opts),
        check_sync(pkg, manifest, opts),
        check_signoff(pkg, manifest, caption),
        check_voicesign(pkg, manifest),
        check_cover(pkg, manifest, opts),
        check_package_items(pkg, manifest, opts),
    ]
    log_res, log_data = check_errorlog(opts.log, opts.min_coverage)
    results.append(log_res)

    failed = [r for r in results if not r.ok and r.fatal]
    verdict = "FAIL" if failed else "PASS"

    if opts.json:
        out = {
            "verdict": verdict,
            "package": str(pkg),
            "checked_at": (NOW or datetime.now(CAIRO)).isoformat(timespec="seconds"),
            "results": [r.as_dict() for r in results],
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
