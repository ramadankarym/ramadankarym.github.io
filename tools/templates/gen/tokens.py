"""Brand tokens for the «رمضان كريم» template system.

One source of truth for colour, type and scale. Everything a family draws is
expressed in `u` (1/100 of the canvas short side), so a design keeps the same
proportions at every size.

Pillow only. No network, no other dependencies.
"""
import os
from functools import lru_cache

from PIL import ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TPL = os.path.dirname(HERE)                 # tools/templates
ROOT = os.path.dirname(os.path.dirname(TPL))  # repo root
FONT_DIR = os.path.join(ROOT, 'fonts')
ASSET_DIR = os.path.join(TPL, 'assets')

# The owner's original drawing, used exactly as drawn: brass cannon and wheels
# outside the gold ring, never cropped, never recoloured (AGENTS.md).
LOGO = os.path.join(ROOT, '3-logo-full-640.webp')

# --- brand colours (AGENTS.md) ---------------------------------------------
NIGHT = (7, 27, 23)        # #071b17
INK = (4, 18, 14)          # #04120e
INK_2 = (6, 26, 21)
EMERALD = (14, 58, 44)     # #0e3a2c
EMERALD_2 = (9, 44, 34)
GOLD = (228, 199, 131)     # #e4c783
GOLD_SOFT = (245, 222, 176)  # #f5deb0
GOLD_BRIGHT = (242, 203, 109)  # #f2cb6d
GOLD_DEEP = (192, 143, 52)   # #c08f34
GOLD_DARK = (138, 99, 32)    # #8a6320
CREAM = (255, 249, 233)    # #fff9e9
MIST = (157, 179, 165)     # muted green-grey for secondary text


# --- colour axis ------------------------------------------------------------
# Four ways to say the same two colours. No second accent, ever.
PALETTES = {
    'classic': dict(
        name='كلاسيك', name_en='classic',
        bg_top=INK, bg_mid=EMERALD, bg_bot=(5, 21, 16),
        gold_top=GOLD_SOFT, gold_mid=GOLD, gold_bot=GOLD_DEEP,
        line=GOLD, line_a=64, text=CREAM, mute=MIST,
        glow=(255, 214, 140), glow_a=0.42, panel=EMERALD_2, panel_a=0.0,
    ),
    'bright': dict(
        name='مضيء', name_en='bright',
        bg_top=(3, 15, 12), bg_mid=(11, 51, 39), bg_bot=(2, 12, 9),
        gold_top=(255, 240, 200), gold_mid=GOLD_BRIGHT, gold_bot=(176, 124, 40),
        line=GOLD_BRIGHT, line_a=72, text=CREAM, mute=(168, 188, 175),
        glow=(255, 226, 150), glow_a=0.55, panel=(8, 40, 31), panel_a=0.0,
    ),
    'soft': dict(
        name='ناعم', name_en='soft',
        bg_top=(10, 36, 28), bg_mid=(18, 66, 50), bg_bot=(7, 27, 21),
        gold_top=CREAM, gold_mid=GOLD_SOFT, gold_bot=GOLD,
        line=GOLD_SOFT, line_a=58, text=CREAM, mute=(184, 200, 189),
        glow=(255, 238, 196), glow_a=0.34, panel=(12, 50, 38), panel_a=0.0,
    ),
    'noir': dict(
        name='ليلي', name_en='noir',
        bg_top=(3, 11, 9), bg_mid=(7, 27, 23), bg_bot=(2, 8, 6),
        gold_top=(240, 214, 158), gold_mid=(216, 180, 106), gold_bot=(150, 108, 38),
        line=(216, 180, 106), line_a=76, text=(245, 236, 214), mute=(146, 166, 154),
        glow=(240, 200, 130), glow_a=0.40, panel=(5, 20, 16), panel_a=0.0,
    ),
}

# --- type axis --------------------------------------------------------------
# Family files resolve to (path, variation axis). Rakkas is deliberately absent:
# its Arabic shaping collides in our renderer (see FONTS.md).
FONTS = {
    'amiri': ('Amiri/Amiri-Bold.ttf', None),
    'amiri_reg': ('Amiri/Amiri-Regular.ttf', None),
    'cairo': ('Cairo/Cairo-Variable.ttf', 700),
    'cairo_b': ('Cairo/Cairo-Variable.ttf', 800),
    'cairo_xb': ('Cairo/Cairo-Variable.ttf', 900),
    'elmessiri': ('ElMessiri/ElMessiri-Variable.ttf', 700),
    'tajawal': ('Tajawal/Tajawal-Bold.ttf', None),
    'tajawal_xb': ('Tajawal/Tajawal-ExtraBold.ttf', None),
    'tajawal_reg': ('Tajawal/Tajawal-Regular.ttf', None),
    'naskh': ('NotoNaskhArabic/NotoNaskhArabic-Variable.ttf', 700),
    'lalezar': ('Lalezar/Lalezar-Regular.ttf', None),
}

TYPESETS = {
    'display': dict(name='العرض', name_en='display',
                    head='elmessiri', counter='cairo_xb', body='tajawal',
                    eyebrow='tajawal', brand='lalezar'),
    'modern': dict(name='حديث', name_en='modern',
                   head='cairo_b', counter='cairo_xb', body='tajawal',
                   eyebrow='tajawal', brand='lalezar'),
    'serif': dict(name='مخطوط', name_en='serif',
                  head='amiri', counter='cairo_xb', body='tajawal',
                  eyebrow='tajawal', brand='lalezar'),
    'naskh': dict(name='نسخ', name_en='naskh',
                  head='naskh', counter='cairo_xb', body='tajawal_reg',
                  eyebrow='tajawal', brand='lalezar'),
}


@lru_cache(maxsize=256)
def font(key, size):
    rel, axis = FONTS[key]
    path = os.path.join(FONT_DIR, rel)
    ft = ImageFont.truetype(path, max(6, int(round(size))))
    if axis:
        try:
            ft.set_variation_by_axes([axis])
        except Exception:
            pass
    return ft


# --- type scale -------------------------------------------------------------
# Role sizes in `u`, per composition mode. One design, six media: the ratio
# between roles stays the same, the absolute scale follows the canvas.
SCALE = {
    'tall': dict(logo=12.0, brand=5.4, eyebrow=2.7, headline=10.0, sub=3.8,
                 counter=28.0, unit=6.0, cta=3.6, url=3.1, credit=2.2,
                 services=3.2),
    'portrait': dict(logo=12.0, brand=4.9, eyebrow=2.5, headline=8.6, sub=3.4,
                     counter=20.0, unit=5.2, cta=3.2, url=2.9, credit=2.1,
                     services=3.1),
    'square': dict(logo=12.0, brand=4.6, eyebrow=2.4, headline=8.2, sub=3.2,
                   counter=18.0, unit=5.0, cta=3.0, url=2.8, credit=2.0,
                   services=3.0),
    'wide': dict(logo=12.0, brand=5.4, eyebrow=3.0, headline=11.0, sub=3.6,
                 counter=16.0, unit=5.0, cta=3.0, url=3.1, credit=2.2,
                 services=3.0),
    'cover': dict(logo=12.0, brand=5.0, eyebrow=2.6, headline=9.4, sub=3.8,
                  counter=14.0, unit=4.8, cta=2.9, url=3.0, credit=1.9,
                  services=3.5),
    'strip': dict(logo=12.0, brand=9.0, eyebrow=2.0, headline=12.5, sub=2.7,
                  counter=17.0, unit=4.4, cta=2.4, url=5.2, credit=1.7,
                  services=2.4),
    'thumb': dict(logo=12.0, brand=5.2, eyebrow=3.0, headline=15.0, sub=3.6,
                  counter=19.0, unit=5.4, cta=3.2, url=3.0, credit=2.0,
                  services=3.0),
    'banner': dict(logo=12.0, brand=5.0, eyebrow=2.6, headline=7.6, sub=4.0,
                   counter=10.0, unit=4.0, cta=2.7, url=3.2, credit=1.8,
                   services=3.2),
}

# corner radius / hairline weights, in `u`
RADIUS = dict(pill=3.2, panel=2.4, chip=2.4)
HAIR = dict(fine=0.16, mid=0.26, frame=0.30)
