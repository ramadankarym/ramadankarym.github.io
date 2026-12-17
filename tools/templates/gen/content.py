"""Demo content for the contact sheets.

The templates are content slots; these strings are placeholders so the sheets
show a real-looking design. The counter number here is a sample, not the live
counter — nothing here is published.
"""

BASE = dict(
    brand='رمضان كريم',
    eyebrow='رمضان ١٤٤٨ هـ',
    headline='باقي على رمضان',
    counter='٥١',
    unit='يوم',
    sub='العداد وكل خدمات رمضان في مكان واحد',
    cta='اكتب رقمك في كومنت',
    url='ramadankarym.github.io',
    services=['عداد رمضان', 'كارت تهنئة', 'صانع الفيديو', 'مواقيت الصلاة'],
    credit='جميع الحقوق محفوظة رمضان كريم',
)

GROUP = {
    'feed': dict(sub='العداد وكل خدمات رمضان في مكان واحد',
                 cta='اكتب رقمك في كومنت'),
    'story': dict(sub='العداد · كارت التهنئة · صانع الفيديو',
                  cta='اسحب لفوق'),
    'link': dict(headline='عداد رمضان وكل خدماته',
                 sub='مجاني · عربي وإنجليزي · من غير تسجيل',
                 cta=''),
    'cover': dict(headline='عداد رمضان وكل خدماته',
                  sub='مجاني · عربي وإنجليزي · من غير تسجيل'),
    'strip': dict(headline='عداد رمضان وخدماته',
                  sub='مجاني · عربي وإنجليزي'),
    'video': dict(headline='باقي على رمضان',
                  sub='العداد وكل الخدمات'),
}


def for_group(group):
    c = dict(BASE)
    c.update(GROUP.get(group, {}))
    return c
