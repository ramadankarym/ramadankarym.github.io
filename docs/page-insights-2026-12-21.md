# أرقام صفحة فيسبوك — قراءة مباشرة من Graph API (٢١ ديسمبر ٢٠٢٦)

مرجع الأرقام الرسمية لخطة الإيرادات وملف الرعاة. كل رقم هنا رجع من Graph API في ٢١ ديسمبر ٢٠٢٦،
بنداءات قراءة بس (GET)، بنفس التوكن اللي الـworkflow بيستخدمه: System User token → Page token
للصفحة «رمضان كريم 1448» (`1466390256827471`). مفيش نشر ولا كتابة.

## المتاح

| المقياس | المفتاح في الـAPI | القيمة |
|---|---|---|
| متابعين الصفحة | `followers_count` / `fan_count` / `page_follows` | **١٥١٦** |
| تفاعل البوستات (يومي ١٩ و٢٠ ديسمبر) | `page_post_engagements` | ٣٢ · ٣٣ |
| تفاعل البوستات (٢٤ نوفمبر – ٢١ ديسمبر) | `page_post_engagements` | **٦٦١٢** |
| مشاهدات الميديا (يومي) | `page_media_view` | ١٤١٥ · ١٣١٤ |
| مشاهدين فريدين للميديا (يومي) | `page_total_media_view_unique` | ٧٤٣ · ٧٠٩ |
| زيارات الصفحة (يومي) | `page_views_total` | ٦ · ١٥ |
| زيارات الصفحة (٢٨ يوم) | `page_views_total` | **٧٦٧** |
| مشاهدات الفيديو (يومي) | `page_video_views` | ١٤ · ٩ |
| مشاهدات الفيديو (٢٨ يوم) | `page_video_views` | **٢٦٥٨** |
| زمن مشاهدة الفيديو | `page_video_view_time` | ١٨٧٢٤٦ · ١٣١٢٦١ |
| فيديو اتشاف ٣٠ ثانية | `page_video_complete_views_30s` | ٤ · ١ |
| متابعين جداد / فكّوا | `page_daily_follows` / `page_daily_unfollows` | ١ و٠ · ١ و٠ |
| تفاعلات البوستات | `page_actions_post_reactions_total` | like ١٦ · love ٢ |

## المش متاح

كل دول بيرجعوا `(#100) The value must be a valid insights metric`:

- `page_impressions` و`page_impressions_unique` — **reach وimpressions اتشالوا من الـAPI**.
- `page_fan_adds`، `page_engaged_users`، `page_consumptions`، `page_media_view_unique`.
- `post_impressions` و`post_impressions_unique`.

يعني أي رقم reach أو impressions لازم يتقرا من واجهة Meta نفسها، مش من الـAPI.

## النداءات المستخدمة

```bash
# التوكن: System User → Page token
GET /v21.0/1466390256827471?fields=access_token
GET /v21.0/1466390256827471?fields=id,name,followers_count,fan_count,link
GET /v21.0/1466390256827471/insights?metric=<metric>&period=day
GET /v21.0/1466390256827471/insights?metric=<metric>&period=day&since=2026-11-24&until=2026-12-21
```

## ملاحظة على الموقع

صندوق الأرقام في `/portfolio/` كان بيقول ١٥١٧ متابع؛ الرقم الحقيقي ١٥١٦، واتصحّح في نفس الفرع.
