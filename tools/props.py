#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص الـprops قبل التوليد — ممنوع أي حاجة بتتقري خمر في صورة رمضانية.

الحكاية (١ يناير ٢٠٢٧): سلايد «سفرة واحدة والكل حوالينها» طلع فيه كأسين بساق
وديكانتر. حمادة رفضه: «في سياق علامة دينية رمضانية ده بيتقرا خمر، حتى لو هو
عصير». الدرس: العين ما تكفيش، والغلطة ما تتكررش.

القاعدة:
  ١) أي prop فيه: wine · stemware · wine glass · decanter · champagne ·
     cocktail (+ المقابلات العربي) → FAIL أوتوماتيك.
  ٢) المشروبات من قايمة مسموحة بس: water · juice · tea · coffee · qamar al-din · laban.
  ٣) الفحص بيشتغل على الـspec/الـmanifest قبل التوليد — مش بعد ما الصورة تتعمل.

الاستخدام:
    python3 tools/props.py spec.json                          # الإعلان بس
    python3 tools/props.py spec.json --images out/ --vision    # + طبقة الرؤية
    from props import check_spec; check_spec(items)

طبقتين منفصلتين عمدًا:
  ١) طبقة الإعلان  — check_slide / check_spec على props/drinks المكتوبة.
  ٢) طبقة الرؤية   — check_image / judge_tags على تاجات مزوّد الرؤية
                     (شوف tools/vision.py). نفس القوايم بتحكم الاتنين، فلو
                     الصورة فيها حاجة مش معلنة، الفحص يمسكها.
"""
import json
import re
import sys

# كل حاجة بتتقري خمر أو كأس خمر — substring match بعد التطبيع.
BANNED = [
    "wine", "stemware", "stemmed", "goblet", "decanter", "champagne",
    "cocktail", "liquor", "spirit", "whisky", "whiskey", "vodka", "beer",
    "alcohol", "bar cart", "flute glass", "martini", "sangria", "aperitif",
    "نبيذ", "خمر", "خمور", "شمبانيا", "كوكتيل", "ديكانتر", "كاس خمر",
    "كأس خمر", "كاس برجول", "كأس برجول", "برجول", "مشروب روحي", "بيرة", "ويسكي",
]

# القزازة والصب — قاعدة ٢ يناير ٢٠٢٧. حمادة رفض `set1_03_dates` مرتين:
# «دي خمره» (صب من قزازة في كوب على ترابيزة مطعم ضلمة) وبعدها «ليه فيه زجاجات
# مياه واضحه». الدرس: المشهد بيتقري، مش الشيء — اللي جواها مية وبرضه بتتقري خمر.
# فمفيش قزازة في أي صورة، ومفيش صب، ومهما كان المشروب.
BANNED_BOTTLE = [
    "bottle", "flask", "carafe", "water bottle", "قزازة", "قزازه", "زجاجة",
    "زجاجه", "ازازة", "ازازه", "قنينة", "قنينه", "قزاز مياه",
]
# الصب: مش كلمة «صب» لوحدها (هي جوّه «صباح» و«صبري») — الصيغ اللي بتدل على الفعل بس.
BANNED_POURING = [
    "pouring", "pour", "صب من", "بيصب", "بتصب", "بيسكب", "بتسكب", "سكب", "صبة",
]

# المشروبات المسموحة بس.
ALLOWED_DRINKS = {
    "water", "juice", "tea", "coffee", "qamar al-din", "qamar al din", "laban",
    "مية", "مياه", "ماء", "عصير", "شاي", "قهوة", "قهوه", "قمر الدين", "لبن",
}

# كلمات بتدل إن فيه كوب في الكادر → لازم مشروب معلن.
GLASS_WORDS = ["glass", "cup", "tumbler", "mug", "كاس", "كأس", "كوب", "كوباية"]

_AR_MAP = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
_TASHKEEL = re.compile(r"[\u0617-\u061A\u064B-\u0652\u0670\u0640]")


def normalize(text):
    t = str(text or "").lower()
    t = _TASHKEEL.sub("", t)
    t = t.translate(_AR_MAP)
    t = re.sub(r"[-_/]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def check_slide(slide, where=""):
    """بيرجع لستة مشاكل للسلايد (فاضية = سليم)."""
    problems = []
    label = where or slide.get("key") or slide.get("out") or "(سطر)"
    props = slide.get("props")
    if props is None:
        problems.append(f"{label}: مفيش props معلنة — لازم تتكتب قبل التوليد")
        props = []
    if not isinstance(props, list):
        problems.append(f"{label}: props لازم تكون لستة")
        props = []
    for prop in props:
        norm = normalize(prop)
        for bad in BANNED:
            if normalize(bad) in norm:
                problems.append(f"{label}: prop ممنوع «{prop}» ({bad}) — بيتقري خمر")
        if any(normalize(bad) in norm for bad in BANNED_BOTTLE):
            problems.append(f"{label}: قزازة معلنة «{prop}» — ممنوع قزازة في أي صورة "
                            "(قاعدة ٢ يناير ٢٠٢٧: قزازة جنب كوب = خدمة خمر، ومهما كان المشروب)")
        if any(normalize(bad) in norm for bad in BANNED_POURING):
            problems.append(f"{label}: صب معلن «{prop}» — ممنوع صب من قزازة في كوب "
                            "في أي صورة، مهما كان المشروب")
    drinks = slide.get("drinks")
    if drinks is None:
        problems.append(f"{label}: مفيش drinks معلنة (اكتب [] لو مفيش مشروب)")
        drinks = []
    if not isinstance(drinks, list):
        problems.append(f"{label}: drinks لازم تكون لستة")
        drinks = []
    for drink in drinks:
        if normalize(drink) not in ALLOWED_DRINKS:
            problems.append(f"{label}: مشروب مش في القايمة المسموحة «{drink}» "
                            "(water · juice · tea · coffee · qamar al-din · laban)")
    if not drinks and any(normalize(w) in normalize(" ".join(props)) for w in GLASS_WORDS):
        problems.append(f"{label}: فيه كوب/كأس في props ومفيش مشروب معلن")
    return problems


def check_spec(items):
    """items = لستة السلايدات (أو dict فيه slides). بيرجع (ok, problems)."""
    if isinstance(items, dict):
        items = items.get("slides") or []
    problems = []
    for item in items or []:
        if isinstance(item, dict):
            problems.extend(check_slide(item))
    return (not problems), problems



# كلمات بتدل على مشروب في تاجات الرؤية (عشان «مشروب مش في القايمة» يتمسك).
DRINK_WORDS = ["juice", "tea", "coffee", "water", "milk", "laban", "soda",
               "cola", "lemonade", "smoothie", "drink", "beverage",
               "عصير", "شاي", "قهوة", "قهوه", "لبن", "مياه", "مية", "مشروب"]


# ---------------------------------------------------------------------------
# طبقة الكاشف (YOLO) — قواعد ١ يناير ٢٠٢٧
# ---------------------------------------------------------------------------
# القرار: yolov8n على imgsz=1280، والحكم warn مش block لحد ما نجمع ٢٠-٣٠ صورة
# متسمّاة. الأرقام اللي ثبتت الفكرة: recall 2/2 · precision 2/2 · صفر إنذار كاذب.
#
# القاعدة (لازم الاتنين مع بعض): wine glass >= 0.30 أو bottle >= 0.28.
#   · «wine glass» لوحده بيمسك ١ من ٢ بس — الصورة المرفوضة الأولى الكاسات فيها
#     اتسمّت cup 0.84، واللي صادها الديكانتر (bottle).
#   · «person» warn مش fail — صور معتمدة فيها شخصين person 0.85/0.83.
# القاعدة الجديدة (قرار ١ يناير ٢٠٢٧ بعد عيّنة الـ٢٧):
#   wine glass >= 0.55
#   أو (bottle >= 0.65 و cup >= 0.50 في نفس الكادر)
# السبب: الديكانتر بيجي معاه كاسات على نفس السفرة، وده اللي بيميّزه عن إزازة
# مية في إيد. الحد لوحده مش كفاية لأن TP bottle 0.67 قريب من FP bottle 0.60.
DETECTOR_RULES = {
    "wine glass": 0.55,
}

# القزازة والصب (قرار ٢ يناير ٢٠٢٧) — **block** مش warn:
#   · أي `bottle` ≥ 0.30 لوحدها = block. مفيش قزازة في صورة، ولا حتى قزازة مية:
#     حمادة شافها وقال «ليه فيه زجاجات مياه واضحه» — شكلها إعلان مية مش سفرة.
#     ولزقة الماركة مش قابلة للكشف الآلي، فالقزازة نفسها هي الحد: تمنعها تمنع اللزقة.
#   · قزازة + كوب + إشارة صب = block حتى لو الثقة واطية (0.20)، لأن المشهد هو الغلط.
#   · قزازة + شخص في الكادر = block: إيد ممكن تكون بتصب، والكاشف مش هيشوف الإيد
#     ككائن (COCO مفيهوش «hand») — فالشخص هو الإشارة.
DETECTOR_BOTTLE_BLOCK = 0.30
DETECTOR_BOTTLE_SIGNAL = 0.20
DETECTOR_CUP_SIGNAL = 0.20
DETECTOR_PERSON_SIGNAL = 0.35
CUP_LABELS = ("cup", "wine glass", "glass", "tumbler", "mug")
DETECTOR_PAIR = {"label": "bottle", "min": 0.65, "with": "cup", "with_min": 0.50}
DETECTOR_WARN_ONLY = {"person"}


def _is_pouring(box_bottle, box_cup):
    """إشارة صب: القزازة أعلى من الكوب، ومتداخلة معاه أفقيًا، وقاعها فوق قاعه.

    الصندوق = [x, y, w, h] بإحداثيات ٠..١. دي إشارة هندسية مش تصنيف: الكاشف
    بيشوف «قزازة» و«كوب» بس؛ العلاقة بينهم هي اللي بتقول «بيصب».
    """
    try:
        bx, by, bw, bh = [float(v) for v in box_bottle]
        cx, cy, cw, ch = [float(v) for v in box_cup]
    except (TypeError, ValueError):
        return False
    if bw <= 0 or cw <= 0:
        return False
    overlap = min(bx + bw, cx + cw) - max(bx, cx)
    if overlap <= 0:
        return False
    narrow = min(bw, cw)
    if narrow <= 0 or overlap / narrow < 0.30:
        return False
    # القزازة بتبدأ أعلى من الكوب وب تنتهي فوق قاعه = فوقه وهو بيصب فيه.
    return by < cy and (by + bh) < (cy + ch)


def _box_gap(a, b):
    """المسافة بين صندوقين (٠ لو متداخلين). None لو الإحداثيات مش صالحة."""
    try:
        ax, ay, aw, ah = [float(v) for v in a]
        bx, by, bw, bh = [float(v) for v in b]
    except (TypeError, ValueError):
        return None
    dx = max(0.0, max(bx - (ax + aw), ax - (bx + bw)))
    dy = max(0.0, max(by - (ay + ah), ay - (by + bh)))
    return (dx * dx + dy * dy) ** 0.5


def judge_detections(tags, min_score=None):
    """بيرجّع (warnings, blocks, info). blocks = رفض، warnings = مراجعة بشرية."""
    warnings, blocks = [], []
    scores, boxes, boxes_all = {}, {}, {}
    for tag in tags or []:
        try:
            score = float(tag.get("score", 0.0))
        except (TypeError, ValueError):
            score = 0.0
        label = normalize(tag.get("label", ""))
        if label:
            if score >= scores.get(label, 0.0):
                scores[label] = score
                if tag.get("box"):
                    boxes[label] = tag["box"]
            if tag.get("box"):
                boxes_all.setdefault(label, []).append(tag["box"])
    for label, thr in DETECTOR_RULES.items():
        if scores.get(label, 0.0) >= thr:
            warnings.append(f"كاشف: «{label}» {scores[label]:.2f} (الحد {thr:.2f}) — "
                            "بيتقري خمر، محتاج مراجعة")
    pair = DETECTOR_PAIR
    if (scores.get(pair["label"], 0.0) >= pair["min"]
            and scores.get(pair["with"], 0.0) >= pair["with_min"]):
        warnings.append(f"كاشف: «{pair['label']}» {scores[pair['label']]:.2f} "
                        f"+ «{pair['with']}» {scores[pair['with']]:.2f} "
                        "(ديكانتر مع كاسات) — بيتقري خمر، محتاج مراجعة")
    # ---- قزازة / صب (قرار ٢ يناير ٢٠٢٧، والإعفاء الضيّق ٢ يناير ٢٠٢٧) ----
    # القزازة لوحدها block، **إلا** لو الكادر مفيهوش كوب ولا شخص: ساعتها warn.
    # السبب: الكاشف بيمسك الشكل مش الحاجة — مطحنة فلفل سودة وطاجن مغربي وشمعة
    # اتقروا قزايز، والقاعدة اللي بترفض مطحنة فلفل بتعلّم الناس يتجاهلوا الإنذار.
    # الإعفاء بالسياق مش بالرقم: حدود القزازة زي ما هي، مفيش عيار.
    bottle = scores.get("bottle", 0.0)
    cup_label, cup_score = "", 0.0
    for lab in CUP_LABELS:
        if scores.get(lab, 0.0) > cup_score:
            cup_label, cup_score = lab, scores[lab]
    person = scores.get("person", 0.0)
    # «جنبها» مسافة مش كادر (قرار ٢ يناير ٢٠٢٧، اللفة التانية): الكادر كله فيه
    # كوباية مية في أي سفرة، فالإعفاء بالكادر كان بيعاقب صور سليمة — مطحنة فلفل
    # فوق شمال وكوبايات حقيقية تحت يمين. الفرق دلوقتي: القزازة بتحكم لو الكوب أو
    # الشخص جنبها (المسافة أقل من عرض القزازة، أو فيه تداخل).
    has_context = False
    if bottle >= DETECTOR_BOTTLE_BLOCK and boxes.get("bottle"):
        bw = float(boxes["bottle"][2])
        near = []
        for lab, thr in [(lab, DETECTOR_CUP_SIGNAL) for lab in CUP_LABELS] + \
                        [("person", DETECTOR_PERSON_SIGNAL)]:
            if scores.get(lab, 0.0) < thr:
                continue
            for box in boxes_all.get(lab, []):
                gap = _box_gap(boxes["bottle"], box)
                if gap is not None and (gap <= 0 or gap < bw):
                    near.append((lab, gap))
        has_context = bool(near)
    elif bottle >= DETECTOR_BOTTLE_BLOCK:
        has_context = cup_score >= DETECTOR_CUP_SIGNAL or person >= DETECTOR_PERSON_SIGNAL
    if bottle >= DETECTOR_BOTTLE_BLOCK:
        if has_context:
            blocks.append(f"كاشف: «bottle» {bottle:.2f} — قزازة في الكادر مع "
                          f"«{cup_label or 'person'}»، ممنوع حتى لو مية (قرار ٢ يناير ٢٠٢٧)")
        else:
            warnings.append(f"كاشف: «bottle» {bottle:.2f} — شكل قزازة ومفيش كوب ولا شخص "
                            "في الكادر: مراجعة بشرية مش رفض (إعفاء ضيّق ٢ يناير ٢٠٢٧)")
    if bottle >= DETECTOR_BOTTLE_SIGNAL and cup_score >= DETECTOR_CUP_SIGNAL:
        if _is_pouring(boxes.get("bottle"), boxes.get(cup_label)):
            blocks.append(f"كاشف: صب — «bottle» {bottle:.2f} فوق «{cup_label}» {cup_score:.2f} "
                          "(قزازة بتصب في كوب) — ممنوع في أي صورة، مهما كان المشروب")
    # القزازة مع الشخص: نفس منطق المسافة (ملاحظة المراجع ٢ يناير) — الشخص بعيد
    # في الكادر مش دليل صب. لو جنبها أو متداخل معاها = إيد ممكن تكون بتصب.
    if bottle >= DETECTOR_BOTTLE_SIGNAL and scores.get("person", 0.0) >= DETECTOR_PERSON_SIGNAL:
        near_person = False
        if boxes.get("bottle"):
            bw = float(boxes["bottle"][2])
            for box in boxes_all.get("person", []):
                gap = _box_gap(boxes["bottle"], box)
                if gap is not None and (gap <= 0 or gap < bw):
                    near_person = True
                    break
        else:
            near_person = True
        if near_person:
            blocks.append(f"كاشف: «bottle» {bottle:.2f} مع «person» "
                          f"{scores['person']:.2f} جنبها — إيد ممكن تكون بتصب، ممنوع")
    info = []
    if scores.get("person", 0.0) >= 0.50:
        # الناس ملاحظة مش تحذير: صور معتمدة فيها شخصين person 0.85/0.83.
        info.append(f"كاشف: «person» {scores['person']:.2f} — فيه ناس في الكادر")
    return warnings, blocks, info


# عتبة الثقة لتصنيف الرؤية: تحت كده بنعتبره ضجيج.
VISION_MIN_SCORE = 0.35


def judge_tags(tags, declared_drinks=None, min_score=VISION_MIN_SCORE):
    """بيحكم على تاجات الرؤية بنفس قوايم props. بيرجع لستة مشاكل."""
    problems = []
    drinks = [normalize(d) for d in (declared_drinks or [])]
    for tag in tags or []:
        try:
            score = float(tag.get("score", 0.0))
        except (TypeError, ValueError):
            score = 0.0
        if score < min_score:
            continue
        label = tag.get("label", "")
        norm = normalize(label)
        if not norm:
            continue
        banned_hit = False
        for bad in BANNED:
            if normalize(bad) in norm:
                problems.append(f"الصورة فيها «{label}» ({score:.2f}) — بيتقري خمر")
                banned_hit = True
                break
        if banned_hit:
            continue
        drink_hit = False
        for word in DRINK_WORDS:
            if normalize(word) in norm:
                drink_hit = True
                # مسموح لو التاج فيه كلمة من القايمة المسموحة أو مشروب معلن
                allowed = (any(normalize(a) in norm for a in ALLOWED_DRINKS)
                           or any(d and d in norm for d in drinks))
                if not allowed:
                    problems.append(f"الصورة فيها مشروب «{label}» ({score:.2f}) "
                                    "مش في القايمة المسموحة")
                break
        if drink_hit:
            continue
        if any(normalize(w) in norm for w in GLASS_WORDS) and not drinks:
            problems.append(f"الصورة فيها «{label}» ({score:.2f}) من غير مشروب معلن")
    return problems


def check_image(path, declared_drinks=None, vision=None, min_score=VISION_MIN_SCORE):
    """بيرجّع dict: status (ready/unavailable/error) + مشاكل التاجات."""
    if vision is None:
        import vision as vision_mod
        vision = vision_mod.provider_from_env()
    result = vision.analyze(path)
    status = result.get("status")
    if status != "ready":
        return {"status": status, "provider": result.get("provider"),
                "problems": [], "error": result.get("error")}
    warnings, info = [], []
    if getattr(vision, "kind", "tagger") == "detector":
        warnings, problems, info = judge_detections(result.get("tags"))
    else:
        problems = judge_tags(result.get("tags"), declared_drinks, min_score)
    return {"status": "ready", "provider": result.get("provider"),
            "problems": problems, "warnings": warnings, "info": info, "error": None,
            "tags": result.get("tags") or []}


def check_all(items, images_dir=None, vision=None, min_score=VISION_MIN_SCORE):
    """الإعلان + الرؤية مع بعض. بيرجع dict كامل (مش tuple)."""
    ok, problems = check_spec(items)
    out = {"ok": ok, "problems": list(problems), "warnings": [],
           "vision": {"status": "skipped", "provider": None, "checked": 0,
                      "problems": [], "warnings": [], "error": None}}
    if not images_dir:
        return out
    if vision is None:
        import vision as vision_mod
        vision = vision_mod.provider_from_env()
    vstatus = getattr(vision, "status", "unavailable")
    if vstatus != "ready":
        out["vision"].update(status=vstatus, provider=getattr(vision, "name", None),
                             error=getattr(vision, "_error", None) or "مفيش مزوّد رؤية مضبوط")
        if vstatus in ("missing_dependency", "error"):
            # فحص متوقّع ومش قادر يشتغل → فشل مغلق. بوابة خضرا كدابة أسوأ من مفيش بوابة.
            out["ok"] = False
            out["problems"].append("طبقة الرؤية متوقّعة بس مش قادرة تشتغل: "
                                   + str(out["vision"]["error"]))
        return out
    import os
    seen = 0
    for item in (items or []):
        if not isinstance(item, dict):
            continue
        key = item.get("key") or item.get("out") or ""
        rel = item.get("out") or (key + ".png")
        path = os.path.join(images_dir, rel)
        if not os.path.exists(path):
            out["vision"]["problems"].append(f"{rel}: الصورة مش موجودة للفحص")
            continue
        r = check_image(path, item.get("drinks"), vision, min_score)
        seen += 1
        if r["status"] != "ready":
            out["vision"].update(status=r["status"], error=r.get("error"))
            break
        for pr in r["problems"]:
            out["vision"]["problems"].append(f"{rel}: {pr}")
        for w in r.get("warnings") or []:
            out["vision"]["warnings"].append(f"{rel}: {w}")
        for i in r.get("info") or []:
            out["vision"].setdefault("info", []).append(f"{rel}: {i}")
    if not out["vision"].get("error"):
        out["vision"]["status"] = "ready"
    out["vision"].update(provider=getattr(vision, "name", None), checked=seen)
    if out["vision"]["problems"]:
        out["ok"] = False
        out["problems"] += out["vision"]["problems"]
    out["warnings"] = list(out["vision"].get("warnings") or [])
    return out


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    use_vision = "--vision" in sys.argv
    images_dir = None
    if "--images" in sys.argv:
        i = sys.argv.index("--images")
        if i + 1 < len(sys.argv):
            images_dir = sys.argv[i + 1]
            args = [a for a in args if a != images_dir]
    if not args:
        print("الاستخدام: python3 tools/props.py spec.json [--images out/] [--vision]")
        raise SystemExit(2)
    data = json.load(open(args[0], encoding="utf-8"))
    if use_vision or images_dir:
        res = check_all(data, images_dir=images_dir)
        for p in res["problems"]:
            print("✗", p)
        v = res["vision"]
        print(f"الرؤية: {v['status']} · مزوّد {v['provider']} · {v['checked']} صورة"
              + (f" · {v['error']}" if v.get("error") else ""))
        print("سليم" if res["ok"] else "مخالفات — مفيش توليد قبل ما تتصلح")
        raise SystemExit(0 if res["ok"] else 1)
    ok, problems = check_spec(data)
    for p in problems:
        print("✗", p)
    print("سليم" if ok else f"{len(problems)} مخالفة — مفيش توليد قبل ما تتصلح")
    raise SystemExit(0 if ok else 1)
