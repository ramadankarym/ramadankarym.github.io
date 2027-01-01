# -*- coding: utf-8 -*-
"""سجل النص اللي بيترسم فعلاً على الأصل.

كل مولّد بيسجّل كل سطر بيرسمه (من نفس الدالة اللي بترسم)، وبيكتب الملف
`drawn_*.json`. البوابة بتقارن `manifest.screen_text` بالملف ده، فأي سطر
مكتوب في المانيفست ومش على الأصل = FAIL، وأي سطر على الأصل ومش في
المانيفست = FAIL.
"""

DRAWN = {}


def note(asset, text):
    text = " ".join(str(text).split())
    if not text:
        return
    bucket = DRAWN.setdefault(asset, [])
    if text not in bucket:
        bucket.append(text)


def dump(path):
    import json
    with open(path, "w", encoding="utf-8") as f:
        json.dump(DRAWN, f, ensure_ascii=False, indent=2)
    print("drawn_text:", path, {k: len(v) for k, v in DRAWN.items()})
