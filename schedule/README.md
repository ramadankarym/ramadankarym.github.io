# Scheduling «رمضان كريم» Page posts

`posts.json` is the list. The workflow `.github/workflows/schedule-facebook-posts.yml`
reads it, creates each pending post on the Page through the Meta Graph API with
`published=false` + `scheduled_publish_time`, and writes the returned `post_id`
back into the file. Meta publishes it at that time. A second run skips any entry
that already has a `post_id`.

## Adding a post

```json
{
  "id": "2026-12-12-2100",
  "when": "2026-12-12T21:00",
  "text": "نص البوست",
  "image": "schedule-images/2026-12-12-card.jpg",
  "status": "pending",
  "post_id": null
}
```

- `id`: any unique string. Used to target one entry with the `only` input.
- `when`: Cairo wall-clock time, `YYYY-MM-DDTHH:mm`. Converted with the
  `timezone` field, DST included. Meta accepts 10 minutes to 30 days ahead.
- `image`: empty for a text post. A repo path is turned into
  `https://ramadankarym.github.io/<path>`, so the file must be on `main`
  (and public) before the post is scheduled. A full `https://` URL also works.
- `status`: `pending` = schedule it. Anything else (`example`, `draft`) is ignored.

## Running it

Actions -> "Schedule Facebook Page posts" -> Run workflow.
`dry_run` is on by default: it checks the token, converts every time, and prints
the exact payloads without posting. Turn it off only for a batch that is approved.

Requires the repo secret `PAGE_TOKEN` (Page access token for
«رمضان كريم», id 1466390256827471). A user token fails with code 200:
"Unpublished posts must be posted to a page as the page itself."

## Limits

- Max 30 days ahead (29 for Reels), so schedule in batches.
- Facebook Groups cannot be automated: Meta removed the Groups API on
  2024-04-22. Group posts stay manual.
- Reels publishing is capped at 30 API posts per 24 hours.

## Telegram mirror (off by default)

`Verify Facebook posts and mirror to Telegram` is independent from the publisher.
It checks the 14:00, 19:00, 20:45 and 21:20 Cairo slots six minutes later. It
writes nothing to Meta and copies only a confirmed published Page post with a
public permalink. Stories without a verifiable public link are skipped. A
late/missed GitHub scheduled run can be checked with a manual dispatch for the
same slot (today, within two hours); manual dry runs never send anything.

Setup before enabling:

1. Add the bot to the intended Telegram channel as an administrator with
   **Post Messages**. It does not need permission to edit/delete posts or add
   admins. Store its token in the Actions secret `TELEGRAM_BOT_TOKEN`; set the
   Actions variable `TELEGRAM_CHAT_ID` to the approved `@channel` or numeric ID.
   The verifier reads the existing Actions secret `PAGE_TOKEN` and uses the
   workflow's runtime GitHub token for its delivery ledger.
2. Create the `automation/telegram-delivery-ledger` branch and allow the
   workflow token to write there. It writes only claim hashes and delivery
   state to that branch, never `main` and never a caption, URL or token.
3. Only after approval and a test, set `TELEGRAM_MIRROR_ENABLED` to `true`.
   Missing/false keeps both scheduled and manual dispatches from sending.

Delivery is at most once per confirmed Facebook post ID. The workflow claims
that ID before attempting Telegram. A timeout or crash after the claim leaves
it in place; check Telegram before attempting any manual recovery. Do not remove
claims as a routine retry. GitHub's scheduled runs can be delayed; outside the
verification window the workflow logs and skips rather than mirroring old posts.

## بند استثنائي أسبوعي — ليلة الصيام

قرار حمادة ٣٠ ديسمبر ٢٠٢٦ ٧:١٤ م: «جدولها مع النشر اليومي، خليها استثنائي علشان الصيام».

- كل **ليلة أحد** (لصيام الإثنين) وكل **ليلة أربع** (لصيام الخميس) بتتضاف **مدخلة واحدة استثنائية** في `posts.json` جنب سلوتات اليوم الستة، مش بدلها ومش بند برّه الجدول.
- المدخلة: كارت + كابشن مستقلين، في سلوت المسا الفاضي (٩:٤٥ م أو ١٠:٣٠ م حسب اليوم).
- المحتوى: فضل صيام اليوم بحديث متحقَّق من مصدره مكتوب على الكارت + النية قبل النوم + السحور. **مفيش أي رقم متغير في التصميم** (لا عدّاد ولا تاريخ).
- المصدر والمصادر اللغوية تتكتب في سجل الباقة. أي نص شرعي يتنسخ من المصدر حرفيًا ويتراجع حرف بحرف قبل الرندر.
- التسمية في `id`: `<date>-2145-thursday-night` أو `<date>-2145-monday-night`، و`note`: «استثنائي — ليلة صيام».

## التصحيح بعد النشر — اسم الملف ما يتغيّرش
- لو اتصلح ملف (صوت/ريل/كارت) بعد ما نزل، **النسخة المصححة تاخد نفس اسم الملف الأصلي** وتستبدله في مكانه. ممنوع `_v2` في اسم ملف بيتنشر: الملف الجديد بيبقى يتيم، والجدولة تفضل شايرة على القديم، وأي إعادة تشغيل ترجّع الغلط (حصل ٣٠ ديسمبر مع ريل «باقو»).
- بعد التصحيح: سطر الباقة في `posts.json` يتقفل (`status: published` + `post_id` + `permalink`)، والملف القديم يتشال أو ينتقل لمكان أرشيفي مش بيتقرا.
- تصحيح في السجل: بلوك `amendment` في المانيفست بالسبب والملفات اللي اتغيّرت.

## نص الصوت — التشكيل الكامل
- أي نص بيتحول لصوت للنشر يتكتب **مشكّل بالكامل** قبل التوليد. الكلمة اللي ليها أكتر من قراءة (باقي، رمضان، صيام، الفجر، وقته، صلّي، تُعرض، حسن) لازم تتشكّل — «باقي» من غير تشكيل اتقرت «باقو».
- التوليد عند Main بس: النص المشكّل يتبعت له، وهو يرجّع الـwav.

## مصدر الحقيقة — مش `posts.json`
- `schedule/posts.json` في الريبو **مش سجل النشر**. البوت مش قادر يكتب عليه (قواعد حماية main بترفض الـpush)، فسطر بيقول `pending` ممكن يكون نزل من ساعات.
- مصدر الحقيقة: **Meta API** (المنشورات الفعلية) + فرع `state/post-ids` للأرقام. أي فحص أو تقرير بيتحقق من الـAPI، مش من الملف.
- الكتابة على الملف بتحصل بإيد أو بـcommit من إنسان، ومش دليل على حاجة.

## الكرون — احتياطي مش ضمان
- GitHub **مش بيوصّل أحداث `schedule` في وقتها**. workflow إنستجرام المفروض كل ١٠ دقايق واشتغل مرتين في يوم واحد (٣٠ ديسمبر). نفس الشيء متسجل في تعليق داخل `schedule-facebook-posts.yml` من ١٢ ديسمبر.
- **الضمان هو الجدولة على ميتا** (`scheduled_publish_time`): البوست بيتحفظ على السيرفر وبينشر في وقته مهما كان GitHub متأخر.
- الـcron يستخدم للحراسة والتحقق والسلوتات اللي ميتا مش بتقدر تجدولها (الستوري، إنستجرام) — ومع أي سلوت من النوع ده لازم يكون فيه wake من الوكيل بيغّطي نفس الوقت.
