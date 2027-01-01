# -*- coding: utf-8 -*-
"""بلوك لينكات التواصل اللي آخر كل كابشن — مصدر واحد.

قاعدة حمادة (١ يناير ٢٠٢٧ · ٤:١٨ م): «المدونه ليها دور في وسط لينكات التواصل»
والرابط https://ramadankareem2027.blogspot.com/ — **في وسط اللستة مش في الآخر**.

كل كابشن بياخد البلوك من هنا، فإضافة لينك أو تغيير ترتيبه بتحصل في مكان واحد.
(`reel/rules/copy_rules.md` بيقول من ١٨ ديسمبر إن المصدر هو link_block.py —
الملف ده هو اللي كان مكتوب ومكانش موجود.)

الاستخدام:
  python3 tools/caption/link_block.py                 # بلوك فيسبوك/جروب/تيك توك
  python3 tools/caption/link_block.py --kind instagram
  python3 tools/caption/link_block.py --kind whatsapp
  python3 tools/caption/link_block.py --self-test
"""
import sys

SITE = "https://ramadankarym.github.io/"
YOUTUBE = "https://www.youtube.com/@ramadankareem_eg"
PAGE = "https://www.facebook.com/RamadanKarym1448"
GROUP = "https://www.facebook.com/groups/ramadankarem1"
COMMUNITY = "https://chat.whatsapp.com/BnFgo6SITL71IDhUFScol3"
TELEGRAM = "https://t.me/ramadankarym_eg"
TIKTOK = "https://www.tiktok.com/@ramadankarym"
INSTAGRAM = "https://www.instagram.com/ramadankarym2027/"
BLOG = "https://ramadankareem2027.blogspot.com/"

# الترتيب هو القاعدة: المدونة بعد المجموعة وقبل المجتمعات — وسط اللستة.
FULL = [
    ("🔗", None, SITE),
    ("▶️", "يوتيوب", YOUTUBE),
    ("📘", "الصفحة", PAGE),
    ("👥", "المجموعة", GROUP),
    ("📖", "المدونة", BLOG),
    ("💬", "مجتمع واتساب", COMMUNITY),
    ("🎵", "تيك توك", TIKTOK),
    ("📸", "إنستجرام", INSTAGRAM),
]

# إنستجرام: الموقع ويوتيوب بس (قاعدة ١٨ ديسمبر) — والمدونة بتدخل بينهم،
# فبتفضل في وسط اللستة اللي إنستجرام شايفها مش آخرها.
INSTAGRAM_BLOCK = [
    ("🔗", None, SITE),
    ("📖", "المدونة", BLOG),
    ("▶️", "يوتيوب", YOUTUBE),
]

# كابشن قناة واتساب: لينك واحد بس (لينك الموقع) — قاعدة ١٨ ديسمبر، والمدونة
# مش بتتحط فيه عشان مايبقاش فيه أكتر من لينك.
WHATSAPP_BLOCK = [
    ("🔗", None, SITE),
]

BLOCKS = {
    "facebook": FULL,
    "group": FULL,
    "tiktok": FULL,
    "youtube": FULL,
    "instagram": INSTAGRAM_BLOCK,
    "whatsapp": WHATSAPP_BLOCK,
}


def lines(kind="facebook"):
    rows = BLOCKS.get(kind, FULL)
    out = []
    for icon, label, url in rows:
        out.append(f"{icon} {label}: {url}" if label else f"{icon} {url}")
    return out


def block(kind="facebook", telegram_join=True):
    """البلوك كنص جاهز للصق. سطر المجتمعات في فيسبوك/جروب/تيك توك فيه تليجرام جنبه."""
    rows = list(BLOCKS.get(kind, FULL))
    out = []
    for icon, label, url in rows:
        if label == "مجتمع واتساب" and telegram_join and kind in ("facebook", "group", "tiktok", "youtube"):
            out.append(f"{icon} {label}: {url} · ✈️ تليجرام: {TELEGRAM}")
            continue
        out.append(f"{icon} {label}: {url}" if label else f"{icon} {url}")
    return "\n".join(out)


def _self_test():
    ok = True
    def check(cond, name, extra=""):
        nonlocal ok
        print(("✓ " if cond else "✗ ") + name + ("" if cond else f" — {extra}"))
        if not cond:
            ok = False

    full = lines("facebook")
    check(BLOG in block("facebook"), "المدونة موجودة في بلوك فيسبوك")
    idx = [i for i, l in enumerate(full) if BLOG in l][0]
    check(0 < idx < len(full) - 1, "المدونة في وسط اللستة مش في الآخر", f"ترتيبها {idx + 1} من {len(full)}")
    check(any("المجموعة" in l for l in full[:idx]) and any("إنستجرام" in l for l in full[idx:]),
          "قبلها حاجة وبعدها حاجة (وسط حقيقي)")
    check("تليجرام" in block("facebook") and "تليجرام" not in block("instagram"), "تليجرام جنب سطر المجتمعات في البلوك الكامل، ومش في إنستجرام")
    ig = lines("instagram")
    check(BLOG in block("instagram") and "الصفحة" not in block("instagram") and ig[-1].find(BLOG) == -1,
          "إنستجرام: المدونة موجودة ولسه من غير لينكات فيسبوك")
    check(block("whatsapp").count("http") == 1, "كابشن واتساب: لينك واحد بس زي القاعدة")
    check(block("facebook").count("\n") == len(full) - 1, "عدد سطور البلوك ثابت")
    print("كل الاختبارات عدّت" if ok else "فيه اختبار فشل")
    return 0 if ok else 1


if __name__ == "__main__":
    args = sys.argv[1:]
    if "--self-test" in args:
        sys.exit(_self_test())
    kind = args[args.index("--kind") + 1] if "--kind" in args else "facebook"
    print(block(kind))
