# كود QR للموقع

`make.py` بيولّد كود QR لـ `https://ramadankarym.github.io/` ويكتب الملفات في `brand/`:

- `qr-site-2400.png` — للطباعة (٢٤٠٠×٢٤٠٠).
- `qr-site-1080.png` — مربّع للستوري.
- `qr-site-640.png` و`qr-site-320.png` — نسخ الويب (الفوتر بيستخدم ٣٢٠).
- `qr-site.svg` — فيكتور، واللوجو مضمّن جواه base64.

التشغيل:

```
pip install qrcode pillow cairosvg opencv-python-headless
python3 tools/qr/make.py
```

بعد التوليد **افحص الصور بمُفكِّك مستقل** (مش نفس المكتبة اللي رسمت):

```
python3 - <<'PY'
import cv2
d = cv2.QRCodeDetector()
for f in ['brand/qr-site-2400.png','brand/qr-site-1080.png']:
    print(f, d.detectAndDecode(cv2.imread(f))[0])
PY
```

**مهم:** لو الموقع انتقل لدومين مخصص، كل كود مطبوع بيبقى غلط. غيّر `SITE` في `make.py`، شغّله من جديد، واطبع نسخة جديدة — واستبدل `brand/qr-site-*.png` في نفس الكوميت.
