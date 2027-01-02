# AGENTS.md: rules for anyone working on «رمضان كريم»

This file is the only rulebook for this repo. `CLAUDE.md` and `.github/copilot-instructions.md` are stubs that send you here. Change a rule here, never in the stubs.

If a rule blocks what you were asked to do, stop and ask. Do not work around it.

Before any work, read `docs/ERROR-LOG.md`: it records the mistakes that happened and the rules that came out of them. Do not repeat a logged mistake.

This file is also the single source of truth for the project's brand, voice, language and content rules, for the site, the cards, the reels, the shorts and the captions alike. The content pipelines keep working copies (`design_rules.md`, `voice_rules.md`, `copy_rules.md` in the content system); where one of them disagrees with this file, this file wins and the copy is corrected the same day.

## القواعد نفسها

- أي قاعدة في الملف لازم تبقى تعليمات كاملة — إيه، وليه، وإزاي تتنفذ صح — مش عنوان من سطر. القاعدة اللي مش معاها تفاصيل تنفيذ تعتبر ناقصة.
- صفحة `/rules/` بتتولد من الملف ده، وأي قاعدة جديدة لازم تدخل الصفحة في نفس الـPR: المولّد بيفشل لو قسم في الملف مش ممثل في الصفحة، أو لو الصفحة اتعدلت بالإيد. (قاعدة حمادة، ١ يناير ٢٠٢٧: «قواعد» · «مش كلام».)
- الفحص مربوط بـ**نص** القسم مش بعنوانه: `rules/rules.json` بيشيل بصمة نص كل قسم، و`build.py --check` بيفشل لو النص اتغير في الملف والصفحة لسه بالنص القديم. بعد أي تعديل على نص قسم: حدّث القواعد في `rules.json` وشغّل `python3 tools/rules/build.py --stamp` وبعده `python3 tools/rules/build.py`. (قرار Main، ١ يناير ٢٠٢٧: صفحة بتقرا قاعدة قديمة أسوأ من صفحة ناقصة، لأن الغلط مش باين.)

## What this project is

A static site: no build step, no server, no framework, no npm. GitHub Pages serves `main` at https://ramadankarym.github.io/ (Arabic) and `/en/`, with a Pi Browser copy at https://ramadankarym2985.pinet.com. Everything runs in the visitor's browser and nothing is uploaded anywhere.

So: no backend, no database, no sign-up of our own, no paid service. Three third-party scripts are allowed: the Pi SDK, and only when a visitor taps the Pi sign-in button; Microsoft Clarity's tag, which loads from `/clarity.js` for heatmaps and session recordings only after the visitor agrees in the on-page bar, and never when Do Not Track or Global Privacy Control is on (see Privacy); and Google Analytics (`gtag.js`, `G-QSDY2V3R1E`), which counts visits and shows which pages are read most, and whose cookies the Privacy page describes. A change that needs anything else is the wrong change.

## Brand

- The name is «رمضان كريم» / "Ramadan Kareem". Never a personal name, never "Ramadan1448", never a variant spelling.
- The owner's name is allowed in exactly five places: the About page («من نحن»), GitHub commit authorship, domain registration, the Terms page, and the Portfolio page. (His decision, 16 Dec 2026: «شغال خليني مالك المشروع» و«صاحب مشروع تمام»; re-checked by him 20 Dec 2026 and confirmed: About page · GitHub commits · domain registration; the Terms and Portfolio pages added 2 Jan 2027. No history rewrite, no display-name change.)
- The owner's name is forbidden everywhere the audience reads — other than the five places above: page text, design, images, videos, posts, captions, visible metadata, and structured data (JSON-LD) on any page other than those five.
- Phone number, address and home location are forbidden everywhere, always, with no exception.
- The project signs itself «رمضان كريم» and nothing else, and the copyright line is "جميع الحقوق محفوظة رمضان كريم" / "All rights reserved Ramadan Kareem". Removing his name from the About page or from the `owner`/`founder` entity without his request is a defect too: the name stays where he put it.
- The logo is his original drawing: brass cannon and wheels sitting outside the gold ring. Never redraw it, extend the barrel, crop the ring, or recolour it. Only the favicon and the share image use the circle-cropped version.
- 3D is allowed on the logo (his decision, 27 Dec 2026: «عايز الثري دي يبان في تصميماتنا», and again 1 Jan 2027: «اللوجو ثري دي»). Depth and lighting on the same pixels: the shape, the cannon and the wheels stay exactly as the master. A 3D render that redraws the shape is a different logo, and that is a defect.
- The wordmark «رمضان كريم» sits on two lines — «رمضان» over «كريم» — at 80%, on cards, covers and posters (his rule, 18 Dec 2026). A one-line wordmark on a card is a defect, not a style choice.
- The cannon is the iftar cannon of the original drawing, firing: the same barrel, the same wheels, the same shape as the master file. Any other cannon, or anything that merely looks like a cannon, is a defect even when a logo is present. (His rule, 1 Jan 2027.)
- The logo is complete wherever it appears — site, cover, card, video frame, icon, share image — with the cannon and the wheels outside the ring. The covers rule is not a covers-only rule: a cropped logo anywhere else is the same defect. (His rule, 1 Jan 2027.)
- The repo deliberately has no code license. Do not add one.
- لوجو واحد بس في كل فريم: مفيش لوجو مكرر في نفس الصورة أو الفيديو. (الفحص: `check_logo` — بوابة `gate:check_logo`.)

## Look

- Green night background, gold foreground. The site's own tokens: `--night:#071b17`, `--gold:#e4c783`, `--gold-soft:#f5deb0`, `--cream:#fff9e9`. Gold carries the numbers, the word رمضان, the crescent, lanterns, the frame and the progress bar; the background stays green. No all-green version, no second accent colour.
- Arabic-Indic digits only (٠١٢٣٤٥٦٧٨٩), equal-width boxes, zero drawn as a clear gold dot. Never Western digits in the counter.
- Fonts are self-hosted (Amiri, Cairo, Tajawal, Amiri Quran, Aref Ruqaa, Reem Kufi; OFL). No Google Fonts request, no new font without adding it to `CREDITS.md`.
- Check every change at phone and laptop width: text inside the frame with side margins, no overlap, no clipped logo, no empty hole in the layout.
- Reduced motion: every animation stops when the OS asks, and all content stays readable. New motion obeys this too.

## الصوت والمحتوى

أي صفحة فيها صوت ومحتوى — المصحف، شيت الابتهالات، وأي قسم صوتي جديد:

- **القاعدة:** مشغّل الصوت ثابت في أعلى الصفحة، مبيتحركش مع السكرول، والمحتوى بيمر تحته.
- **ليه:** اللي بيقرأ مش لازم يطلع لفوق علشان يوقف أو يغيّر.
- **التفاصيل:**
  - sticky بارتفاع محجوز، فمفيش سطر بيروح تحته.
  - safe-area على الآيفون.
  - ظاهر موبايل وديسكتوب، ومبيختفيش مع السكرول.
  - فيه تشغيل/إيقاف + اللي شغال دلوقتي (السورة أو الابتهال والقارئ) + شريط تقدم.
  - تغيير السورة أو القارئ مبيغيّرش مكان السكرول.
  - أي قسم صوتي جديد يدخل بالقاعدة افتراضي، وأي خروج عنها يتكتب في الـPR.
- **اللي متغيرش:** شكل المصحف والابتهالات الحالي مقبول — القاعدة بتحمي اللي شغال، مش بتعيد تصميمه.

## Covers — one generator (tools/covers/mk_cover_band.py)

- أي تصميم أو غلاف بيطلع مننا بيطلع بأربع مقاسات، من نفس المولّد (`tools/covers/mk_cover_band.py`)، ونفس التصميم في الأربعة — نفس الترتيب ونفس أوزان المسافات، ومقاس الخط بيتظبط على مساحة كل مقاس:
  - ١٢٨٠×٧٢٠ — غلاف يوتيوب.
  - ١٠٨٠×١٩٢٠ — ريلز / ستوري / تيك توك / شورتس.
  - ١٠٨٠×١٣٥٠ — كارت صفحة فيسبوك (٤:٥).
  - ١٠٨٠×١٠٨٠ — مربّع (جروبات وواتساب).
- ممنوع أي مقاس يتعمل برّه المولّد، وممنوع مقاس يطلع لوحده: التوليد بيطلع الأربعة مع بعض أو مفيش.
- اللوجو هو ملفه الأصلي بنسبته، بالمدفع والعجل برّه الحلقة — ممنوع قص، ممنوع ماسك، وممنوع إعادة رسم.
- مفيش سطر نسبة (حديث/آية) إلا بنص مطابق لنص موثّق في `tools/covers/verified-texts.json` بنفس المصدر. مفيش نص موثّق = مفيش سطر نسبة. الحارس في المولّد بيفرضها: نص مش في الملف أو مصدر مختلف أو نص بلا مصدر أو مصدر بلا نص = رفض قبل ما يطلع أي ملف، والاختبار السلبي في preflight بيثبت الرفض.
- العدّاد لازم يبقى الجملة كاملة: «باقي ٣٦ يوم» — «باقي» + رقم + «يوم».
- **المدفع بيضرب في كل غلاف** (قاعدته، ١ يناير ٢٠٢٧: «مش المدفع بيضرب»). المدفع في اللوجو ساكن، فالمولّد بيرسم ضربة عند فم الماسورة: هالة + أشعة + حلقة صدمة + دخان خفيف بيتصاعد، على محور الماسورة (٢٠٨°)، حوالين اللوجو مش فوقه ومش جوّاه. الفلاش بيتولد في المولّد نفسه — ممنوع صورة جاهزة، وممنوع تعديل على ملف اللوجو، وممنوع لوجو من غير ضربة. **الشكل المعتمد هو الفلاش الخفيف** (اختياره، ١ يناير ٢٠٢٧: «هاديه» ثم «احسن» على `cover-37-light`): هالة وأشعة قصيرة ودخان خفيف، مفيش حلقة صدمة ساطعة. مفيش خيار تاني في الكود: لا نسخة أقوى ولا بارامتر للشكل، و`COVER_MUZZLE_FX=off` موجود للاختبار السلبي بس. الفحص بيقيس لمعان الفم بالبكسل في الأربع مقاسات (الخفيف ~١٣٣، من غير ضربة ~٨٤، الحد ١١٠).
- رقم أي عيّنة بتتعرض عليه = رقم الشاشة في اللحظة اللي بتتعرض فيها. رقم أي غلاف رايح لسلوت نشر = رقم السلوت (مغرب القاهرة). الاتنين صح، وكل واحد في وقته — والفرق بينهم يوم واحد بيتحسب، مش بيتخمّن.

## Language

- A hadith, a Quranic verse, the narration of a prophetic dialogue, and any quotation are written and spoken in fuṣḥā, verbatim, with their diacritics, exactly as the official source prints them. Never paraphrased, never reworded, never from memory.
- Our own words — commentary, explanation, the caption, the on-screen line we wrote ourselves — are Egyptian colloquial. Not fuṣḥā, and never a mix of the two inside one sentence.
- One piece may carry both registers, split by part: the quoted line in fuṣḥā, the explanation around it in Egyptian.
- Only the quoted religious line takes full diacritics. Our own words carry none.
- Never end a negation with ـش: «ما عندي» not «عنديش», «ما فيه» not «مفيش», «ما بحب» not «مابحبش».
- Spelling he has corrected: «تهنئتك» with a hamza, not «تهنيتك»; «باقي» with a ي, not «باقى».
- Egyptian in the soul too, not only in the words: short sentences, direct, warm, no filler and no speech-making tone.
- مفيش حرف فارسي أو أوردو في أي نص عربي. القائمة المعتمدة في `gate_config.json` مش في الكود. (الفحص: `check_charset` — بوابة `gate:check_charset`.)

## Voice and video

- One fixed voice, and it is fixed in the pipeline, not chosen per reel: the Egyptian male voice of the approved daily reels — the `voice.wav` the day's package carries. The render takes no voice-name parameter; it reads the day's approved file and refuses to run without it, so a second voice cannot slip in through a variable. Changing the voice needs his written OK, and nobody else's (his decision, 28 Dec 2026: «الصوت المثبت بتاع الريلز اليومية، مش أي صوت جديد»).
- Nothing else speaks for us: no second narrator, no other TTS engine, no voice picked because it sounds closer to a reference. On 28 Dec 2026 samples voiced with an AI Studio model came back with «التشكيل والنطق مش هما دول بتوعنا» — a different engine is a different voice even when both are Egyptian men.
- Every spoken line appears on screen as text, in sync with the words.
- Every reel and video carries our own voiceover. A silent video is not finished: it is not delivered, not even as a draft for his look.
- The text handed to the voice is fully vocalised (مشكول) word by word before generation, and the finished file is transcribed and compared to that text before any edit or scheduling. A wrong word means a re-record, not "close enough".
- The on-screen text matches the narration line by line. A card never carries a line the voice does not say, and never a line from an older script.
- The end card is spoken as well as printed: «رمضان كريم» and «كل عام وأنتم بخير» are heard, not only shown.
- The bed under the voice is a quiet natural sound — rain, wind, water, birds — never music (his decision, 22 Dec 2026: «صوت هادي مطر طبيعة أشياء مثل ذلك»). It sits well under the voice, with the sound's source and licence in `CREDITS.md` and the credit line at the end of the video and in the caption. Any other sound must be free-licensed and listed in `CREDITS.md` before it ships.
- No third-party footage, music, song or voice in our videos. A reference reel is read for its format only; its clips, audio and words are never reused.
- Videos close on the logo end card with the link inside it, then the Facebook and TikTok buttons under the link.
- **No audio without a written licence.** No video carries recitation or any third-party audio unless that source's licence is written down and allows reuse inside a published video. If it is not written, the audio is our own voice. Credit is not permission.
- مفيش رقم إسناد ولا رقم آية أو سورة بيتنطق — الرقم مكانه على الشاشة بس. (قاعدة حمادة، ٢٣ ديسمبر ٢٠٢٦: «خليها كتابه بس افضل». الفحص: `check_isnad_voice` — بوابة `gate:check_isnad_voice`.)

## المراجعة الكتابية واللغوية قبل أي تسليم

- قبل أي حاجة توصل لحمادة — ريل، كارت، كابشن، بوست — مراجعة كتابية ولغوية كاملة: الحروف، والتشكيل، والجمل، والنقاط، وعلامات الترقيم، والمسافات. مش الصوت بس، ومش الشكل بس (قاعدته، ٢٨ ديسمبر ٢٠٢٦: «المراجعه والتدقيق الكتابي واللغوي»).
- المراجعة خطوة إجبارية في مسار الريل اليومي، مش تفضيل: الباقة متتسلّمش قبل ما حد غير اللي كتب النص يقراه كلمة كلمة ويوقّع. لو مفيش توقيع، الباقة واقفة.
- المراجع بيقرا النص بصوت عالي ويقارنه بالمسودة سطر بسطر. أي فرق في حرف أو تشكيل أو نقطة أو ترقيم = FAIL، مش «قريب كفاية».
- التوقيع بيتسجل في `manifest.signoffs.text`: اسم المراجع + الوقت + بصمة `sha256` للنص اللي راجعه بالحرف. لو النص اتغير بعد التوقيع، البصمة مش هتطابق والتوقيع بيسقط.
- المراجعة دي فوق البوابة الآلية مش بدالها: البوابة بتفحص القواعد، والمراجع بيقرا المعنى واللغة. الاتنين مطلوبين.
- كل ملف في `files[]` لازم تلاقي بصمته في بلوك توقيع. ملف من غير تغطية = FAIL. (الفحص: `check_coverage` — بوابة `gate:check_coverage`.)

## Reels

- Structure: content card or cards, then the counter card, then the end card. One reel a day, not two.
- The counter is merged into the religious idea: the number shows briefly before the end card, not as a reel of its own.
- The cover frame is inside the video, in the first second, before the hook: the hook line and the logo, no number.
- The hook lands in the first three seconds, and the first Arabic word of the reel is not a number.
- Scene boundaries come from the voice's own silence map, never from the eye.
- Length is 20 to 30 seconds. Shorter reads rushed; longer loses the loop.
- The end card holds at least 1.9 seconds after the last word.
- No fade from zero at a scene start: the pipeline cuts, so a fade flashes an empty frame. A small y or scale nudge is allowed.

## المدفع

- المدفع بيضرب. في كل ريل وفي كل مكان بيظهر فيه المدفع: ومضة ذهبية قصيرة + صوت ضربة واحدة، مع ظهور اللوجو في كارت الختام. مش عنصر ثابت. (قاعدة حمادة، ٢ يناير ٢٠٢٧ — «دا قاعده» و«مش اقتراح».)
- الإعلان في المانيفست: `end_card.cannon_fired: true` · `end_card.cannon_flash_sec` = **لحظة الضربة بالثانية من أول الريل** · `end_card.brand_word_sec` = **لحظة ظهور ونطق «رمضان كريم»** · `end_card.cannon_sound` = مسار ملف صوت معلن في `files[]`.
- **الضربة مع الكلمة، مش أي لحظة:** `|cannon_flash_sec − brand_word_sec| ≤ ٠٫١٥ ثانية`. الفرق أكبر = FAIL، و`brand_word_sec` الناقصة = FAIL مش تخطّي. (حمادة، ٢ يناير ٢٠٢٧: «وطبعًا عارف إنه بيضرب مع كلمة رمضان كريم كتابةً ونطق».)
- **الفحص البكسلي** في `tools/gate.py: check_cannon` — مش بيثق في الإعلان: بياخد الفريم عند اللحظة المعلنة، ويقيس نافذة **٤٠×٤٠** حوالين فم المدفع من `tools/reel/templates/logo-muzzle.json` (الإحداثي نسبي فبيشتغل على أي مقاس؛ القالب اللي مش مسجّل = فشل، مش تخمين).
- **شرطين للضربة، والاتنين لازم يعدّوا:** لمعان نافذة الفم **≥ ١٥٠** · و**≥ ١٫٦ ×** لمعانها في آخر فريم نضيف قبلها بـ٠٫٢ ثانية. (المرجع المعتمد: ١٠١٫٥ نضيف ← ٢٢٦٫٧ ذروة.)
- **قيد التغطية جوه صناديق اللوجو، مش على الفريم كله:** `logo_box` (الشعار الكبير) و`link_box` (سطر اللينك تحت) في نفس سجل القوالب — زي الفم بالظبط، والقالب اللي مش مسجلهم = FAIL. الشرطين على كل صندوق: تباين البكسلات جواه **≥ ٨٥٪** من النضيف، ولمعان الصندوق ما يتحركش أكتر من **±٦٥**. السبب: فلير موضعي بيغطي الشعار **بيرفع** تباين الفريم كله (أبيض على أخضر)، فالشرط القديم كان بيعدّي وهو مغطي. والتباين لوحده بيمسك التغطية الكاملة بس — تغطية نص اللوجو بترفعه، فشرط اللمعان هو اللي بيمسكها. التسامح ±٦٥ محسوب من قياسات حقيقية: ضربة سليمة على الشعار +٤٦٫٩ · أصغر تغطية غير شرعية +٨٥٫٤ · تغطية كاملة +١٥٥. وسطر اللينك فحص تالت مش بديل: تغطيته لوحده = FAIL.
- الأداة اللي بترسم الضربة: `tools/reel/cannon_signoff.py`، والـfixture `tools/reel/fixtures/endcard_muzzle.png` (فم المدفع فيه ١١٠,٩٠ مقابل ٦٦٨,٧٩٠ في الفريم). الفحص بيقيس مخرَجها، مش بيصدّق الإعلان.
- تنفيذ الإفكت نفسه مش في الريبو ده — الريلز بتتعمل في ريبو البنية التحتية، والبوابة هنا بتمنع أي ريل بضربة غلط أو بدون ضربة.

## Covers — one generator (tools/covers/mk_cover_band.py)

- أي تصميم أو غلاف بيطلع مننا بيطلع بأربع مقاسات، من نفس المولّد (`tools/covers/mk_cover_band.py`)، ونفس التصميم في الأربعة — نفس الترتيب ونفس أوزان المسافات، ومقاس الخط بيتظبط على مساحة كل مقاس:
  - ١٢٨٠×٧٢٠ — غلاف يوتيوب.
  - ١٠٨٠×١٩٢٠ — ريلز / ستوري / تيك توك / شورتس.
  - ١٠٨٠×١٣٥٠ — كارت صفحة فيسبوك (٤:٥).
  - ١٠٨٠×١٠٨٠ — مربّع (جروبات وواتساب).
- ممنوع أي مقاس يتعمل برّه المولّد، وممنوع مقاس يطلع لوحده: التوليد بيطلع الأربعة مع بعض أو مفيش.
- اللوجو هو ملفه الأصلي بنسبته، بالمدفع والعجل برّه الحلقة — ممنوع قص، ممنوع ماسك، وممنوع إعادة رسم.
- مفيش سطر نسبة (حديث/آية) إلا بنص مطابق لنص موثّق في `tools/covers/verified-texts.json` بنفس المصدر. مفيش نص موثّق = مفيش سطر نسبة. الحارس في المولّد بيفرضها: نص مش في الملف أو مصدر مختلف أو نص بلا مصدر أو مصدر بلا نص = رفض قبل ما يطلع أي ملف، والاختبار السلبي في preflight بيثبت الرفض.
- العدّاد لازم يبقى الجملة كاملة: «باقي ٣٦ يوم» — «باقي» + رقم + «يوم».
- **المدفع بيضرب في كل غلاف** (قاعدته، ١ يناير ٢٠٢٧: «مش المدفع بيضرب»). المدفع في اللوجو ساكن، فالمولّد بيرسم ضربة عند فم الماسورة: هالة + أشعة + حلقة صدمة + دخان خفيف بيتصاعد، على محور الماسورة (٢٠٨°)، حوالين اللوجو مش فوقه ومش جوّاه. الفلاش بيتولد في المولّد نفسه — ممنوع صورة جاهزة، وممنوع تعديل على ملف اللوجو، وممنوع لوجو من غير ضربة. **الشكل المعتمد هو الفلاش الخفيف** (اختياره، ١ يناير ٢٠٢٧: «هاديه» ثم «احسن» على `cover-37-light`): هالة وأشعة قصيرة ودخان خفيف، مفيش حلقة صدمة ساطعة. مفيش خيار تاني في الكود: لا نسخة أقوى ولا بارامتر للشكل، و`COVER_MUZZLE_FX=off` موجود للاختبار السلبي بس. الفحص بيقيس لمعان الفم بالبكسل في الأربع مقاسات (الخفيف ~١٣٣، من غير ضربة ~٨٤، الحد ١١٠).
- رقم أي عيّنة بتتعرض عليه = رقم الشاشة في اللحظة اللي بتتعرض فيها. رقم أي غلاف رايح لسلوت نشر = رقم السلوت (مغرب القاهرة). الاتنين صح، وكل واحد في وقته — والفرق بينهم يوم واحد بيتحسب، مش بيتخمّن.

## Language

- A hadith, a Quranic verse, the narration of a prophetic dialogue, and any quotation are written and spoken in fuṣḥā, verbatim, with their diacritics, exactly as the official source prints them. Never paraphrased, never reworded, never from memory.
- Our own words — commentary, explanation, the caption, the on-screen line we wrote ourselves — are Egyptian colloquial. Not fuṣḥā, and never a mix of the two inside one sentence.
- One piece may carry both registers, split by part: the quoted line in fuṣḥā, the explanation around it in Egyptian.
- Only the quoted religious line takes full diacritics. Our own words carry none.
- Never end a negation with ـش: «ما عندي» not «عنديش», «ما فيه» not «مفيش», «ما بحب» not «مابحبش».
- Spelling he has corrected: «تهنئتك» with a hamza, not «تهنيتك»; «باقي» with a ي, not «باقى».
- Egyptian in the soul too, not only in the words: short sentences, direct, warm, no filler and no speech-making tone.

## Voice and video

- One fixed voice, and it is fixed in the pipeline, not chosen per reel: the Egyptian male voice of the approved daily reels — the `voice.wav` the day's package carries. The render takes no voice-name parameter; it reads the day's approved file and refuses to run without it, so a second voice cannot slip in through a variable. Changing the voice needs his written OK, and nobody else's (his decision, 28 Dec 2026: «الصوت المثبت بتاع الريلز اليومية، مش أي صوت جديد»).
- Nothing else speaks for us: no second narrator, no other TTS engine, no voice picked because it sounds closer to a reference. On 28 Dec 2026 samples voiced with an AI Studio model came back with «التشكيل والنطق مش هما دول بتوعنا» — a different engine is a different voice even when both are Egyptian men.
- Every spoken line appears on screen as text, in sync with the words.
- Every reel and video carries our own voiceover. A silent video is not finished: it is not delivered, not even as a draft for his look.
- The text handed to the voice is fully vocalised (مشكول) word by word before generation, and the finished file is transcribed and compared to that text before any edit or scheduling. A wrong word means a re-record, not "close enough".
- The on-screen text matches the narration line by line. A card never carries a line the voice does not say, and never a line from an older script.
- The end card is spoken as well as printed: «رمضان كريم» and «كل عام وأنتم بخير» are heard, not only shown.
- The bed under the voice is a quiet natural sound — rain, wind, water, birds — never music (his decision, 22 Dec 2026: «صوت هادي مطر طبيعة أشياء مثل ذلك»). It sits well under the voice, with the sound's source and licence in `CREDITS.md` and the credit line at the end of the video and in the caption. Any other sound must be free-licensed and listed in `CREDITS.md` before it ships.
- No third-party footage, music, song or voice in our videos. A reference reel is read for its format only; its clips, audio and words are never reused.
- Videos close on the logo end card with the link inside it, then the Facebook and TikTok buttons under the link.
- **No audio without a written licence.** No video carries recitation or any third-party audio unless that source's licence is written down and allows reuse inside a published video. If it is not written, the audio is our own voice. Credit is not permission.

## المراجعة الكتابية واللغوية قبل أي تسليم

- قبل أي حاجة توصل لحمادة — ريل، كارت، كابشن، بوست — مراجعة كتابية ولغوية كاملة: الحروف، والتشكيل، والجمل، والنقاط، وعلامات الترقيم، والمسافات. مش الصوت بس، ومش الشكل بس (قاعدته، ٢٨ ديسمبر ٢٠٢٦: «المراجعه والتدقيق الكتابي واللغوي»).
- المراجعة خطوة إجبارية في مسار الريل اليومي، مش تفضيل: الباقة متتسلّمش قبل ما حد غير اللي كتب النص يقراه كلمة كلمة ويوقّع. لو مفيش توقيع، الباقة واقفة.
- المراجع بيقرا النص بصوت عالي ويقارنه بالمسودة سطر بسطر. أي فرق في حرف أو تشكيل أو نقطة أو ترقيم = FAIL، مش «قريب كفاية».
- التوقيع بيتسجل في `manifest.signoffs.text`: اسم المراجع + الوقت + بصمة `sha256` للنص اللي راجعه بالحرف. لو النص اتغير بعد التوقيع، البصمة مش هتطابق والتوقيع بيسقط.
- المراجعة دي فوق البوابة الآلية مش بدالها: البوابة بتفحص القواعد، والمراجع بيقرا المعنى واللغة. الاتنين مطلوبين.

## Reels

- Structure: content card or cards, then the counter card, then the end card. One reel a day, not two.
- The counter is merged into the religious idea: the number shows briefly before the end card, not as a reel of its own.
- The cover frame is inside the video, in the first second, before the hook: the hook line and the logo, no number.
- The hook lands in the first three seconds, and the first Arabic word of the reel is not a number.
- Scene boundaries come from the voice's own silence map, never from the eye.
- Length is 20 to 30 seconds. Shorter reads rushed; longer loses the loop.
- The end card holds at least 1.9 seconds after the last word.
- No fade from zero at a scene start: the pipeline cuts, so a fade flashes an empty frame. A small y or scale nudge is allowed.

## المدفع

- المدفع بيضرب. في كل ريل وفي كل مكان بيظهر فيه المدفع: ومضة ذهبية قصيرة + صوت ضربة واحدة، مع ظهور اللوجو في كارت الختام. مش عنصر ثابت. (قاعدة حمادة، ٢ يناير ٢٠٢٧ — «دا قاعده» و«مش اقتراح».)
- الإعلان في المانيفست: `end_card.cannon_fired: true` · `end_card.cannon_flash_sec` (رقم بين ٠٫١ و١٫٥) · `end_card.cannon_sound` (مسار ملف صوت معلن في `files[]`). البوابة بتقرا الإعلان وبتتأكد من الصوت، ومش بتقيس الإفكت البصري.
- تنفيذ الإفكت نفسه مش في الريبو ده — الريلز بتتعمل في ريبو البنية التحتية، والبوابة هنا بتمنع أي باقة ريل بتعلن العكس أو بتنسى الإعلان.

## Covers

- Every cover comes in four sizes from the one generator, never one size on its own: 1280×720 (YouTube), 1080×1920 (reels / Shorts / TikTok / story), 1080×1350 (Facebook page card, 4:5), and 1080×1080 (square, groups and WhatsApp). Same design in all four, and a size made outside the generator is a defect.
- The cannon fires in every cover: the generator draws a muzzle flash on the barrel axis, around the logo and not over it. The approved look is the light flash he picked on 1 Jan 2027 (halo, short rays, faint smoke, no bright shock ring), and the code carries no second option. The flash comes from the generator itself, never from a pasted image and never from editing the logo file, and a render without it fails the pixel check in preflight.
- A sample shown to him carries the number on screen at that moment; a cover headed for a publish slot carries that slot's number (Cairo maghrib). Both are right, each at its own time.
- Inside the band, top to bottom: the logo, the hook on two lines, a gold divider, the ayah or hadith with full diacritics from the source, the source line, «X يوم على رمضان ٢٠٢٧», and the link.
- The same file cropped to the band and scaled to 1080×1920 is the vertical Short frame. The band is exactly 9:16, so that crop is exact and the frame is not drawn twice.
- The number is not the design; the hook and the quoted text carry it. A counter-only cover is a defect.
- Every cover's text comes from that video's own description, never from `content.json`: the two do not match, and a day's hadith on another video's cover makes the cover lie about both.
- A video with no ayah or hadith carries the hook, the counter and the link, with no quote or source block.
- Owner's wording (26 Dec 2026): «قاعدة الغلاف (يوتيوب وكل منصة): الغلاف ١٢٨٠×٧٢٠ فيه كادر دهبي مدوّر بزوايا معينات، والمحتوى كله جوه باند عمودي ٩:١٦ في نص الكادر (٣٦٠×٦٤٠). الباند من فوق لتحت: اللوجو، الهوك سطرين، خط فاصل دهبي، نص الآية أو الحديث بالتشكيل من المصدر، سطر المصدر، «X يوم على رمضان ٢٠٢٧»، واللينك. نفس الملف لما يتقص الباند على ١٠٨٠×١٩٢٠ يطلع فريم عمودي صح للشورت. الرقم مش أساس التصميم؛ الأساس الهوك والنص. نص كل غلاف يتأخد من وصف الفيديو نفسه، مش من content.json.»

## Cards

- A card that quotes a hadith carries the full wording with its source and grade; dropping a word changes the hadith.
- ﷺ does not go into card text: no Arabic font we ship has the glyph. Write «صلى الله عليه وسلم».
- Noto Kufi's shadda reads as a shin and its ٥ reads as a ٠ at card size. Any line with diacritics, and any source line with a number, is drawn in Noto Naskh Arabic Bold.
- No YouTube icon or wordmark on any card, cover or frame.
- The time inside the picture matches the time the words describe: fajr, afternoon, maghrib, night — never daylight over a maghrib line. Iftar is maghrib with the sun going down; suhoor is fajr, before the light. A picture whose light contradicts the line is a defect, and the gate checks it automatically on the sky colour, the light and the shadows. (His rule, 1 Jan 2027.)
- Every card is rendered at full size and looked at with the eye before it is sent. Coordinates and a passing script are not a check.
- النص المعلن في `manifest.screen_text` لازم يوصف اللي على الأصل بالحرف: سطر معلن ومش على الأصل = FAIL، وسطر على الأصل ومش معلن = FAIL. (الفحص: `check_screen_text` — بوابة `gate:check_screen_text`.)

## Religion and facts

- Official sources only: دار الإفتاء المصرية (Dar al-Ifta) and الأزهر الشريف (Al-Azhar). No news sites, no blogs, no fatwa of our own, no claim we can't source.
- Prayer times follow the Egyptian General Authority of Survey (الهيئة المصرية العامة للمساحة) printed imsakiyya exactly: their reference, their table, cell by cell. `node tools/imsakiyya/check.mjs` compares the built table against their published rows; a governorate that reads `differs` is a bug to fix, not a rounding style. His rule, 18 Dec 2026. (Measured: rounding to the nearest minute matches 24 of the 25 published governorates; truncating to the minute drops it to 19, so the computation keeps rounding.)
- Moon-dependent dates are announced, not predicted. Until Dar al-Ifta announces, the date is "تقديري" and the source is named. Never present an unconfirmed start day as fact; ask the audience instead.
- No folk etymology or weak narration dressed as fact. A hadith or a dua goes out only with a source and grade we can defend.
- Quran text is Tanzil Uthmani, stored unaltered with its notice. Never retype, edit or reorder it.
- Religious text is copied, never typed: a hadith or ayah is pasted from the approved source we already store (dorar.net / sunnah.com / Tanzil) with its tashkeel exactly as it is there, then compared character by character against that source. Hand-written tashkeel on a hadith or an ayah is a defect even when it reads correctly (his rule, 28 Dec 2026: «التشكيل مش منسوخ من نصنا المعتمد»).
- Our own words carry no tashkeel at all. Diacritics belong to quoted text only, and the quote goes in `manifest.quoted_text` so the gate can tell the two apart.
- **مفيش نسبة على نص مش متحقق.** اسم المصدر مش دليل: أي نص جنبه «صحيح مسلم» أو «رواه البخاري» أو بين ﴿﴾ لازم يكون النص المقتبس نفسه معلن في `manifest.quoted_text`، ومصدره ووقت التحقق مسجلين في `script_rules.quote_source` و`script_rules.quote_verified_at`. السبب: ١ يناير ٢٠٢٧ عيّنة اتبعتت لصاحب المشروع فيها سطر «صحيح مسلم» تحت نص مؤقت كتبه المهندس لقياس المسافات — فالسطر كان بيبان حديث وهو مش حديث. التطبيق: عيّنة أو معاينة تتبعت لصاحب المشروع بتاخد نفس المسار — `python3 tools/gate.py --package <dir>` قبل الإرسال، والعيّنة مش استثناء. الفحص: `gate.py: attribution` (من ٢ يناير ٢٠٢٧).

## Numbers

- Every number in a post matches the live counter at the moment it posts: never from memory, never from a fixed clock time. The counter drops one number a day at Cairo maghrib, computed for that date.
- Anything publishing within five minutes of maghrib is checked on the live page, not by a script.
- Wording is "باقي" ("باقي على رمضان ٥٧ يوم"), never "فضل".
- الرقم المخبوز في صفحة الموقع لازم يساوي المحسوب من `countdown-core.js` لنفس اللحظة — أي فرق = عيب. (الفحص: `tools/static/check-countdown.mjs` — بوابة `countdown`.)

## Posts and captions

- Every post points at the counter and one of its services, and at all five places: the site, the Facebook page, the Facebook group, TikTok `@ramadankarym`, and Instagram `@ramadankarym2027`.
- Every caption ends with the arrow line 👇 then 🔗 https://ramadankarym.github.io/, then the hashtag set. Keep it short: Meta flags long captions with many tags, which is why the set went from 8 to 5 in December 2026.
- The counter is mentioned inside a natural sentence, worded for each platform, never as a separate line at the end and never twice in one caption.
- A caption that carries recitation puts the audio source next to the reciter's name: «المصدر: MP3Quran» or «المصدر: Quran Foundation (quran.com)».
- Nothing is published or posted without his explicit approval. Deliver the file and the caption, show a preview, and wait for his yes.
- كل كابشن مجدول لازم يقع جوّه حد منصته من `schedule/posts.json` — كابشن أطول من الحد = FAIL. (الفحص: `check_caption_limits` — بوابة `gate:check_caption_limits`.)

## الساعات والكرونات — التاريخ بيتحسب من السلوت، مش من ساعة الرن

جيتهاب بيتأخر في تسليم الـcron: في الريبو ده التأخير وصل **٢–٦ ساعات** (رن مكتوب له ٢١:٣٠ وصل ٠١:٥٩Z، ورن ٢١:٠٠ وصل ١٢:٥٢ ص السبت). وده مش هيتصلح بكود عندنا.

**القاعدة:** أي فحص أو جدولة بتعتمد على «النهاردة» بتحسبه من **السلوت اللي بتتحقق منه**، مش من ساعة الرن. قبل السلوت = ليلة امبارح، بعده = ليلة النهاردة. الحساب في `tools/lib/slot-date.mjs` (`slotDate`)، وأي سكربت جديد بيحتاجه يستوردها.

**ليه:** ١ يناير ٢٠٢٧ حارس سلوت يوتيوب اشتغل ٣:٥٩ ص القاهرة، سأل «فيه شورت النهاردة؟»، والنهاردة لسه ما بدأش — ففشل كل ليلة لسبب مالهوش علاقة بالنشر، وفتح Issue كاذب. نفس النمط كان في `verify-post-status` و`schedule-posts` و`post-to-buffer-tiktok`.

**الحارس:** `tools/workflows/clock-date-guard.mjs` بيفشل لو أي سكربت بياخد تاريخ من `new Date()` من غير ما يستورد `slot-date.mjs` أو يعلّم السطر بـ`clock-date-ok: <السبب>`. متوصل بالـpreflight.

**الكرونات:** UTC صريح من غير مفتاح `timezone` (مفيش دليل إن جيتهاب بيقراه)، وكل سطر وراه تعليق بالوقت المقابل بالقاهرة. في الصيف مصر UTC+3 فالوقت بيبقى متأخر ساعة — ده متوقع ومكتوب في كل ملف.

## Publishing ownership
The site repo's GitHub Actions workflows own Facebook Page posts, Instagram reels and the Telegram mirror, calling the Graph API and the bot API with tokens held in repo secrets. TikTok is the one exception: it is published through Buffer (free plan, one TikTok channel, OAuth connection, API key in repo secrets) because TikTok's Content Posting API publishes publicly only for audited apps and its audit rejects single-account tools. No paid tool, plan or credit may be used for publishing; every route must run on a free tier, and no platform may be reached by logging in with a password, only OAuth, API keys or repo secrets. If a provider closes its free tier, throttles, or a token/key expires, the owning workflow must fail loudly (never silently skip), the fallback is the platform's own scheduler with a manual upload, and the owner hears about it the same day.

## اللي يوصل حمادة

**إيه:** اللي بيوصل حمادة حاجتين بس: **قرار مفيش بديل ليه**، أو **شغل خلص وجاهز**. أي مشكلة إحنا قادرين نحلّها بنفسنا بتتحل ومش بتوصلوش. (قاعدة حمادة، ١ يناير ٢٠٢٧.)

**ليه:** «إحنا كل يوم بنلاقي مشاكل». في يوم واحد وصلته ٤ وقفات في حارس الدمج، ولبس في ربط يوتيوب، وكلمة «شغال» اتقالت قبل التأكد. كل واحدة منهم كانت مشكلة داخلية، وكل واحدة كلّفته وقت وقلّلت معنى اللي بيوصله.

**إزاي:**

**قرار بيوصل** — لما كل الخيارات شغالة ومفيش واحدة أصح، والقرار بيفرق في حاجة بتخصه:
- محتوى أو نص بيتنشر باسمه.
- فلوس، أو حساب، أو صلاحية.
- شكل أو صوت أو نبرة.
- حاجة مالهاش رجعة (رفع، نشر، حذف).
- تعارض بين قاعدتين من قواعده.

**شغل داخلي ما بيوصلش** — كل اللي إحنا قادرين نحسمه بدليل:
- عيب في كود أو في فحص: بنصلحه، وبنكتب بند في `ERROR-LOG`، ومش بنقول «لقينا مشكلة».
- حارس أحمر: بنشوف السبب ونصلحه، وبنقول النتيجة لما تبقى خضرا.
- إعداد أو توكن أو workflow: بنعمله وبنختبره.
- اختيار تقني (طريقة الدمج، مكتبة، ترتيب خطوات): بنختار ونكتب السبب في الكوميت.

**الحالة ما بتوصلش** — «شغال» أو «تمام» أو «بنجرب» قبل وجود دليل. اللي بيتبعت يا إما لينك أو سكرين أو رقم تشغيل بيثبت إنه خلص، يا إما سؤال واحد محدد.

**الفحص:** `tools/reports/claim-check.mjs` بيمسك أي ادعاء («شغال/تمام/خلص/اتصلح/نجح») في سطر من غير لينك أو رقم تشغيل أو sha أو مسار سكرين، وبيتأكد إن سطر `[evidence]` في وصف أي PR فيه دليل حقيقي مش كلمة. شغّال في preflight على وصف كل PR. الفحص ما بيقدرش يحكم «ده قرار ولا مشكلة» — ده حكم إنساني — بس الدليل ميكانيكي وبيتفحص.

## Repetition

- No wording repeats inside 30 days. A line 85% or more similar to one already used counts as a repeat.
- No pattern repeats inside 5 days, and only with new wording when it does.

## الخطأ بيتحول لاختبار

- كل خطأ بيتصلح بيتحول لاختبار دائم. بند `docs/ERROR-LOG.md` بياخد `- **الاختبار:**` — اسم اختبار موجود في الريبو بصيغة `<ملف>::<اسم الحالة>`، مش وصف نية. (قاعدة حمادة، ٢ يناير ٢٠٢٧: «وخلينا كل يوم نلاقي أخطاء اتحلت وبترجع تاني».)
- بند «اتصلح» تاريخه **٢٠٢٧-٠١-٠٣** أو بعده من غير اختبار موجود = **FAIL** في preflight (`tools/errorlog/test-guard.mjs`).
- البديل الوحيد لحالة مش قابلة للأتمتة: `مش قابل للأتمتة: <سبب محدد>` — سبب بكلام واضح (إيه الحكم وإمتى واتفحص إزاي)، مش «صعب».
- البنود الأقدم من ٢٠٢٧-٠١-٠٣ مسموح فيها `مفيش — قبل القاعدة`، وبتتحسب **دين** في تقرير الجمعة، والرقم لازم ينزل لصفر.
- **الاختبارات نفسها محمية:** `tools/guards/tests-inventory.json` فيه اسم كل اختبار وعدده، وpreflight بيقارن. أي اختبار اتشال أو اتغيّر اسمه = **FAIL** باسمه. الإضافة مسموحة، والتحديث المقصود بـ`--write`.
- **مفيش اختبار وهمي:** اختبار بيدّعي إنه بيحمي حاجة مش بيحميها أسوأ من مفيش.

## People in images

- Ordinary, generic people are allowed in images and video, with every tool and style available to us.
- Two things are forbidden: depicting or imitating a real, identifiable person, and any figure that reads as a religious figure (a prophet, a companion, a man of religion marked as one), or any visual hint of one.
- Anyone who appears is an ordinary, unspecified person, with no religious marker.
- Any woman or girl in an image wears the hijab: no visible hair in any image we use. If no image meets the condition, take the woman out of the frame. (His rule, 1 Jan 2027.)
- No decorative or neutral picture. The image carries the meaning of the line it sits with: if the words say iftar, the picture shows sunset; if they say suhoor, the picture shows dawn. A pretty picture that says nothing about the line is a defect, and if no image carries the idea, the line changes, not the picture.
- No bottle, and no pouring, whatever the drink. Pouring from a bottle into a glass reads as serving alcohol in any context, and so does a bottle standing beside a glass: the scene carries the meaning, not the object. Water and dates go on a warm home table, or in a glass that is already full. A plastic bottle with a brand label is banned on its own, because it is branding and it is not a table. (His rule, 2 Jan 2027.)
- A bottle is a block in `props.py` at any confidence, and so is a bottle with a person in the frame: the detector reads the pouring hand as a signal, not just the object. (2 Jan 2027.)
- A machine verdict can be overridden by a human who actually looked, but only with a full record in `library.json`: `human_review.by`, `.at`, `.reason`, `.evidence`. No anonymous exemption, and it shows in the gate log on every run. The exemption is tied to the image's hash, so a changed image loses it. (2 Jan 2027.)
- The same image never appears in two different posts. A repeated picture is a repeat even when the words are new.
- كل صورة بتدخل مكتبة الصور لازم تصنيف ناسها مسجّل وقت الدخول: مفيش ناس · رجالة · ستات · مختلط. وأي صورة فيها ستات لازم تتسجل بحجاب (`--hijab-ok`). صورة بتتستخدم في باقة ومفيش لها تصنيف = FAIL، وصورة فيها ستات من غير تسجيل حجاب = FAIL. (`tools/images/gate.py --declare-people` للتسجيل.)

## Money

- Zero spend until the project earns. Free tools, free tiers and free licences only: no subscription, no paid API, no custom domain, no "small" upgrade.

## Privacy

- No accounts of our own, no sign-up forms, no payments, no uploads. No cookie beyond the cookie-free GoatCounter counter, Google Analytics' own cookies (`_ga`, `_ga_G-QSDY2V3R1E`), which a visitor can block in browser settings, and Microsoft Clarity's own analytics cookies (`_clck`, `_clsk`, and Microsoft's `MUID`), which are set only after the visitor agrees; Clarity masks input fields and drop-downs in every mode, its default masking mode hides numbers and email addresses, and `/privacy/` says so. Pi sign-in is the one exception and it is optional: it works inside Pi Browser only, Pi hands the site the visitor's Pi username and an app-local uid, and the site keeps them on the visitor's device. No access token is stored, no server of ours is involved, and signing in unlocks nothing. Video, audio, names and location stay on the visitor's device.

## The repo and the site

- The live site and this repo stay in sync. Nothing is changed live without landing here.
- The imsakiyya has a guard: `node tools/imsakiyya/guard.mjs`. It fails if the hub and the governorate pages stop sharing one template and one logic file, if «ساعات الصوم» leaves its cell under «الظهر», if the fasting value stops being Maghrib minus Fajr, or if more than one time is highlighted. It runs on every commit that touches `imsakiyya/` (`.githooks/pre-commit`) and in CI on every push and pull request. Never commit `imsakiyya/` pages without running the build first.
- `main` is protected by a ruleset: no force pushes and no deletions. Direct commits are still allowed, so the web editor and the automated commits keep working.
- Arabic and English stay in step: a new page or feature ships in Arabic and gets its `/en/` counterpart.
- `CREDITS.md` is updated with every asset added.
- The QR code is generated, never hand-drawn: `python3 tools/qr/make.py` writes `brand/qr-site-*.png` and `.svg`, and every generated file is decoded with a different library than the one that drew it before it is used. **A custom domain means every printed code is wrong**: change `SITE` in `tools/qr/make.py`, regenerate, and replace `brand/qr-site-*` in the same commit.
- **Analytics have one scope.** Clarity's tag — and its consent bar, whose text is Arabic — loads on Arabic pages only: a bar in Arabic over a French, Turkish, Urdu, Indonesian or Russian page is a defect (31 Dec 2026, `/fr/`). The GoatCounter counter loads on every page from `/gc.js`, which shows no bar. `node tools/analytics-check.mjs` enforces both and refuses a page with no counter; the two `/embed/counter/` pages carry neither. `tools/id/build.mjs` generates the `/id/` pages and carries its own GoatCounter line (PR #288), so any change to `/id/` pages after 31 Dec 2026 keeps that generator and this check in step: the generator emits it, the check proves it.
- Every page carries the WhatsApp share line: `<script src="https://ramadankarym.github.io/share-wa.js?v=1" defer></script>` before `</body>`. A new page gets it with `node tools/share/apply.mjs`; the pre-commit hook runs `--check` and refuses a page without it. The two iframe counter pages under `/embed/counter/` are the only exceptions. Every page also gets a line in `sitemap.xml` (the embed counter itself stays `noindex`).
- **مفيش إعادة تقديم لملف خريطة موقع في Search Console.** لو الصف ظهر «تعذّرت قراءة خريطة الموقع» أو «تعذّر جلب الملف»، إعادة التقديم بتختم الصف بتاريخ جديد وتعيد الحالة نفسها، ومش بتخلي جوجل يقرا الملف. اتأكد من الملف من برّه الأول: `curl` بنفس User-Agent بتاع جوجل، لازم ٢٠٠ و`application/xml` و`<urlset>` سليم وكل `<loc>` جوّاه بيرد ٢٠٠. ولو الملف سليم، سيب الصف زي ما هو. الدليل: ٣١ ديسمبر ٢٠٢٦، إعادة تقديم `sitemap.xml` الساعة ٩:٥٢:٥٤ ص رجّعت «تعذّرت قراءة خريطة الموقع» في أقل من دقيقة، بعد ما جوجل جلب نفس الملف بنجاح الساعة ٩:٥١:٥١ ص في الاختبار المباشر.
- Don't delete a page the site links to or Google has indexed; redirect instead.
- أحدث بوست في المدونة لازم يبان على صفحة المدونة، ومفيش حالة فاضية. (الفحص: `tools/guards/blog-latest.py` — بوابة `blog-latest`.)

## Definition of done

Every change passes one command before anyone hears «خلصت»: `node tools/preflight.mjs`. It scans every page in the site, not the front page alone: shared files must reach every page of their family with the same version, every internal link must resolve, every indexable page must be in `sitemap.xml` and every sitemap URL must resolve, and the imsakiyya guard and the WhatsApp line run with it. Red means not done. The same command runs in CI on every pull request (`.github/workflows/preflight.yml`), and nothing is merged while it is red: the `preflight` check is required on `main`.

- **Every page family, not the front page.** A change to a shared stylesheet, header, footer or script is applied to every page that carries it: the home page, `/en/`, the imsakiyya hub and all its governorate pages, `days/`, the language copies, and the standalone pages. Name the families you touched and the ones you left, and say why. A change verified on `index.html` alone is not verified: on 19 Dec 2026 the gold and type change went live while every imsakiyya page kept the old look.
- **"Live" means the live URL, checked.** After a merge, open the real page and confirm the browser actually got the new file (the version on the page, a 200 from that exact file), then look at the rendered page at phone and laptop width. A finished deploy is not the check.
- **Numbers are read, not eyeballed.** Any number taken from a page (the counter, a fasting time, a count of days) is read from the page text or the DOM and converted by code. Never read Arabic-Indic digits off a screenshot: on 19 Dec 2026 a healthy page was reported broken because its digits were misread by eye.
- **Independent review.** Whoever did the work does not sign it off. A second agent runs `node tools/preflight.mjs` itself, looks at the evidence, and comments on the PR with `<!-- review:PASS sha=<head sha> by=<its name> -->`. `.github/workflows/review-check.yml` turns that comment into a `review` status on that exact commit, and `review` is required on `main`; a new commit starts with no status, so it needs its own review. `tools/pr-gate.mjs` holds the checklist in `.github/pull_request_template.md` and `preflight` is required too. What the status proves is that a review was recorded on that commit, not who wrote it: every commit and comment here goes through one GitHub account, so «the reviewer is someone other than the author» is a team rule the marker records, not something the code can prove.
- **Anything that reaches him, not only code.** Before a message to him says «خلصت» or «نزل لايف», a second agent checks the claim against the source itself (the live page, the file, the deployed commit), and the message carries the evidence. For repo work that check is the review comment on the PR; for a card, a video, a caption or a report it is a second agent looking at the thing before it is sent. The one who reports is not the one who confirms.
- **Evidence, or it did not happen.** A screenshot of the real page, a link that opens the thing itself, or the preflight output. «اتأكدت» without evidence is not a check.
- **Gates on what reaches him, and their state.** Written down so anyone reading knows a gate is off for a reason, not forgotten:
  `card-render` (pixel size + frame edge; needs the image only, wired into the daily package; the preview record `previews.json` is not produced by the pipeline yet, so it runs `--pixel-only`) ·
  `text-diff` (drawn text = source, character by character; needs `card-text.json` + `source_file`, runs when they exist) ·
  `delivery-evidence` (needs a `<file>.check.json` or a package-level `delivery-check.json` from a second agent, and covers every delivered file — text, images and video, not only `.txt`; wired, and it stops delivery as soon as the pipeline produces the records — until then it is skipped and the log prints `—`, never a tick) ·
  `no-names` (scans the whole repo; wired into the package gates too) ·
  `image-gate` (needs 20+ images in `tools/images/library.json`; warn below 20, blocking above, the content agent's policy) ·
  `blog-latest` (daily, 9 PM Cairo, independent of the package).
- **Errors are logged the same night.** Every mistake that reaches him goes into `INCIDENTS.md`: what he was told, what was true, the cause, and the rule or check that changed. `node tools/weekly-report.mjs` builds the weekly report from it every Friday at 21:00 Cairo.

## المحاكي (`emulator-android8.yml`)

الوظيفتين في الـworkflow مالهمش نفس المعنى، وخلطهم بيسلّم عيب مش موجود.

- **أندرويد ٨ (API 26) = «بتفتح ولا لأ» بس.** الصورة دي بتيجي بكروم ٥٨ من ٢٠١٧، والموقع بيستخدم ES modules، فكروم ٥٨ بيرمي `Unexpected token import` والجافاسكريبت ما بتتنفّذش خالص. الصفحة بتترندر (الفورم بيظهر في الصورة) بس أي سلوك جافاسكريبت مش موجود. **فالمحاكي ده مش صالح لاختبار أي حاجة فيها ES modules**، وأي نتيجة «مش شغال» طالعة منه مش دليل على عيب في الكود. (قياس ٣١ ديسمبر ٢٠٢٦: `Unexpected token import` على `/`، و`Unexpected token .` في pi-signin.js، و`globalThis is not defined` في gtag.)
- **أندرويد ١٣ (API 33) بكروم حديث = أقرب حاجة عندنا لكروما أندرويد حقيقي.** نفس القياس على `/` و`#creator`: صفر سطور `CONSOLE` أو `Uncaught` في اللوج.
- **ولا واحدة منهم بتحكم على تليفون حقيقي.** عيب `MediaRecorder` (webm من غير مدة، #301) سلوكه بيتغيّر بالعتاد: مشفّر الفيديو والرام. القرار النهائي على تليفون حمادة (Y6s، أندرويد ٩)، مش على المحاكي. مفيش داعي نصرف جولات Actions على صورة مش دليل.
- **التصوير في المحاكي بيتعارض مع لوحة كروم «Chrome notifications make things easier»** اللي بتغطي نص الشاشة في أول تشغيل. الضغط بالإحداثيات مش موثوق: الصورة بتطلع مصغّرة عن مقاس الشاشة الحقيقي (٨٠٤×١٤٢٩ لشاشة ١٠٨٠×١٩٢٠)، والضغطة بتقع في مكان غلط. لو حد احتاج صورة من المحاكي، الطريقة الصح `adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS` قبل تشغيل كروم.

## عريضة الاعتمادات اليومية

- كل اعتماد (قاعدة، رقم، نص، إغلاق PR) بيتكتب في `approvals/items.json` بالنص **بالعرف** ومعاه: الوقت، مين اعتمده، وفين اتنفذ. (طلب حمادة، ٢ يناير ٢٠٢٧ ٤:١٦ م: «إنت محتاج يتكتب لك عريضة يوميه بالتفاصيل إللي إحنا بنعتمدها».)
- ملف `approvals/YYYY-MM-DD.md` بيتولد من `items.json` بأمر `node tools/approvals/ledger.mjs --write` — **مش مكتوب بإيد**، وأرشيف الأيام اللي فاتت بيفضل في الريبو.
- البوابة بتقرا العريضة (`tools/approvals/ledger.mjs` في preflight) وتفشل لو: بند من غير وقت/نص/مين/فين · يوم فيه اعتماد ومفيش له عريضة · قاعدة عليها `approved_on` يوم ومش مغطاة ببند في عريضة اليوم ده · كود فحص دخل في يوم (في `INTRODUCED`) ومش مغطى ببند.
- القاعدة سارية من `2027-01-02`. الأكواد اللي دخلت قبله دين تاريخي، مش مخالفة.
- الغرض: اللي بيتقال في الشات يتكتب ويتحفظ ويتحقق منه — عشان محدش يقول «إنت نسيت» وتقدر ترجع لأي يوم وتعرف اتعتمد فيه إيه بالحرف.

## أخطاؤنا

سجل أخطائنا إحنا، الأحدث الأول. ده اللي أي وكيل بيقراه قبل ما يشتغل، والتفصيل الكامل لكل واقعة في `INCIDENTS.md`.

- ١٤ ديسمبر ٢٠٢٦ — ريل «آيات الصيام — البقرة ١٨٣» اتنشر بتلاوة عبد الباسط عبد الصمد من مصدر من غير ترخيص مكتوب، وجاله Content ID claim على يوتيوب (بيحجب روسيا وبيلاروسيا بس). القاعدة: مفيش تلاوة ولا صوت خارجي في أي فيديو إلا بترخيص مكتوب، وغير كده صوتنا إحنا. حمادة قرر يسيب الفيديو زي ما هو.
- ٢٦ ديسمبر ٢٠٢٦ — غلاف شورت اليوم اتعمل بتصميم غير المعتمد، لأنه مفيش مولّد واحد ولا قاعدة تصميم مكتوبة كانت متّبعة. القاعدة: أي غلاف من `tools/covers/mk_cover_band.py` وبس.
- ٢٦ ديسمبر ٢٠٢٦ — كوميت الجدولة اتكتب `queue(` بدل `queue:`، والكود بيختبر `startsWith('queue:')`، فالتشغيل قعد dry والجدولة ما حصلتش. القاعدة: بعد أي كوميت جدولة أتأكد من الـpost id في فرع الحالة.
- ٢٣ ديسمبر ٢٠٢٦ — سكربت بافر بياخد كابشن الريل من `text` بدل كابشن تيك توك، من أول يوم اشتغل. القاعدة: كابشن كل منصة من ملفها.
- ١٩ ديسمبر ٢٠٢٦ — إنستجرام مخرجش خالص يوم ١٩ ديسمبر. القاعدة: جارد يومي للسلوت.
- ١٣ ديسمبر ٢٠٢٦ — رقم حديث طلع معكوس (٣٢٠٦ بدل ٦٠٢٣) في شورت منشور. القاعدة: كل رقم إسناد يتشاف على الشاشة قبل النشر، ومفيش نشر من غير مراجعة وتدقيق.
## الدفع على `main`

مسارين (قرار Main ١ يناير ٢٠٢٧ ٤:٣٨ م، بعد قرار حمادة «الأصلح والأنفع للمشروع»):

- **كود وقواعد وفحوص** → فرع + PR + توقيع المراجع + دمج حمادة. مفيش استثناء.
- **الباقة اليومية** → رفع مباشر مسموح، بمسارات محدودة بس: `schedule-videos/` · `schedule-images/` · `schedule/posts.json` · `deliveries/<التاريخ>/` · `state/`.

المرجع الوحيد للليستة `tools/delivery/push-scope.sh`. الحاجز التقني `.githooks/pre-push` بيفحص المسارات ويرفض أي دفعة لـ`refs/heads/main` فيها ملف برّاها. فعّله في أي بيئة جديدة:

```
git config core.hooksPath .githooks
```

الـworkflow `main-push-guard` بيسجّل كل دفعة على main: الملفات، والباقات اللي دخلت ونتيجة بوابتها.

الاستثناء اليدوي `ALLOW_MAIN_PUSH=1 git push ...` لسه موجود — وميتعملش غير بقرار صريح ومسجّل في `docs/ERROR-LOG.md`.

## Experiments

A new treatment or an experimental version — an animated background, a new motion style, a new format — does not enter a daily package and is not published on any platform until it has passed the full delivery gate and the owner has approved it by name. An experiment never replaces the approved version of the day: the day ships the version he approved, and the experiment waits outside the packages. An unapproved experiment is never the fallback when the day's asset is missing or late.

The animated background waits for Sha'ban, when it begins.

Owner's wording (26 Dec 2026): «أي شكل جديد أو نسخة تجريبية — خلفية متحركة، حركة جديدة، فورمات جديد — مش بتدخل باقة يومية ومش بتتنشر على أي منصة قبل ما تعدّي بوابة الفحص كاملة وحمادة يعتمدها بالاسم. النسخة التجريبية ما تحلّش محل النسخة المعتمدة بتاعة اليوم. والخلفية المتحركة دي بالذات مستنية شعبان، أول ما يبدأ.»
