# لوجو رمضان كريم — ثلاثي الأبعاد: أدوات التوليد

الملفات الخمسة اللي على الموقع بتتعالج من **الملف الحي نفسه**: نفس الكانفس، نفس المقاس، ونفس مكان اللوجو جوه الكانفس. مفيش resize ومفيش re-frame بعد المعالجة، وقناة الشفافية (alpha) بتتكتب زي ما هي بالظبط، فمفيش أي بكسل من اللوجو بيتقص. الرسم (المدفع، العجلة، النجمة، الحروف) ما بيتغيرش؛ اللي بيتضاف إضاءة وظل على الحواف بس.

## ١) الملفات الخمسة

```
python3 logo-3d.py --batch /path/to/repo      # بيعدّل الملفات الخمسة في مكانها
# أو ملف واحد:
python3 logo-3d.py IN OUT --mask alpha
```

| الملف | مصدر الإضاءة (mask) |
|---|---|
| `2-logo-full-320.webp` | alpha |
| `3-logo-full-640.webp` | alpha |
| `apple-touch-logo.png` | **luminance** (الملف معتم، مفيش له حافة alpha — الخلفية خضراء) |
| `icon-logo-192.png` | alpha |
| `icon-logo-512.png` | alpha |

بيطبع سطر تحقق لكل ملف. لازم يطلع `alphaIdentical=True` في الخمسة، والأرقام قريبة من دي:

```
2-logo-full-320.webp   320x320 mask=alpha     alphaIdentical=True meanAbsRGB=9.89  p99=41.0 sha256:e66182ab08d6995d
3-logo-full-640.webp   640x640 mask=alpha     alphaIdentical=True meanAbsRGB=9.71  p99=39.0 sha256:7553038682e0a6e6
apple-touch-logo.png   180x180 mask=luminance alphaIdentical=True meanAbsRGB=11.44 p99=64.0 sha256:3b33f73c355aa442
icon-logo-192.png      192x192 mask=alpha     alphaIdentical=True meanAbsRGB=12.62 p99=65.0 sha256:901a8872296619d0
icon-logo-512.png      512x512 mask=alpha     alphaIdentical=True meanAbsRGB=12.04 p99=43.0 sha256:6aa979cab3f265ab
```

الـsha بيتطابق لو نفس إصدارات Pillow/zlib. لو مختلف، المعيار المهم هو `alphaIdentical=True` + `meanAbsRGB` قريب من الرقم اللي فوق.

## ٢) إعدادات المعالجة (زي ما هي في الكود)

```python
CFG = dict(
    blur=3.0,            # sigma لتمويه الـalpha اللي بيتحسب منه اتجاه الحافة (على 1600px)
    hl=2.6,              # قوة إضاءة الحافة
    sh=1.9,              # قوة ظل الحافة (الجهة المقابلة)
    hl_tint=(1.0, 0.95, 0.84),   # لون الإضاءة دافي
    occ_w=14.0, occ=0.45,        # ظل داخلي خفيف جوه الحافة
    sheen=0.16,                  # إضاءة علوية متدرجة على المعدن
    sw_u=0.52, sw_w=0.19, sw_i=0.16,   # لمعة قطرية ثابتة: مكان / عرض / قوة
    sw_tint=(1.0, 0.95, 0.84),
)
REF = 1600.0
```

`blur` و`occ_w` بيتقاسوا مع المقاس: `blur = max(0.55, 3.0 * size/1600)` و`occ_w = max(2.0, 14.0 * size/1600)` — عشان الشكل يفضل واحد في كل المقاسات.

الحفظ:
- webp: `quality=95, method=6`
- png: `optimize=True`, RGBA كامل
- **ممنوع** pngquant/تكميم الألوان: بيعمل banding واضح في نمط النجمة (اتجرب واتلغى).

## ٣) حركة اللمعة على الفوتر

الـCSS موجود في `sheen.css` (نفس اللي في `index.html` جوه `<style id="logo-sheen">`)، والماركب:

```html
<div class="footer-logo-wrap">
  <img class="footer-logo" src="./2-logo-full-320.webp" width="160" height="160" alt="شعار رمضان كريم">
  <span class="footer-logo-sheen" aria-hidden="true"></span>
</div>
```

المعاملات: لمعة بعرض ٣٤٪ من العنصر، بتعدي من `translateX(-100%)` لـ`295%`، الحركة ٢٥٪ من دورة ٥.٦ ثانية (يعني ١.٤ ثانية) والباقي ثبات، `ease-in-out`، تأخير ٠.٨ ثانية، `mask` على شكل اللوجو نفسه، و`mix-blend-mode: overlay` عشان الذهبي يفضل ذهبي. مع `prefers-reduced-motion: reduce` الحركة بتتوقف والطبقة بتختفي.

## ٤) الـGIF

```
python3 sheen-gif.py /path/to/repo out.gif --size 160
```

- ١٣ لقطة، كل ٠.٠٨ ثانية من أول ٠.٩٦ ثانية من الحركة، مكبّرة لـ٢٤٠ بكسل، ٩٠ms للإطار، loop.
- بيقرا الـCSS من `index.html` نفسه، فلو الحركة اتغيرت الـGIF بيتغير معاها.
- **مهم:** لازم يتقدم على `http://` (السكربت بيعمل سيرفر محلي بنفسه). على `file://` كروم ما بيطبقش `mask` على صورة، فاللمعة تبان كأنها مش موجودة.

## ٥) قاعدة المقاسات

- ٩٦ وفوق: النسخة المعالجة (الفوتر ١٦٠/٦٤٠، الأيقونات ١٩٢/٥١٢/١٨٠).
- ٤٦ (لوجو الهيدر، `1-logo-full-96.webp`) و٣٢: الملف الأصلي زي ما هو، من غير معالجة — تحت ٩٦ المعالجة مش بتضيف تفاصيل، والحدّة بتنزل شوية (١٨.٩ → ١٨.٤ في ٤٦).

## ٦) المتطلبات

`numpy`, `Pillow`, `scipy`, و`google-chrome` (أو chromium) للـGIF.
