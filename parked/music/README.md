# زرار الموسيقى — محفوظ على جمب (parked)

اتشال من الصفحة الرئيسية العربية والإنجليزية في ١٠ ديسمبر ٢٠٢٦ بطلب من صاحب الموقع:
«نشيل زرار الموسيقى ونروق زرار الإذاعة» / «الموسيقى مش ليها لازمة خلاص».

مش اتحذف، محفوظ هنا علشان لو رجعناه تاني يبقى شغل دقيقتين.

## إيه اللي اتشال من الصفحات

| الحاجة | كانت فين |
| --- | --- |
| زرار «تشغيل موسيقى رمضانية» (`#music-toggle`) | جوه `<div class="ambience-controls">` قبل `<div class="qr-cell">` — الماركب في `hero-music-button.html` |
| سطر حالة الزرار (`<p class="ambience-status" id="ambience-status">`) | تحت الـ ambience-controls |
| `<audio id="ramadan-music">` والسكريبت اللي كان بيفك الـ base64 ويشغّل الصوت | آخر الـ hero، بعد زرار التاريخ |
| دالة `stopMusic()` جوه سكريبت الإذاعة | كانت بتوقف الموسيقى لما الإذاعة تشتغل |
| كود الموسيقى في `app.js` (`nodes.audio`, `setMusicButton`, `fadeVolume`, `toggleMusic`, ونصوص `T.music*`) | `app.js` |
| `musicOn()` في `surprise.js` | كانت بتسكّت صوت المفاجأة لو الموسيقى شغالة |
| قاعدة `#music-toggle{grid-column:2/3;grid-row:1}` وقاعدة `.qr-cell` بعمود واحد | في بلوك «tidy button deck» |

## إيه اللي سِيب مكانه (مهم)

- **ملفات `music-00.b64` … `music-04.b64` سايبة في جذر الريبو.** مش جزء من الزرار: أداة الفيديو (`tool.js`) لسه بتستخدمها كموسيقى خلفية للفيديو اللي بيتعمل من الصفحة. لو شيلناها الفيديوهات هتطلع من غير موسيقى.
- **سطر التأليف في الفوتر سايب مكانه** (`music-credit`: «Desert City» — Kevin MacLeod — CC BY 4.0)، لأن الرخصة بتطلب ذكر المؤلف طول ما المقطع مستخدم في فيديوهات الأداة.

## طريقة الرجوع (٤ خطوات)

1. **الماركب:** افتح `hero-music-button.html` وخُد البلوك اللي جوّه، وحُطّه في `index.html` و`en/index.html` جوه `<div class="ambience-controls">` **قبل** `<div class="qr-cell">`.
2. **الحالة والـ audio:** رجّع سطر `<p class="ambience-status" …>` تحت الـ ambience-controls، و`<audio id="ramadan-music" preload="none" loop></audio>` + السكريبت بتاع التحميل (في `hero-music.js`، الجزء الأول) في آخر الـ hero.
3. **الـ JS:** رجّع بلوك `app.js` (الجزء التاني في `hero-music.js`) مكانه قبل `nodes.share.addEventListener(...)`، وضيف `nodes.musicToggle.addEventListener('click', toggleMusic);` بعده. وفي `surprise.js` رجّع `musicOn()` وحوّل `chime();` لـ `if (musicOn()) chime();`.
4. **الـ CSS:** رجّع قواعد `hero-music.css` في بلوك «tidy button deck» في الصفحتين، ورجّع `stopMusic()` في سكريبت الإذاعة (`hero-music.js`، الجزء الثالث).

بعد كده ارفع الـ `?v=` بتاع `app.js` و`surprise.js` خطوة، وبس.
