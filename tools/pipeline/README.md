# خط الإنتاج (بايثون)

الأدوات اللي بتشغّل الريل اليومي. كلها بتشتغل من جذر الريبو، ومفيش مسار مطلق
في أي واحدة منها.

| الأداة | إيه اللي بتعمله |
| --- | --- |
| `word_timings.py` | توقيتات الكلام من الـwav نفسه (مش مكتوبة بالإيد): `python3 tools/pipeline/word_timings.py <wav> <script.txt> <out.json> <spans.json>` |
| `make_times.py` | حدود السطور من السكوت في الصوت: `python3 tools/pipeline/make_times.py <wav> <out.json> [عدد السطور]` |
| `mix_reel.py` | **المسار الوحيد** لخلط صوت الريل: فويس × ٠٫٨٤ + مطر × ٠٫٠٦، `loudnorm=I=-15:TP=-1.5`. أي سكربت بيعمل ffmpeg للصوت لوحده = مطر ضايع. |
| `check_isnad_voice.py` | بيمنع إن رقم الإسناد أو اسم الراوي يتقال في الفويس: `python3 tools/pipeline/check_isnad_voice.py <manifest.json>` — لازم exit 0 قبل توليد الصوت. |
| `screen_text.py` | سجل النص اللي اترسم فعلًا على الأصل (`drawn_*.json`)، والبوابة بتقارنه بـ`manifest.screen_text`. |

## المطر

`reel/assets/rain.mp3` مقطع ٦٠ ث من تراك المشروع (Pixabay · DRAGON-STUDIO ·
Pixabay License). الأصل ١٩ ميجا مش في الريبو؛ تقدر تمرّر ملف تاني بـ`RAIN_FILE=<path>`.

## الفحص على الملف الناتج

`astats` لازم ترجّع `Noise floor` بين ‎−٤٥ و‎−٥٠ dB. `-inf` = مفيش مطر = ممنوع التسليم.
