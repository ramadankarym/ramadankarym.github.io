# الخطوط — Fonts

كل خط مستخدم في القوالب موجود هنا بملف رخصته الأصلي كما نشره المشروع.
All fonts used by the templates live here, each with its licence file exactly as published by its project.

| Family | Used for | Files | Licence | Source |
|---|---|---|---|---|
| Lalezar | **the brand wordmark «رمضان كريم»** in every template, fixed across all variants | `fonts/Lalezar/Lalezar-Regular.ttf` | SIL Open Font License 1.1 — `fonts/Lalezar/OFL.txt` | https://github.com/google/fonts/tree/main/ofl/lalezar |
| Amiri | Quran text, ayah lines, headline option | `fonts/Amiri/Amiri-Bold.ttf`, `Amiri-Regular.ttf` | SIL Open Font License 1.1 — `fonts/Amiri/OFL.txt` | https://github.com/aliftype/amiri |
| Tajawal | UI text, footer, credits | `fonts/Tajawal/Tajawal-Bold.ttf`, `Tajawal-Regular.ttf`, `Tajawal-ExtraBold.ttf` | SIL Open Font License 1.1 — `fonts/Tajawal/OFL.txt` | https://github.com/google/fonts/tree/main/ofl/tajawal |
| Cairo | Option A — modern geometric | `fonts/Cairo/Cairo-Variable.ttf` | SIL Open Font License 1.1 — `fonts/Cairo/OFL.txt` | https://github.com/Gue3bara/Cairo |
| Noto Naskh Arabic | Option B — clean Naskh | `fonts/NotoNaskhArabic/NotoNaskhArabic-Variable.ttf` | SIL Open Font License 1.1 — `fonts/NotoNaskhArabic/OFL.txt` | https://github.com/notofonts/arabic |
| Rakkas | Option C — Ruqaa calligraphic | `fonts/Rakkas/Rakkas-Regular.ttf` | SIL Open Font License 1.1 — `fonts/Rakkas/OFL.txt` | https://github.com/google/fonts/tree/main/ofl/rakkas |
| El Messiri | Episode 1 closing card headline, template headline option (weight 700) | `fonts/ElMessiri/ElMessiri-Variable.ttf` | SIL Open Font License 1.1 — `fonts/ElMessiri/OFL.txt` | https://github.com/Gue3bara/El-Messiri |
| Plus Jakarta Sans | نص النسخة الإندونيسية (`/id/`) بالحروف اللاتينية | `fonts/plusjakartasans/plus-jakarta-sans-latin.woff2` (متغير 200–800، subset لاتيني) | SIL Open Font License 1.1 — `fonts/plusjakartasans/OFL.txt` | https://github.com/tokotype/PlusJakartaSans |
| Golos Text | نص النسخة الروسية (`/ru/`) بالحروف الكيريلية واللاتينية | `fonts/golos-text/cyrillic.woff2`, `fonts/golos-text/latin.woff2` (متغير 400–700) | SIL Open Font License 1.1 — `fonts/golos-text/OFL.txt` | https://github.com/google/fonts/tree/main/ofl/golostext |
| Prata | عناوين النسخة الروسية (`/ru/`) | `fonts/prata/cyrillic.woff2`, `fonts/prata/latin.woff2` (وزن 400) | SIL Open Font License 1.1 — `fonts/prata/OFL.txt` | https://github.com/google/fonts/tree/main/ofl/prata |

## ما تسمح به الرخصة — what OFL 1.1 allows here

- الاستخدام التجاري، والتضمين في الفيديو والصور، والاستضافة داخل الريبو: مسموح.
- Commercial use, embedding in video and images, and self-hosting in this repo: allowed.
- التعديل مسموح بشرط عدم استخدام الاسم المحجوز للخط في النسخة المعدلة (Reserved Font Name).
- Modification is allowed, but a modified version must not use the font's Reserved Font Name.
- لا يجوز بيع الخطوط منفردة.
- The fonts themselves may not be sold on their own.
- نص الرخصة الكامل في ملف `OFL.txt` بجوار كل خط، وهو النص المنشور من المشروع نفسه ولا يجوز حذفه عند التوزيع.
- The full licence text sits next to each font in `OFL.txt`, unmodified; it must travel with the font when redistributed.

## خطوط لم تُستخدم — not used

- Aref Ruqaa: رخصته OFL وتسمح بالاستخدام، لكنه لم يُدرج لأن تشكيل الحروف العربية لم يخرج سليماً في أداة الرسم عندنا (كلمة «الطيبة» تخرج ناقصة حرف الباء). لا يُستخدم حتى تُحل المشكلة.
- Aref Ruqaa was dropped: its licence is fine, but it did not shape Arabic correctly in our renderer (the word «الطيبة» lost its ب). Not used unless that is fixed.
