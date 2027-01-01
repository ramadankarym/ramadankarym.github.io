
# قواعد التصميم — ثابتة، بتتطبق على أي كارت أو ريل أو ستوري

## قاعدة: الناس في الصور (حمادة، ١٧ ديسمبر ٢٠٢٦، بعد تصحيحه)
الناس العاديين العامّين مسموح بيهم في الصور والفيديو، ونستخدم كل الأدوات والستايلات المتاحة.
ممنوع حاجتين بس:
1. تصوير أو محاكاة شخص حقيقي ممكن يتعرف عليه.
2. أي شخصية بتقرأ على إنها شخصية دينية (نبي أو صحابي أو رجل دين بعلامة مميزة)، أو أي إيحاء بصري ليها.
أي إنسان يظهر في تصميم يبقى شخص عادي غير محدد، ومن غير أي إشارة دينية.

## قاعدة: لغة التعليق الصوتي (حمادة، ١٧ ديسمبر ٢٠٢٦، بعد تصحيحه)
- نص الحديث، وسرد الحوار النبوي، وأي اقتباس: فصحى زي ما هو بالحرف وبتشكيله.
- التعليق والشرح اللي بيتكلم مع المشاهد: مصري.
- القطعة الواحدة ممكن يكون فيها اللغتين، بس كل جزء بلغته، مش خلط جملة بجملة.
- ممنوع نهاية النفي بالشين (عنديش، مفيش، مابحبش). الصيغة الصح: ما عندي، ما فيه، ما بحب.
سارية على الباقة اليومية وكل الريلز والشورتات.

## قاعدة: النص على الشاشة والاسم (حمادة، ١٨ ديسمبر ٢٠٢٦)
- النص المكتوب على الكارت لازم يطابق سطر التعليق الصوتي اللي بيتقال وهو ظاهر، سطر بسطر.
- الاسم «رمضان كريم» على الكروت والأغلفة والبوسترات بيتكتب على سطرين: «رمضان» فوق «كريم»، بحجم ٨٠٪ من حجم السطر الواحد (١٠٦ بدل ١٣٢ في تمبلت النهاية).

## الهوية
- أخضر غامق + ذهبي بس. الخلفية زي `bg()` في البانيات الحالية، والإطار الذهبي ٣ بكسل.
- اللوجو (logo640 / logo256) ختم في أعلى اليمين، دائري بإطار ذهبي.
- أرقام عربية-هندية (٠١٢٣٤٥٦٧٨٩) في أي رقم على التصميم.
- ممنوع أي وش أو شخص كامل. إيدين أو ظل أو ضهر بس.
- ممنوع اسم Hamada الشخصي على أي تصميم. التوقيع هو اللوجو.
- ممنوع الرموز «:» و«…» و«·» على كروت Noto Kufi — بتطلع مربعات فاضية. استخدم «و» أو سطر جديد.
- «ﷺ» مش موجود في Noto Kufi: بيتكتب من Noto Naskh بـ1.05× وgy=−6 (شوف `txt_glyph()` في mk_fast.py). أي كارت بيذكر النبي لازم يبقى فيه.

## أيقونات المنصات — قاعدة Hamada، ١٢ ديسمبر ٢٠٢٦ ٨:٠٠ م
**ممنوع أي أيقونة أو رمز ليوتيوب على أي تصميم**: كارت، ريل، فريم، ستوري، بانر. يوتيوب بيظهر **بس** كسطر لينك في الكابشن، وهو أصلاً في `link_block.py`.
- السبب (كلامه): «شيل رمز يوتيوب من أي تصميم، ضيفه كا لينك في البوستات».
- أزرار فيسبوك/تيك توك على كارت النهاية مسموحة زي ما هي، بس من غير يوتيوب.

## كارت النهاية (كل فيديو)
- اللوجو في النص، «رمضان كريم» ذهبي، «كل عام وأنتم بخير» أبيض، لينك الموقع تحت، على نفس الخلفية.
- ثبات ١.٩ ثانية على الأقل، و«رمضان كريم» بتتقال بصوت أتشيرد مع أول فريم.
- الكارت توقيع كامل، وعناصره الخمسة أساسية مش زيادات: اللوجو، «رمضان كريم» مكتوبة ومقولة، «كل عام وأنتم بخير» مكتوبة، لينك الموقع، ودعوة المشاركة («ابعت الفيديو لحد تحبه»).
- ممنوع أي سطر زيادة على الخمسة دول (لا رجب/شعبان/رمضان، ولا كريدت موسيقى). الكريدت مكانه الكابشن.

## تصحيح ١٥ ديسمبر ٢٠٢٦ ٥:٥٣ م — كارت النهاية الكامل
- Hamada لقط القاعدة الثابتة: كل فيديو يخلص باللوجو و«رمضان كريم — كل عام وأنتم بخير» مكتوبة ومقولة، واللينك، ودعوة مشاركة. الكارت اللي فيه اللوجو و«رمضان كريم» بس = ناقص ومرفوض.
- اللي حصل النهاردة: ريل ٥٣ نزل بكارت توقيع مختصر بناءً على قراءة «توقيع بس» — والقراءة دي غلط، والريل بيتعاد رندره.
- الفحص المسبق لأي ريل بقى خمس نقاط: (١) اللوجو، (٢) «رمضان كريم» مكتوبة، (٣) «كل عام وأنتم بخير» مكتوبة، (٤) اللينك، (٥) دعوة المشاركة — وكمان «رمضان كريم» مقولة بصوت أتشيرد مع أول فريم، وثبات ١.٩ ثانية على الأقل.
- أي ريل مالوش الخمسة دول مايتسلّمش أصلاً، مش يتسلّم وبعدين يتصلّح.

## كارت «تابعونا»
- على الريلز العادية بس، مش على ريل العدّاد. المقاسات: 1080x1920 و1080x1350 (`follow_card_*`، والبانيات `mk_follow_card.py` و`mk_follow_card_45.py`، واللزق بـ`follow_tail.py`).

## الفحص قبل الإرسال
- ارندر الفريم الحقيقي بالحجم الكامل واتفرج عليه. ممنوع تعتمد على إحداثيات أو نص برمجي.
- تأكد إن كل سطر مقروء ومش متزاحم مع سطر تاني، وإن الرقم صح لوقت النشر.

## مسافة أمان العنوان/السطر (Main، ١٤ ديسمبر ٥:٢٥ م)
- بين نزلة العنوان الذهبي وأول حرف في السطر الأبيض اللي تحته: ٢٤ ل٣٢ بكسل على عرض ١٠٨٠. القيمة اللي مشي عليها: ٣٠.
- القياس بالحبر مش بالـbbox: ارسم النصين لوحدهم على نفس الخلفية وقيس آخر صف فيه حبر للعنوان وأول صف حبر للسطر.
- الحروف اللي بتنزل تحت (ي، م، ج، ح، خ) والنقط اللي تحتها هي اللي بتلمس، مش قاعدة السطر.
- الخط الفاصل الذهبي لازم يبقى تحته ٣٠ بكسل على الأقل من آخر حبر في السطر الأبيض.
- قبل أي تسليم: قص المنطقة من العنوان لآخر سطر، كبّرها، واقراها بعينك. مسافات بس، مفيش تغيير في الألوان ولا الخطوط ولا التصميم.

## غلاف الريل (قرار Hamada، ١٥ ديسمبر ٢٠٢٦ ٩:١٦ م)
- غلاف الريل من ١٦ ديسمبر كادر **جوه الفيديو نفسه**، في أول ثانية، **قبل** الهوك. مش صورة خارجية، ومش سؤال كل يوم.
- الكادر بيحمل جملة الهوك (نفس كلمات أول سطر في الكابشن)، اللوجو، وخلفية الهوية. من غير رقم — الرقم بيتغير.
- ده جزء ثابت من فورمات الريل اليومي، مش اختياري.

## فورمات الريل اليومي من ١٦ ديسمبر ٢٠٢٦ (قرار Hamada، ١٥ ديسمبر ٩:٢٧ م)
«من بكرة المحتوى العداد يدمج مع المحتوى الديني مثل الكلمة الطيبة».
- ريل واحد بس في اليوم، مش ريلين ومش ريل عدّاد لوحده.
- الفكرة الدينية (حديث أو آية بمصدره) هي اللي شايلة الفيديو.
- العداد مدموج جواه: الرقم يظهر لحظة قصيرة قبل كارت النهاية.
- كادر الغلاف في أول ثانية قبل الهوك (جملة الهوك + اللوجو، من غير رقم).
- الهوك في أول ٣ ثواني، وأول كلمة عربية مش رقم.
- كارت النهاية زي ما هو: لوجو + «رمضان كريم» + «كل عام وأنتم بخير» + لينك + دعوة مشاركة، مقولين، ثبات ١.٩ ثانية.
- كارت الصفحة ٩:٢٠ يفضل عدّاد زي ما هو، مش داخل في الدمج.

## العداد في الكابشن — كل منصة (قرار Hamada، ١٥ ديسمبر ٩:٢٨ م)
«البوسط كمان يذكر فيه العداد دمج مع البوست بطريقة ذكية».
- كل كابشن، في أي منصة (ستوري، جروب، كارت، ريل، تيك توك)، لازم يذكر العداد **مدموج في سطر طبيعي جوه الكلام**، زي «باقي ٥٣ يوم على رمضان» أو «فاضل معانا…» — لأ، «باقي» مش «فضل».
- ممنوع جملة عدّاد منفصلة في آخر الكابشن، وممنوع تكرارها مرتين.
- الصياغة تختلف من منصة لمنصة (ستوري غير جروب غير كارت غير ريل غير تيك توك) — نفس الرقم بكلام مختلف.
- الكارت نفسه (الصورة) في الستوري والجروب يفضل من غير رقم زي ما هو؛ الرقم مكانه الكابشن.
- البوابة `caption_check.py` بترفض أي كابشن مفيهوش «باقي … رقم … يوم» في نص الكلام قبل اللينكات، وبترفض «فاضل» و«فضل على رمضان» و«باقى».

## الريل بقى على Popost (١٦ ديسمبر)
- الفيديو اليومي بقى يتعمل من مشاهد Popost (`/downloads/popost-lab/rk/`) بدل سكريبتات PIL، التفاصيل في `popost_pipeline.md`.
- أرقام العدّاد بخط Tajawal ExtraBold مش Noto Kufi (الـ٣ في Kufi بتدخل على الرقم اللي جنبها).
- الغلاف سطرين بدون «…»، والهوك أقصى ٣ سطور، والمصدر سطرين (الحديث، وبعده «صحيح مسلم ٧٨٣»).

## Montage reel (Pexels clips + Popost end card) — DROPPED 16 Dec, do not build
Hamada rejected the montage direction (stock-footage montage) and said the reel format is already settled: the designed-card reel, «زي الكلمة الطيبة». The notes below are kept only as a record of what was learned; nothing here goes into a daily package.

- Pipeline files: /downloads/montage/ (src clips, overlays/, mk_text.py, seg_*.mp4, graph.txt, endcard.mp4).
- Each clip 3.2 s, 0.6 s xfade, overlay PNG per clip with one gold Tajawal line + logo stamp; end card last, 3 s.
- Overlay PNGs in a filter chain MUST be inputs with `-loop 1 -framerate 30`, else the stream ends after one frame and the overlay vanishes while the render still exits 0.
- Tajawal ExtraBold overlaps adjacent Arabic-Indic digits (٥٢ renders as one blob). Do NOT fix it with a space or hair space: that splits the digits into two bidi runs and RTL reorders them to ٢٥. Draw the number as its own isolated left-to-right run (own draw call, own x position) and check the rendered frame.
- No faces in stock footage: hands, silhouettes from behind, objects and architecture only.
- Music-only montage: credit line goes in the caption (Desert City — Kevin MacLeod, CC BY 4.0), music at 0.32 with 1.5 s in / 2 s out fades.

## HARD RULE — voiceover on every reel and video (Hamada, 16 Dec 11:08 AM)
Every reel or video we produce carries our own voiceover: the signature Achird Egyptian male voice. No exceptions for format, length or purpose. Music-only is not allowed. Silent video is not allowed. A video without our voice is not finished and is not delivered, not even as a draft for his look.

Check before delivery, every time:
1. the file has an audio stream, and that stream carries the voice track (not just music);
2. the voice is the Achird Egyptian male voice used on the approved reels;
3. the spoken words match the on-screen text;
4. the last words are «رمضان كريم» over the end card.

## REEL STANDARD — «الكلمة الطيبة» (fixed 16 Dec 2026, default for every reel from now)

Approved by Hamada: «ابدأ بالكامل وصحح الوضع وثبته للأيام الجايه».

**Structure** — every reel is: content card (1-2) + counter card + end card.
Never go back to the old 5-card 19-second layout.

**Frame** — `popost-lab/rk/assets/frame.svg`, generated once by `gen_frame.py` and reused by
every card. Double gold border, fern vine in the band, 8-point corner rosettes, divider at
y=1412. Do not redraw it per reel; if it changes, it changes once for all.

**Layout on every card** (1080x1920):
- logo top centre, 132px (300px on the end card)
- caption line above the headline, y=400, Tajawal ExtraBold, white
- headline block y=520-1300, gold gradient text
- source line y=1662 (gold), site link y=1742 (white, LTR)

**Fonts** — Tajawal ExtraBold for our own words; Noto Naskh Arabic Bold for hadith with diacritics

**ممنوع فونت Rakkas — ١٧ ديسمبر ٢٠٢٦.** Rakkas-Regular.ttf بيسقط نقط الياء في كل الكلمات: «كريم» بتتقرا «كرم»، و«أنهي» و«في» و«ليلة» و«اختيارك» و«باقي» كلهم من غير نقط. اتأكدت بطباعة نفس الكلمات بالفونت لوحده، وبنفس الاختبار Noto Naskh وTajawal وNoto Kufi طلعوا سليمين، يعني العيب في ملف الفونت نفسه. حمادة لقطها في كارت آخر ريل ١٦ ديسمبر. أي عنوان أو كارت نهاية أو غلاف بيستخدم **Tajawal ExtraBold**، وبعد كل رندر اتأكد إن الياء منقوطة في فريم كارت النهاية (زوّم على الكلمة).
(proper mark positioning). Never put ﷺ (U+FDFA) in card text: no Arabic font we ship has it,
it renders as a broken stack. Write «صلى الله عليه وسلم».

**Caption beats** — a card holds one headline while the caption line changes: one scene per
beat, 1.7-3.5 s each. This is the thing the reference reel does and the old reel did not.

**No opacity fade at scene start** — the pipeline cuts between scenes, so fading text in from 0
flashes an empty frame. Only a small y or scale nudge (0.3-0.45 s) is allowed.

**Ambience (من ٢٣ ديسمبر ٢٠٢٦)** — ممنوع موسيقى آلية. صوت طبيعي هادي (مطر/طبيعة/جو) من Pexels أو Pixabay،
مستوى أوطى من الموسيقى القديمة (0.06 بدل 0.12)، fade in 1.6s / fade out 3.2s، والكريدت «صوت: <الاسم> — <المصدر> · مجاني» في كارت النهاية وفي الكابشن.
out, mixed under the voice with `amix normalize=0` then `loudnorm I=-15 TP=-1.5`. The credit
line must be in the caption; the caption gate enforces it.

**Voice** — Achird Egyptian male, one take per reel, and it must say «رمضان كريم» AND
«كل عام وأنتم بخير» on the end card, not just print them.

**Timing** — scene boundaries come from the voice's own silence map
(`ffmpeg -af silencedetect=n=-35dB:d=0.12`), never eyeballed. Caption beats land on phrase
starts; the end card starts before «رمضان كريم» is spoken and holds at least 3 s after the
last word.

**Counter** — number from `counter.py`, word «باقي» not «فضل», digits in the site's order.
**Length** — 20-30 s. Shorter than 20 s reads rushed; longer than 30 s loses the loop.

## Card text pitfalls (found 16 Dec 2026, check every card)

**Noto Kufi's shadda reads as a shin.** In Noto Kufi Arabic the shadda sits as a small
three-hump mark and at card size it looks like three dots: «تبسّمك» reads «تبشّمك». The text
was right, the font was wrong. Any line with diacritics on a Kufi card must be drawn in
Noto Naskh Arabic Bold (`/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf`).
`mk_1216_fix.py` has the pattern: wrap `txt()` and swap the font when the line carries
harakat, or when it is the hadith source line.

**Noto Kufi's ٥ looks like ٠.** The Arabic-Indic five is a small filled circle at 54px, and a
reader takes «١٩٥٦» for «١٩٠٦». Draw source lines with a number in Naskh, where the ٥ ring is
clearly bigger than the ٠ dot. Keep the big counter in Kufi; it is unambiguous in place.

**Every card that quotes the hadith carries the full wording:** «تَبَسُّمُكَ فِي وَجْهِ
أَخِيكَ لَكَ صَدَقَةٌ» — with «لك». Dropping it changes the hadith.

**Verify the number, not the glyph.** Tirmidhi 1956, matn ends «هذا حديث حسن غريب»
(https://dorar.net/h/6Lt3mhVZ, https://sunnah.com/tirmidhi:1956). Check the code points of
every file that quotes it before delivery, not just the rendered picture.

## Repetition gate (Hamada, 16 Dec 2026)

- **The wording** never repeats inside 30 days. A near-identical line (85%+) is a repeat.
- **The pattern** repeats on a 5-day cycle at most, and only with new wording.
- Everything that ships is recorded: `idea_log.txt` is the human log, `idea_log.jsonl` is what
  the gate reads (37 entries backfilled from 1 Dec).
- Run it before choosing the day's idea, and log after:
  `python3 cs/idea_check.py --text "..." --pattern "..." --date YYYY-MM-DD`
  then `--log --slot "..."` when it passes. FAIL means change the idea or the pattern, not the
  surface wording.
- Current state: 16 Dec used «حديث + فعل يومي صغير», so that pattern is closed until 21 Dec.

## كريدت الصوت جوه الفيديو (تحديث ٢٢ ديسمبر ٢٠٢٦ — ممنوع موسيقى آلية)
سطر الحقوق لازم يكون جوه الفيديو نفسه: سطر صغير هادي تحت سطر الموقع بالظبط في كارت النهاية، مدمج في الشريط السفلي («صوت: مطر — Pixabay · مجاني»)، مش بلوك منفصل.
القرار من حمادة ٢٢ ديسمبر: مفيش موسيقى آلية في أي فيديو (ديني/تهنئة/برومو). بدالها صوت طبيعي هادي مرخّص (Pexels/Pixabay) تحت الصوت البشري، أهدى من الموسيقى القديمة.
الاستثناء القديم باقي: فيديو داخل فيديو = صوت الأصل بس، مفيش أي إضافة.
التنفيذ: `templates/end.html` فيه `.credit` بياخد `{{CREDIT}}` من `build.mjs` (default: «صوت: مطر — Pixabay · مجاني»). أي رندر جديد بياخده تلقائي.

## تزامن المنطوق والمكتوب — بوابة دائمة (قرار حمادة، ١٨ ديسمبر ٢٠٢٦)
«مراجعة تزامن المنطوق مع المكتوب في كل ريلز من اليوم واللي النهاية».
- كل سطر مكتوب على الشاشة لازم يكون منطوق، وكل كلمة منطوقة لازم تكون مكتوبة. الاتجاهين، مش اتجاه واحد.
- سطر العدّاد مايتعفاش أبدًا: لازم صوت بيقوله.
- الاستثناءات المسموحة (furniture مش كلام): غلاف الريل، «حديث النهاردة»، دعوة المشاركة على كارت النهاية، سطر المصدر، سطر الكريدت، اللينك.
- التنفيذ: python3 /downloads/cs/package_check.py --manifest <ملف الباقة>. لازم RESULT: PASS قبل أي حاجة توصل لحمادة وقبل أي نشر.
- الشيك بيقول بصراحة إنه مش بيتحقق من اللي الصوت بيقوله فعلًا (محتاج ASR) ولا من شكل الفريمات (محتاج عين).

## أول ثانية في الريل — القاعدة الصح (١٨ ديسمبر ٢٠٢٦، بعد مراجعة حمادة)
القاعدة القديمة كانت صح والمشكلة كانت في الغلاف. اللي اتغير:
- **الغلاف ٠.٨ ثانية (٢٤ فريم)، مش ٢.٠.** الكلام بيبدأ من الفريم الأول.
- **ممنوع fade من صفر.** الـfade-in بيخلي أول نص ثانية شاشة فاضية. المسموح نزلة ١٤px في ٠.١٨ ثانية بس.
- **جملة الهوك على الشاشة من أول فريم**، مش لوجو وبس.
- **اللوجو فوق في النص، جوه الإطار، نفس المكان على الغلاف وعلى كارت الهوك** — مكان واحد مش اتنين، عشان مفيش نقلة بين الكادرين. ممنوع يتنقل على خط الإطار أو فوق نجمة الركن (اتجرب وطلع شكله ملزوق).
- القالب الافتراضي من ١٩ ديسمبر: cover.html بقى نسخة الغلاف من غير fade، وأي سبيك جديد بيبدأ سين ١ بـ٢٤ فريم.
- المدة الإجمالية والصوت ما بيتحركوش: الوقت اللي بيتشال من الغلاف بيروح لكارت الهوك.

## اختيار موضوع شورت ١٤:٠٠ (حمادة، ١٨ ديسمبر ٢٠٢٦ — من أرقام يوتيوب)
الأرقام بتقول: الحكايات والآيات والأقوال بتتفوق على العنوان المربوط بالعدّاد. «رجب كالزرع…» ١.٢ ألف، «آيات الصيام — البقرة ١٨٣» ١.١ ألف، «الصدقة مش فلوس بس» ٨٦٤، العنوان العدّادي ٩١٥، «الكلمة الطيبة» ٣٢٣.
- من ١٩ ديسمبر: شورت ١٤:٠٠ على حديث أو حكاية أو آية. العنوان على الحكاية، مش على العدّاد.
- سطر العدّاد في الآخر سطر واحد زي ما هو، مش عنوان ومش محور.
- ٢٠:٤٥ بيفضل على زاوية الآية أو الدعاء (شغالة).
- أي حديث بيتأكد من المطبوع (شاملة) أو الدرر السنية، مش من صفحة sunnah.com واحدة، والدرجة بتتطبع لو حسنة.

## الكابشن يسبق الصوت (قاعدة ١٩ ديسمبر ٢٠٢٦، من حمادة)
كل سطر كابشن يظهر على الشاشة **قبل** ما الصوت يبدأ ينطقه بـ٠٫٢–٠٫٣ ثانية، ويفضل لحد ما السطر الصوتي يخلص.
العين تسبق الودن. التطبيق: توقيتات السطور المحسوبة من السكتات تتقدّم ٠٫٢٥ ثانية عند حساب بداية كل مشهد.
في كارت الآية/الحديث الطويل: ممنوع كارت ثابت أكتر من ٤ ثواني — يتقسم فترتين أو يتحرك (زووم بطيء أو سطر بيتكتب).
في الختام: سطر «رمضان كريم، وكل عام وأنتم بخير» يبدأ بعد آخر سطر صوتي بفاصل ظاهر (٠٫٣ ثانية على الأقل)، وممنوع أي تراكب.

## كارت الافتتاح من محتواه (قاعدة ١٩ ديسمبر ٢٠٢٦)
كارت الغلاف بيتولّد من حكاية الفيديو نفسه، وممنوع يتفضل من قالب أو فيديو قديم. قبل التسليم:
افتح فريم أول ثانية واقرا الافتتاح بصوت عالي — لازم يوصف الحكاية اللي جوه الفيديو. غلطة «طلب دابة يركبها» في شورت الكلب هي السبب.

## بوابة الريل قبل الرندر (٢٠ ديسمبر ٢٠٢٦، بعد ملاحظة حمادة على ريل «لحظة المغرب»)

**الحادثة:** السطر «الأذان يبدأ، وكل صوت في البيت يهدى» (١٥.٤ ثانية) كان على صورة أوضة فيها
الهرم من الشباك — الكلام عن الغروب والصورة مش غروب. حمادة: «بنقول أفكار حلوة تنفيذ بتبوظ».

**القاعدة من هنا ورايح:**
1. كل ريل ليه `scene_plan.json` قبل الرندر: سطر لكل جملة منطوقة، فيه `start` و`caption`
   و`must_show` (الكلام عن إيه) و`asset` و`asset_tags`.
2. كل أصل في المكتبة ليه وسوم وقت ما يدخل (`sunset`, `dusk`, `sky`, `table`, `interior`,
   `landmark`, `pyramids`...). أصل بوسم `landmark`/`pyramids` لوحده **ماينفعش** لسطر عن
   الغروب أو المغرب أو الأذان.
3. `python3 reel_audit.py --video REEL.mp4 --plan scene_plan.json` بيمنع التسليم لو فيه سطر
   كلامه عن الغروب/الأذان وصورته مش غروب. بيرجّع FAIL وبيطبع السطر والوسوم.
4. الشيت اللي بيطلعه (فريم كل سطر + الكلام + الوسوم) هو اللي بيتبعت لـMain مع الريل.
   مفيش ريل يتسلّم أو يتنشر من غير الشيت ده.
5. الكروت المكتوبة (غلاف، عدّاد، كارت نهاية) مستثناة من قاعدة الصورة — دي كلام مش صورة.
6. **ترتيب الزمن ممنوع يرجع لورا.** كل سطر ليه `beat` (ترتيبه في اليوم)، والـbeats ما تنزلش.
   وأي أصل صورة خلصناه مايرجعش تاني في نفس الريل (استثناء: كروت موسومة `reusable`).
   السبب: ريل ٢٠ ديسمبر رجع لصورة سفرة البداية بعد الأذان — اليوم بيمشي لقدام مش بيرجع.


## الأرقام على الشاشة (٢٢ ديسمبر ٢٠٢٦)
كل رقم على كارت أو كادر ريل بأرقام عربي هندي كبيرة (١٣ · ١٤ · ١٥)، ممنوع كتابته بالحروف، وبخط Tajawal لأن الكوفي بيلخبط ٤ و٥. العدّاد لازم يطابق رقم الصفحة وقت النشر.

## الشهور العربية الأول (قرار حمادة، ٢٢ ديسمبر ٢٠٢٦ — من ٢٣ ديسمبر)
- كل كابشن يبدأ بالشهر الهجري العربي، وبعده الميلادي بين قوسين.
- مثال: «رجب ١٤٤٨ — سؤال للجروب.» وبعده «النهاردة أول الأيام البيض في رجب (١٣ و١٤ و١٥ رجب = ٢٢ و٢٣ و٢٤ ديسمبر).»
- الهجري دايمًا الأول، والميلادي توضيح مش أصل.
- يشمل: الصفحة، الجروب، الستوري، الريل، يوتيوب، إنستجرام، تيك توك، وأي كارت أو صورة فيها تاريخ.
- مصدر التاريخ الهجري: **دار الإفتاء المصرية**، مش حساب فلكي ومش تاريخ الجهاز.
- البوابة: `caption_check.py` بيرفض أي كابشن أول سطر فيه مش شهر هجري + سنة، أو ميلادي برة الأقواس.

## لوجو واحد في الفريم (٢٢ ديسمبر ٢٠٢٦)
كارت الختام فيه لوجو واحد بس: اللوجو الكبير في النص. مفيش لوجو هيدر معاه.
كل ريل من `templates/end.html`، و`build.mjs` بيرفض أي سين فيه أكتر من لوجو، و`logo_check.py` فحص تاني قبل الرندر.

## الخلفية المتحركة — مؤجّلة لشعبان (قرار حمادة، ٢٦ ديسمبر ٢٠٢٦)
- الريل اليومي بخلفيتنا الخضرا الدهبي السادة. مفيش لقطات فيديو حقيقية ورا الكروت.
- نسخة الخلفية المتحركة اتعملت كتجربة في ٢٥ ديسمبر (`cs/trial1226/trial_reel_v2.mp4`) — تفضل مكانها، ممنوع تدخل أي باقة قبل بداية شعبان.
- لما شعبان يبدأ: نجهزها، وMain يعرضها على حمادة قبل دخولها أي باقة.
