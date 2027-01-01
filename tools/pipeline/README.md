# خط الإنتاج (بايثون)

الأدوات اللي بتشغّل الريل اليومي. كلها بتشتغل من جذر الريبو، ومفيش مسار مطلق
في أي واحدة منها.

| الأداة | إيه اللي بتعمله |
| --- | --- |
| `word_timings.py` | توقيتات الكلام من الـwav نفسه (مش مكتوبة بالإيد): `python3 tools/pipeline/word_timings.py <wav> <script.txt> <out.json> <spans.json>` |
| `make_times.py` | حدود السطور من السكوت في الصوت: `python3 tools/pipeline/make_times.py <wav> <out.json> [عدد السطور]` |
| `mix_reel.py` | **المسار الوحيد** لخلط صوت الريل: فويس × ٠٫٨٤ + مطر × ٠٫٠٦، `loudnorm=I=-14:TP=-1.5:LRA=11`. أي سكربت بيعمل ffmpeg للصوت لوحده = مطر ضايع. بعد الخلط بيشغّل `gates.py` على الناتج (`--no-verify` للتخطي). |
| `check_isnad_voice.py` | بيمنع إن رقم الإسناد أو اسم الراوي يتقال في الفويس: `python3 tools/pipeline/check_isnad_voice.py <manifest.json>` — لازم exit 0 قبل توليد الصوت. |
| `screen_text.py` | سجل النص اللي اترسم فعلًا على الأصل (`drawn_*.json`)، والبوابة بتقارنه بـ`manifest.screen_text`. |

## المطر

`reel/assets/rain.mp3` مقطع ٦٠ ث من تراك المشروع (Pixabay · DRAGON-STUDIO ·
Pixabay License). الأصل ١٩ ميجا مش في الريبو؛ تقدر تمرّر ملف تاني بـ`RAIN_FILE=<path>`.

## الفحص على الملف الناتج

`astats` لازم ترجّع `Noise floor` بين ‎−٤٥ و‎−٥٠ dB. `-inf` = مفيش مطر = ممنوع التسليم.

## بوابات المسار اليدوي

المولّد (`Video_Automation/remotion/reels`) عنده بوابات؛ المسار اليدوي كان بيعدّي من غيرها.
`gates.py` بيقفل الفرق ده قبل أي تسليم:

| الأمر | البوابة | بتمسك إيه |
| --- | --- | --- |
| `gates.py caption <file> [--role reel-display\|reel-verse]` | cmap الخط | أي حرف/رمز مش موجود في الخط (ﷺ في Tajawal = تراكب) |
| `gates.py video <mp4>` | ffprobe | المقاس والترميز: 1080×1920 · 30fps · h264/yuv420p · aac 48kHz |
| `gates.py loudness <mp4>` | −14 LUFS | خلط بإيد أو تطبيع ناقص (سماح ±٠٫٧، ذروة ≤ −١ dBTP) |
| `gates.py silent <mp4>` | الصوت الساكت | ملف بيبان سليم ومفيش كلام مسموع |
| `gates.py brand` | brand/tokens.json | أي خط بيرسم في الريل ومن برّه `brand/tokens.json` |
| `gates.py all <mp4> [--caption <file>]` | الكل | — |
| `gates.py --self-test` | — | يتأكد إن البوابات نفسها شغالة (ﷺ يقع في Tajawal ويعدّي في Naskh) |

خطوط الريل معرّفة في `brand/tokens.json` تحت بلوك `reel` (`reel-display` · `reel-verse` · `reel-wordmark`).
مفيش مسار خط من `/downloads` أو من برّه `brand/`.

`compare_frames.py` بيقارن ريلين فريم بفريم (بوابتين من Hyperframes):

```bash
python3 tools/pipeline/compare_frames.py --a <reference.mp4> --b <candidate.mp4>
# SSIM ≥ 0.90 · عدد القطعات نفسه · أقصى فرق قطعة ≤ 0.10 ث · إزاحة الصوت ≤ 80 مللي
```
