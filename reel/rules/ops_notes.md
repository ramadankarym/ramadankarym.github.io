
## Graph API diagnostics — never commit raw API answers (16 Dec, my mistake)
The page token lives only as the GitHub Actions secret PAGE_TOKEN on the public site repo, so any Graph test has to run inside a workflow. Meta's responses carry the token inside the paging URLs (previous/next). Writing a raw response to a file and committing it to a branch exposed the token on a public repo for about a minute before the branch was deleted.
Rules from now on:
- Never write a raw Graph response anywhere that is committed or logged. Extract only the fields needed and print those.
- Strip the token: `| jq 'del(.paging)'` or jq down to `.data[].values`.
- Never echo the request URL; keep it in a variable and never print it.
- Prefer a workflow that writes only numbers, and put those in a private destination (Slack DM), not in the public repo.
- Group insights has no API at all since the Groups API was removed in 2024: admin dashboard only, no export. His group is private, so nothing is readable anonymously either.
- Facebook in the cloud browser: anonymous reads only, never sign in. Automated Facebook sessions risk his personal account.

## PAGE_TOKEN sanity check (16 Dec)
A page token that works for insights and publishing is a PAGE token. Signs of the wrong one:
- length 300 = User token; the working page token was 220.
- insights return "#190 This method must be called with a Page Access Token" even though the page node reads fine.
- debug_token: `GET /debug_token?input_token=$T&access_token=$T` (a token may debug itself) returns `type` USER vs PAGE, `expires_at` (epoch; 0 = never) and `scopes`. `/me` returning a user id instead of the page id is the same tell.
Explorer user tokens die in about two hours. The durable route is a System User token in Business Settings (Users → System users → ZEKASE → Generate new token, expiration Never), which is what the original non-expiring token was.

## Two token traps hit 16 Dec
1. A System User token from Business Settings is still not a page token. Insights and publishing return "#190 This method must be called with a Page Access Token" until you fetch `GET /{page-id}?fields=access_token` with it and store THAT page token. (Or derive it in code at run time.)
2. A pasted secret can carry a trailing newline (197 chars instead of 196). curl then fails with exit code 3 (malformed URL) and GitHub Actions reports a bare "exit code 3" with no message, because the step aborts on the first failing command under bash -e. Always strip whitespace: `tok=$(printf '%s' "$PAGE_TOKEN" | tr -d '[:space:]')`.
Also: no more experimental workflow branches in the site repo. Verification happens through the real publish run.

## 16 Dec 2026 — approved reel is v2
Hamada approved the 16 Dec package at 13:29 with **reel_1216_v2.mp4** (21.6 s, the
«الكلمة الطيبة» build). `reel_1216_52.mp4` and `reel_montage_1216_52.mp4` are rejected:
never attach either of them to a queue or a post again. The approved set for the day is
`cs/m16_manifest.json` — slots, media and captions in one place, with the rejected file named
so nobody reaches for it.

## 17 Dec 2026 — كارت إنستجرام: PNG اشتغل
الدوكس بتقول JPEG بس، لكن كارت ١٧ ديسمبر (Page_card_1217_51.png) اتعمل له container ووصل FINISHED واتنشر عادي.
أول محاولة media_publish رجعت HTTP 400 code=9007 «Media ID is not available» رغم إن الـcontainer كان FINISHED، والتصريح نفسه نجح من أول إعادة محاولة على نفس الـcreation_id.
يعني لو 9007 حصل: اقرا status_code، ولو FINISHED أعد media_publish على نفس الـcontainer، ما تعملش container جديد.

## 18 Dec 2026 — كارت اتجدول في سلوت الصبح بالغلط (تكرار)

- الغلط: كارت ٢١:٢٠ (سلوت المساء) اتجدول على ٠٩:٢٠ الصبح، post_id 1206806325034856.
  السبب: قريت توقيتات الويك اليومي (٧:٠٠، ٨:٠٠، ٨:٤٥...) على إنها صباحية، وهي مسائية.
- النتيجة: الكارت نزل الصبح، والكارت اللي بعده اتجدول على ٢١:٢٠ (post_id 1206809785034510)
  بنفس التصميم ونفس الكابشن، يعني الصفحة كانت هتاخد نفس الكارت مرتين في يوم واحد.
- القرار: ٠٩:٢٠ سايب ينزل زي ما هو (مفيش توكن يقدر يلغي منشور مجدول من غير workflow dispatch،
  والتوكن بتاعنا بيرفضه بـ403). وكارت الليلة بقى تصميم تاني وزاوية تانية وكابشن تاني،
  عشان الصفحة ماتاخدش نفس الكارت مرتين.
- الحارس الجديد: `cs/queue_guard.py`. بيرفض أي إدخال في الطابور لو:
  ١. وقت السلوت مش من السلوتس المتفق عليها (بيمسك ٠٩:٢٠ بدل ٢١:٢٠)،
  ٢. سلوت لسه ما وصلش أو عدّى وهو لسه pending،
  ٣. الصورة/الفيديو مش في الريبو، أو الصورة مش لايف على الصفحات (ميتا بتسحب الصورة وقت الجدولة،
     فلو النشر متأخر خطوة المنشور بيضيع بصمت — ده اللي حصل مع كارت ٩:٢٠).
  بيتشغّل قبل أي كوميت فيه `queue:`.
- قاعدة مكتوبة: ملف الويك اليومي بقى بتوقيت ٢٤ ساعة بتوقيت القاهرة، وفيه سطر تحذير فوق.

## 18 Dec 2026, 18:22 — Instagram story permission test
Ran `ig_publish.py --story --container-only` against schedule-images/Story_1218_9x16.jpg (live on Pages, 200).
Meta accepted it: container 17947592727406063 created, nothing published (container-only). The story permission path works, so the 19:00 story slot is safe to run.

## ٢٠ ديسمبر ٥:٣٥ م — سببين اتشافوا في تدقيق السلوتات

**١) «بوست ٤:٠٠» مش موجود ومكانش موجود أصلًا.** مفيش بند ١٦:٠٠ في `schedule/posts.json` غير مرة واحدة
(١١ ديسمبر، حملة «سؤال النهارده»). اللي في ٤:٠٠ هو ميعاد ما Main بيطلب فيه باقة اليوم، مش سلوت نشر.
اتكتب في `run_playbook.md` §١ صريح عشان السؤال ما يتكررش.

**٢) إنستجرام ضاع يوم ١٩ ديسمبر كله (ريل ٨:٤٥ + كارت ١٠:١٥).** السبب: ريل وكارت إنستجرام هما البندين
الوحيدين اللي بينشروا من wake بعمله بإيدي وقت الاعتماد؛ الفيسبوك بيتجدول على ميتا لوحده والستوري بيطلع
من الوركفلو. يوم ١٩ كان مشغول بإعادة رندر الريل وتشغيل الستوري، والـwakes ما اتعملوش خالص — مش إنهم
اتعملوا وفشلوا (مفيش أي محاولة نشر إنستجرام في الترانسكريبت). الدليل الحي: آخر بوست على
@ramadankarym2027 هو ١٨ ديسمبر ١٠:١٤ م.

الحراسة الجديدة: wake يومي ٨:٣٥ م (wakeschedule-01MAA1DN1T7MPMRJV2Y6VVG910) بيتأكد إن الـwakeين موجودين
ويعملهم لو ناقصين، وبيقرا `/media` بعد السلوت ويتأكد إن بوستين النهاردة نزلوا، وبيبلّغ Main لو ناقص.

## ٢٠ ديسمبر ٥:٣٧ م — بوست الصفحة المتأخر: اتبني واتلغى قبل أي مراجعة أو نشر
Main طلب بوست صفحة متأخر (بعد اعتماد Hamada)، فبنيت واحد: كارت ٤:٥ عن خدمة مواقيت الصلاة
(زاوية مختلفة عن ريل ٨:٤٥، النمرة ٤٨، caption_check PASS، الصورة اتفحصت بالعين).
بعدها بدقايق Main قال أوقف: حمادة وضّح إن اعتماده كان مبني على فهم غلط وإن مفيش سلوت ٤:٠٠ أصلًا.
**مفيش أي نشر:** البند ما اتستجش على بوابة المراجعة ولا اتبعت للمراجع ولا اتنشر على الصفحة.
اتأكدت من Graph API بعد الإلغاء: الصفحة ناشرة ٠ بوست من ٤:٠٠ م، والمجدول لسه اتنين بس (٨:٤٥ و٩:٢٠).
مجلد البند اتشال (`review/2026-12-20-late`). الصورة سايبها في `wk1/Page_card_1220_late.png` كسجل.

## قراءة بوستات الصفحة من غير PAGE_TOKEN (٢٢ ديسمبر ٢٠٢٦)
التوكِن اللي في الڤولت «IG_TOKEN — System User» بيطلّع page token للصفحة:
`GET /1466390256827471?fields=access_token&access_token=<system user token>` → page token (طول ٢١١).
وبعدها: `GET /<post_id>?fields=created_time,message&access_token=<page token>`.
- `created_time` هو دليل النشر الحقيقي.
- `is_published` و`permalink_url` **مش حقول متاحة** على بوستات الصفحة — Graph بيرفضهم بـ`(#100) nonexisting field`.
- الـid بالصيغة العادية وبصيغة `{page-id}_{post-id}` بيرجعوا نفس البوست.
- امسح ملف التوكِن بعد كل استخدام، ومتطبعش أي توكن أو رد خام.

## اللوجو المعتمد: نسخة A ثلاثية الأبعاد (٢٧ ديسمبر ٢٠٢٦)
حمادة اعتمد نسخة A (معالجة عمق وإضاءة على نفس رسمه، من غير إعادة رسم) وقال: «عايز الثري دي يبان في تصميماتنا».
- **أي تصميم جديد** (كارت، ستوري، ريل، غلاف، صورة بوست) يستخدم A، مش المسطّح.
- التوصيل في الكود اتعمل من غير ما نلمس أي ملف تاني:
  - `mk_wk1.py` → `logo_src(size)`: بيقرأ `logo_A.png` لو موجود، وإلا `logo256.webp` (المسطّح).
  - `mk_cover_band.py` → `LOGO` بيقرأ `/downloads/cs/logo_A.png` لو موجود، وإلا `popost-lab/rk/assets/logo.png`.
  - **المكان الوحيد اللي الملف بيتحط فيه:** `/downloads/cs/logo_A.png` (PNG، ويفضّل ١٠٢٤+ بـalpha).
- لو مقاس صغير أوي والتفاصيل بتضيع فيه (٤٦px في الهيدر مثلًا): المسطّح للمقاس الصغير بس، والقرار يتقال لحمادة.
- ورقة المقارنة: `python3 /downloads/cs/logo_ab.py --a /downloads/cs/logo_A.png` → `/downloads/cs/logo_ab/sheet_sizes.png` و`sheet_card.png` و`sheet_header.png`.
- الثمبنيل (`mk_thumb_1226.py`) بياخد اللوجو من HTML بـ`{RK}/assets/logo.png` — أي سكربت ثمبنيل جديد لازم يشاور على `/downloads/cs/logo_A.png` بدل المسار ده.
- **A وصلت** ١٢:٠٤ ص ٢٧ ديسمبر: `/downloads/cs/logo_A.png` (١٠٢٤ RGBA من `logo3d-A-polished-1024-transparent`). اتظبطت ٣ حاجات: الألفا بتتستخدم زي ما هي (مش RGB وإلا هالة سودا)، الهامش الشفاف بيتقص لـbbox (البصمة زي المسطّح)، ومفيش حلقة دهبي زيادة (A فيها حلقتها).
- **قرار ٤٦px: مسطّح.** A أغمق وأتخن وبيدوب عند ٤٦، فـ`SMALL_PX = 64` في `mk_wk1.py`: تحت ٦٤ مسطّح، فوقها A. الوركفلو بتاعي ١٠٤/١٢٤ كله A.
- ورقة المقارنة اتوسّعت: `sheet_small_zoom.png` (٤٦px ×٨) جنب `sheet_sizes` و`sheet_card` و`sheet_header`.

## ٢٧ ديسمبر — فرق قياس الوقفات بين البوابة ووكيل النطق (مفتوح، مش بيوقف باقة)
- `check_pace` عندنا بيطلع ١٠ وقفات متوسط ٠٫٢٦ ث وأطول وقفة ٠٫٣٠ ث (نسبة كلام ٨٧٪).
- وكيل النطق جرّب ٥ عتبات silencedetect وطلع نسبة كلام ٤٩–٧٤٪ وأطول وقفة ٠٫٩٠–١٫١٤ ث.
- يعني `check_pace` بيقيس بطريقة مش silencedetect العادي (أرضية خلفية + عتبة نطق نسبية).
- القرار: مفيش تغيير في البوابة. لو البوابة هتتحول لأرقام ثقة، لازم الطرفين يتفقوا على نفس طريقة القياس الأول.

## ٢٧ ديسمبر — طريقة بصمة الكابشنات الإجمالية (اتأكدت بنفسي)
- الترتيب (ترتيب الظهور في نص التوقيع، مش ترتيب الساعات): cap_2120_card → cap_1900_story → cap_2045_reel → cap_2045_igreel → cap_2215_igcard → cap_2000_group → cap_2200_tiktok → cap_wa_channel → m25_shorts_desc.
- كل بلوك: نص الملف من غير السطور الفاضية في الآخر، سطوره بفاصل `\n`.
- التسعة ملزوقين ورا بعض بفاصل فاضي (مش `\n`)، وبدون `\n` في الآخر → ٧٤٢٠ حرف.
- sha256 على UTF-8 = `944d9dd91c652faaf332a8e938ec79d9c633eb674a6dd675fed1cbf5611dd6f6` (٢٧ ديسمبر). اتأكدت إنها بتطلع بنفس القيمة من الملفات.
- بصمة ٢٦ ديسمبر (`f30e5f92…`) مش بطريقة المراجع — متضيَّعش وقت فيها.

## ٢٧ ديسمبر — كابشن واتساب من غير سطر الكريدت (خلل عدّ الكابشنات)
كابشن واتساب ٢٦ و٢٧ ديسمبر اتنشروا من غير سطر الكريدت — الخلل كان في عدّ الكابشنات ١ من ٩، اتصلح ٢٧ ديسمبر.
- القاعدة الجديدة من ٢٨ ديسمبر: كابشن قناة واتساب لازم يدخل في ٤٠٠ حرف **مع** سطر كريدت مختصر: «خطوط: Tajawal · Noto Naskh · Lalezar» (بدون SIL OFL — الرخصة في الموقع).
- يعني الجسم لازم يقصر قبل الكريدت، مش العكس. كابشن ٢٧ كان ٤٣٣ حرف قبل الكريدت أصلًا.
- قرار Main ٢٧ ديسمبر ١٠:١٧.

## ٢٧ ديسمبر — مراجعة PR #265 / #266: قائمة التنفيذ (لسه مفتوحة)
المراجع المستقل رجّع الاتنين «مش موقّعين» + ملاحظات. المطلوب بالحرف:

### #265 (فرع fix/gate-caption-count) — ٤ بنود
1. `tools/gate-tests.py`: القايمة `EXPECTED_CODES` (حوالي سطر ٢٢٠) فيها ١٤ كود ومفيهاش `captiondecl` → الاختبارات بقت ٦٧/٦٩ (الحالتين في ~٢٤٣ و~٢٤٤). ضيف الكود وعدّل الرقم ١٤ → ١٥ (وكمان `value_case("عدد الفحوصات ١٤")`).
2. `caption_files` كـ**string**: قرار Main — يتقبل. الدالة تدعم list + dict + string، والـFAIL للأشكال الغريبة بس. ضيف حالة اختبار للـstring.
3. `docs/ERROR-LOG.md` بند ٥١: اتقفل — يكتب فيه اسم الفحص `captiondecl` والتاريخ والحالة «مغلق».
4. `tools/README-gate.md`: جدول الفحوصات (١٢) → ضيف `captiondecl`.

### #266 (فرع fix/gate-config-no-package) — ٣ بنود
1. نفس مشكلة الاختبارات: ضيف `pkgconfig` للقايمة وعدّل العدد (٦٧/٦٩ → ٦٩/٦٩).
2. `tools/README-gate.md` سطر ~٨٥: «(أو جوه الباقة)» → يتصلح؛ الفحص الجديد بيرفض config جوه الباقة.
3. **`load_pace_reference` (`gate.py` ~١٦٢٩) لسه بياخد `pkg/pace_reference.json` قبل ملف الريبو** — المراجع جرّب باقة فيها `{"wps_min":0.1,"wps_max":99}` والبوابة استخدمتها. يتقفل بنفس منطق `load_gate_config`: ملف الريبو بس + FAIL صريح لو فيه `pace_reference.json` جوه الباقة + README + اختبارات.

### طريقة الشغل اللي اتعملت
- `git fetch origin main` (الكلون المحلي كان ١٩٨ كوميت ورا) + `git worktree add /tmp/wt_pr1 origin/main` لتشغيل `node tools/preflight.mjs` و`python3 tools/gate-tests.py` على نسخة الريبو.
- نسخ العمل: `/downloads/cs/pr/gate_origin.py` (أصل origin/main) · `/downloads/cs/pr/pr1/gate.py` · `/downloads/cs/pr/pr2/gate.py`.
- الرفع على GitHub من المتصفح السحابي (`/upload/main/tools` + «فرع جديد» + PR) — `git push` مش متاح (مفيش توكن).
- لازم أعيد الرفع على نفس الفروع: محتاج أتأكد إن `/upload/<branch-with-slash>/tools` بيشتغل، وإلا أعمل فرع جديد بنفس الاسم من غير شرطة أو أستخدم محرر الملف.

## ٢٧ ديسمبر ١١:٢٧ — read-back: PR #261 لسه **مفتوح**، والـwake ضرب غلط
- الـwake بتاع «استنى دمج #261» فتح، فشغّلت الـdispatch يدوي لـ`verify-post-status` على `main` بـ`day=2026-12-26`.
- **النتيجة: فشل** `##[error] could not read the Page's published posts — (#210) A page access token is required` (run 52088006576، خطوة «Read back the day's posts»، exit 3، مفيش كتابة).
- **السبب:** PR #261 لسه مفتوح — `GET /pulls/261` بيرجع `state: open, merged: false, merged_at: null`. يعني `main` لسه فيه النسخة القديمة اللي بتاخد `PAGE_TOKEN` مباشرة (`scripts/verify-post-status.mjs` سطر ٦٣) من غير أي تبادل توكن. الـtrigger بتاع الـwake قال «merged» وهو مش مدموج.
- **دليل إن الإصلاح بتاع #261 صح:** توكن System User اللي في الڤولت («IG_TOKEN — System User») بيعمل تبادل فعلًا:
  `GET /1466390256827471?fields=access_token&access_token=<SU>` → page token (٢٠٧ حرف) → بيقرا الصفحة «رمضان كريم 1448» و`published_posts` (٢ بوست بتاريخ ٢٦ ديسمبر ٢٢:٢٠Z). يعني لو #261 اتدمج والـsecret هو نفس توكن الـSU، الـread-back هينجح.
- حالة ٢٦ ديسمبر في `state/post-ids` سليمة أصلًا: كوميت `aaa2ffd3` (٢٦ ديسمبر ٢٢:٥٧) «26 Dec verified — reel and card published, IG recorded». مفيش حاجة اتكسرت.
- **التالي:** يستنى دمج #261 فعلًا، وبعدها نفس الـdispatch مرة تانية. الـwake سايبه شغال.

## ٢٧ ديسمبر — قاعدة الغلاف المعتمد (حمادة، ٢٦ ديسمبر ١٢:٠١ — وصلت عبر Main ٢٧ ديسمبر ٤:١٨ م)
**الغلاف المعتمد لليوتيوب** = هوك فوق + نص الحديث بالتشكيل + سطر المصدر + «<العدّاد> يوم على رمضان ٢٠٢٧» + اللينك، وكله جوه **باند عمودي في نص الكادر** (٣٦٠×٦٤٠ في كادر ١٢٨٠×٧٢٠) عشان نفس الملف يشتغل ١٦:٩، ولما يتقص الباند يطلع فريم ١٠٨٠×١٩٢٠ صح للشورت.
- **ومن بكرة: الغلاف نفسه هو أول فريم في الريل** (زي فيسبوك — يوتيوب بيسحب الفريمات من الفيديو). يعني الريل يبدأ بالباند ~١٫٤ ث ثم الكارت الأول.
- السكربت: `/downloads/cs/mk_cover_1227.py` (ناتج `yt_cover_1227_1280x720.png` + `yt_cover_1227_1080x1920.png`). فيه حارس `safe()` بيرمي OVERFLOW لو أي سطر تعدّى عرض الباند (BW-40) — ده اللي مسك قطع سطر الهوك في أول نسخة.
- **البوابة:** محتاجة فحص «الريل بيفتح بالغلاف المعتمد» + «الغلاف فيه الحديث والمصدر والعدّاد واللينك» (لسه مش مضاف).
- **غلطة اتعملت:** أول محاولة لتوليد غلاف ٢٧ كتبت على `yt_thumb_1226_band_1280x720.png` و`_1080x1920.png` (نسخة ٢٦ ديسمبر) لأن الـsed فشل في تغيير OUT. الملفين بقوا خليط (هوك ٢٧ + أرقام ٢٦). أثر محلي بس — باقة ٢٦ منشورة بالفعل.

## ٢٧ ديسمبر ٤:٢٤ م — المرجع البصري للغلاف (تصحيح من Main)
المرجع البصري للغلاف = **ملفات الأغلفة المعتمدة نفسها** (الباند العمودي + البرواز المزدوج + المعيّنات في الأركان + الشرطتين العموديتين + اللوجو الكبير) — **مش سكرين شوت مصغّر**.
- أي مقارنة بصرية تتعمل على ملف بحجمه الكامل، مش على معاينة صغيرة.
- v3 = إطار v1 بالحرف + عدّاد v2 («٤١ يوم» في سطر / «على رمضان ٢٠٢٧» تحته) + الحديث الكامل بمصدره. السكربت: `mk_cover_1227_v3.py`.
- v2 (برواز رفيع بدون باند) اترفض — كان مبني على توجيه غلط من Main نفسه.

## ٢٧ ديسمبر — قواعد جديدة من حمادة (دائمة)

### ١) سطر الكريديت للستوك
- **سطر واحد صغير في آخر الفيديو، مرة واحدة بس.** ممنوع يتكرر في أكتر من كارت، وممنوع يتحوّل لجدول أو أكتر من سطر.
- **ممنوع أي وش من الستوك.** لو اللقطة فيها وش، تتقص أو تتستبدل.
- الفحص في البوابة (لاحقًا، PR منفصل): عدد سطور الكريديت = ١، موضعه في آخر كارت، ووجود وجه في الستوك = FAIL.

### ٢) شورت «الدعاء في آخر عشر دقايق» (معتمد اتجاهه من حمادة ٢٧ ديسمبر)
- سكربت الأول ← موافقة ← صوت ← رندر. ممنوع أي تسجيل أو رندر قبل الموافقة.
- الستوك مسموح، **من غير وشوش**، صوتنا، العدّاد جوّه، كارت النهاية، كريديت واحد صغير في الآخر.
- المصدر الديني **مكتوب على الشاشة برقمه، مش مقروء في الصوت**.

### ٣) تحقيق المصدر — «دعوة الصائم عند فطره مستجابة»
- ابن ماجه ١٧٥٣: «إِنَّ لِلصَّائِمِ عِنْدَ فِطْرِهِ لَدَعْوَةً مَا تُرَدُّ» — سنّة.كوم: **حسن (دار السلام)**. الألباني: **ضعيف**. الأرناؤوط: حسن. المسألة مختلف فيها.
- القرار المؤقت: **مش بنستخدمه** (قاعدة «مفيش حديث ضعيف»). البديل الثابت:
  - ﴿وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ﴾ — غافر ٦٠ (قرآن، متفق عليه).
  - «الدُّعَاءُ هُوَ الْعِبَادَةُ» — الترمذي ٢٩٦٩، **صحيح (دار السلام)**، وهو في تفسير نفس الآية.
- لو حمادة أصرّ على حديث الصائم: يتكتب على الشاشة «حسن — ابن ماجه ١٧٥٣» وتتقال الملاحظة إن الألباني ضعّفه. ميحصلش غير بقرار مكتوب منه.

## ٢٧ ديسمبر — قايمة تحسينات البوابة (من Main، تتنفّذ بعد بكرة)

1. **`gate_live.py` بره الريبو.** المراجع مش لاقيه على أي فرع. لازم يا يتكومّت في الريبو يا يتشال ويبقى `gate.py` هو الوحيد. **محتاج قرار من Main.** لحد القرار، أي تعديل يتعمل في الاتنين (زي تعديل ٢٧ ديسمبر).
2. **ثغرة الاستثناء المعلن.** الباقة هي اللي بتكتب `*_absent_reason`، والبوابة مش بتتحقق إن فيه تراك فعلًا. الفحص المطلوب: لو `credits.audio` فاضي و`credits.audio_absent_reason` مليان → البوابة تقرا `audio.sources`؛ لو فيها أي مصدر مش `voice` → الاستثناء يترفض. نفس المنطق لأي كريدت تاني.
3. **فحص الكابشن كان مش متوصّل.** `check_caption` بتتنده عبر `_all_captions` من سطر ١١١٧ في `gate_live.py` — بس التفاصيل (زي سطر الاستثناء) كانت بتتبلَع لما النتيجة PASS. اتصلح ٢٧ ديسمبر: سطور «استثناء معلن» بتظهر في اللوج.
4. **سقف الكابشن ٤٠٠ حرف مش محسوب في البوابة.** البوابة بتطبع عدد الكلمات بس. لو عايزينه فحص حقيقي، يتضاف فحص طول بالحرف.

## ٢٧ ديسمبر ١٧:٣١ — PR #261 اتدمج وقراءة منشورات الصفحة اشتغلت

- PR #261 (`state: open` من الصبح) بقى **مدموج** على main.
- **الاكتشاف المهم:** رمز المستخدم (fine-grained) **مش قادر** يقرا متغيرات الريبو (`/actions/variables` → 403 «Resource not accessible by personal access token»). فمينفعش نتحقق من `TELEGRAM_MIRROR_ENABLED` من بره.
- محاولة تشغيل `verify-telegram-mirror` طلعت **skipped** لأن شرط الشغل بيطلب `vars.TELEGRAM_MIRROR_ENABLED == 'true'`. مش عطل في التوكن — الشرط نفسه.
- الوركفلو الصح للقراءة هو **`verify-post-status.yml`** (اسمه «Verify Facebook posts published»، id 469684123)، بياخد `day` وقراءة بس (GET).
- التشغيل اليدوي `day=2026-12-26`: **نجح** — https://github.com/ramadankarym/ramadankarym.github.io/actions/runs/52130569937
  - الريل: **published** · ٢٠٢٦-١٢-٢٦ ١٨:٤٥Z · https://www.facebook.com/reel/1203692328980982/
  - الكارت: **published** · ٢٠٢٦-١٢-٢٦ ١٩:٢٠Z · https://www.facebook.com/photo.php?fbid=1215635527485269
  - الستوري: **not verifiable** (الستوريز مش في `published_posts`)
  - إنستجرام: skipped (مش مقروء بتوكن الصفحة)
  - سطر الخلاصة: `checked 3 · skipped 2 · not verifiable 1 · changed 2 (against 100 published posts)`
- يعني مشكلة «#210 A page access token is required» اتحلّت، والقراءة بقت بتشوف ١٠٠ منشور.
- **قاعدة للاستخدام بعد كده:** أي قراءة لمنشورات الصفحة تتشغّل من `verify-post-status` بـ`day`، مش من `verify-telegram-mirror`.

## ٢٧ ديسمبر ١٧:٣٦ — تشخيص تليجرام (بأدلة من الريبو)

- **مسارين لتليجرام، واحد شغال وواحد مقفول:**
  - **A) `verify-telegram-mirror.yml`** (نسخ منشور فيسبوك كنص): مقفول بـ`vars.TELEGRAM_MIRROR_ENABLED`. **كل الرنز من ٢٣ ل٢٧ ديسمبر = skipped.** ده مقصود: تعليق الوركفلو نفسه بيقول شغّل واحد بس لأن الاتنين بينشروا على نفس القناة.
  - **B) `telegram-channel.yml`** (كارت اليوم + عدّاد مثبّت): **شغال** — ٨ رنز مجدولة success من ٢٣ ل٢٦ ديسمبر، والـ`if` بتاعه بيمر يعني `TELEGRAM_RICH_ENABLED = true`.
- **اللي بيوصل فعلًا:** رسالة العدّاد المثبّتة (message 7) بتتعدّل — `state/telegram:schedule/telegram.json` فيه `countdown.last_edit_date = 2026-12-26` و`pinned_message_id = 7`.
- **اللي مش بيوصل:** **الكارت اليومي عمره ما اتبعت.** `sent = {}` فاضي في فرع `state/telegram` (٠ إرسال).
- **السبب المرجّح:** الإرسال بيحصل بس عند سلوت ١٩:٠٠ القاهرة؛ الرنز المجدولة بتوصل متأخرة ٨٩–٢٠٦ دقيقة. الحد `MAX_LATE_S` = ٥ ساعات (٣٠٠ دقيقة) فالمفروض يبعت عند ٨٩ دقيقة، بس مفيش إرسال مسجّل — يعني الكارت بيخرج من المسار قبل الإرسال (غالبًا مفيش كارت لليوم في الطابور أو شرط تاني). **محتاج لوج رن حقيقي عند السلوت** لتحديده بالظبط.
- **تشخيص آمن بلا إرسال:** `workflow_dispatch` بـ`dry_run: true` بيشتغل ويطبع الحمولة — رن ٥٢١٣١٠٩١١٨٨: «DRY RUN» + «the 19:00 slot is 85 min away».
- **الأسرار الموجودة:** PAGE_TOKEN · TELEGRAM_BOT_TOKEN · BUFFER_API_KEY. **مفيش سيكرت ناقص.**
- **رمز المستخدم مش قادر يقرا متغيرات الريبو (403)** — فحالة `TELEGRAM_MIRROR_ENABLED` و`TELEGRAM_RICH_ENABLED` مستنتجة من نتايج الرنز مش مقروءة.
- **مش قادر أقرا القناة نفسها** (مفيش أداة قراءة تليجرام، وتوكن البوت سيكرت مش مقروء).

## ٢٧ ديسمبر ١٩:٠٥ — سبب «الكارت مش بينزل على تليجرام» (PR #277)

- **السبب الجذري:** `scripts/post-to-telegram.mjs` بيفلتر `data.posts.filter(wantsTelegram)`، و`wantsTelegram` بيرجّع true بس لو الإدخال فيه `telegram: true` أو `telegram.mirror: true`. **ولا إدخال كارت في `schedule/posts.json` كان فيه الحقل** (٢٤/٢٥/٢٦/٢٧ ديسمبر). الفلتر بيرجّع فاضي → اللوب مبيتنفّذش → مفيش رسالة ولا خطأ، والوركفلو success.
- **الدليل من اللوج** (رن ٥٢١٤٠٨٨١٣٠١): `WAIT channel` → `SLOT channel: slot reached` → `COUNTDOWN: edited message 7` → وبعدها ولا سطر عن الكارت.
- **أثر تاني:** `countdown.image` في `schedule/telegram.json` كانت `social-card-v2.png`، فصورة العدّاد المثبّت كانت غلاف البراند مش كارت اليوم. القيمة الصح `"card"`.
- **الإصلاح في PR #277** (فرع `fix/telegram-card-flag`): العلم على كارت ٢٧ ديسمبر + `image: card` + تحذير في اللوج بيمنع الرن من إنه يعدي success وهو مش باعت.
- **اتأكدت بـdry_run محلي:** قبل الإصلاح مفيش سطر كارت؛ بعده بيطبع `--- post 2026-12-27-2120-card (photo, ...) ---`، وصورة العدّاد بقت `Page_card_1227_41.png`.
- **مهم بعد الدمج:** فرع `state/telegram` هو مصدر `schedule/telegram.json` وقت التشغيل — لازم يتعمل عليه نفس تغيير `image: card` وإلا القيمة القديمة ترجع.
- **قاعدة لسه مش متحققة:** أي كارت يوم جديد لازم يتولد بـ`telegram: true` من الأول في `queue_*.json`.

## ٢٧ ديسمبر — نشر اليوم ودرس `created_time`

- **السلوتات نزلت كلها:** فيسبوك ريل ٨:٤٥:٠١ م · كارت ٩:٢٠:٠٠ م (من `published_posts`) · ستوري not verifiable · إنستجرام ريل ٨:٤٦:١٣ م · كارت ١٠:١٩:٥٤ م · تليجرام كارت message 11 الساعة ٧:٢٠:٥١ م.
- **درس مهم:** `created_time` من توكن الصفحة = **وقت إنشاء/رفع** البوست، مش وقت نشره. ريل ٢٧ ديسمبر: created_time ١٦:٥٤:٢٨Z والنشر ١٨:٤٥:٠١Z — فرق ساعة و٥١ دقيقة. **الدليل الصح للنشر هو `published_posts`** (اللي `verify-post-status` بيقراه).
- **حقول مش موجودة لازم تتجنب:** `message` على الريل، `permalink_url` على بوست الصورة، `created_time` على الستوري — كلهم بيرجّعوا `#100 nonexisting field`. اسأل كل نوع عن حقوله هو.
- **الكارت كان ناقص من الطابور** لحد ٦:٥٤ م: `schedule/posts.json` مكان فيه أي إدخال لـ٢٧ ديسمبر، والملفات التلاتة (ستوري/كارد/ريل) مكانتش في الريبو كمان. اتضافوا في كوميت `c6a29817` بعد اعتماد حمادة «اعتمد سلوتات انهاردا».
- **قاعدة لسه مطلوبة:** كل باقة يوم لازم تتحول لـ`schedule/posts.json` + الملفات في `schedule-images`/`schedule-videos` قبل السلوت، وإلا مفيش نشر. الواك اليومي بتاع ٨:٠٠ صباحًا لازم يتأكد من ده.
