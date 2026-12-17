"""The six size families the project needs, and the eight canvases they hold.

Every canvas declares its composition mode and its safe area. Safe areas are
fractions (left, top, right, bottom) and they encode the platform's own rules:
the Facebook page cover's profile-photo block, the YouTube channel banner's
mobile/TV safe band, the YouTube thumbnail's duration badge.
"""

CANVASES = [
    dict(key='post', group='feed', label='منشور ١:١٫٢٥', label_en='feed post',
         w=1080, h=1350, mode='portrait', safe=(0.065, 0.055, 0.065, 0.045),
         where='صفحة الفيسبوك · جروب الفيسبوك · إنستجرام فيد'),
    dict(key='square', group='feed', label='مربع ١:١', label_en='square',
         w=1080, h=1080, mode='square', safe=(0.07, 0.06, 0.07, 0.05),
         where='الجروبات · واتساب'),
    dict(key='story', group='story', label='ستوري ٩:١٦', label_en='story',
         w=1080, h=1920, mode='tall', safe=(0.08, 0.055, 0.08, 0.05),
         where='ستوري · غلاف ريلز · غلاف تيك توك · يوتيوب شورت · هايلايت'),
    dict(key='og', group='link', label='كارت لينك ١٫٩١:١', label_en='link card',
         w=1200, h=630, mode='wide', safe=(0.06, 0.075, 0.06, 0.075),
         where='معاينة واتساب · تليجرام · فيسبوك (Open Graph)'),
    dict(key='cover_desktop', group='cover', label='غلاف صفحة ١٦٤٠×٨٥٦',
         label_en='page cover (desktop)',
         w=1640, h=856, mode='cover', safe=(0.255, 0.10, 0.055, 0.16),
         where='غلاف صفحة الفيسبوك — الكمبيوتر'),
    dict(key='cover_mobile', group='strip', label='غلاف موبايل ٨٢٠×٣١٢',
         label_en='page cover (mobile)',
         w=820, h=312, mode='strip', safe=(0.05, 0.06, 0.05, 0.06),
         where='غلاف صفحة الفيسبوك — الموبايل'),
    dict(key='thumb', group='video', label='ثمبنيل ١٢٨٠×٧٢٠', label_en='thumbnail',
         w=1280, h=720, mode='thumb', safe=(0.055, 0.07, 0.055, 0.11),
         where='يوتيوب · فيسبوك فيديو (مصغّرة)'),
    dict(key='banner', group='video', label='بانر ٢٠٤٨×١١٥٢', label_en='channel banner',
         w=2048, h=1152, mode='banner', safe=None,
         band=(1546, 423),
         where='بانر قناة يوتيوب (المنطقة الآمنة للموبايل والتلفزيون)'),
]

BY_KEY = {c['key']: c for c in CANVASES}

GROUPS = {
    'feed': 'منشورات الصفحة والجروب',
    'story': 'الستوري والريلز',
    'link': 'كارت اللينك',
    'cover': 'غلاف الصفحة',
    'video': 'الفيديو والبانر',
}


def unit(cv):
    """1/100 of the short side: the one measuring stick every size shares."""
    return min(cv['w'], cv['h']) / 100.0


def safe_rect(cv):
    """Safe area in pixels (l, t, r, b) for the design's content."""
    w, h = cv['w'], cv['h']
    if cv['mode'] == 'banner':
        bw, bh = cv['band']
        l = (w - bw) / 2.0
        t = (h - bh) / 2.0
        return (l, t, w - l, h - t)
    l, t, r, b = cv['safe']
    return (l * w, t * h, w - r * w, h - b * h)


def art_rect(cv):
    """Full bleed area: art may reach the edges, text may not."""
    return (0.0, 0.0, float(cv['w']), float(cv['h']))
