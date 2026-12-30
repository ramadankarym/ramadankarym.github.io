#!/usr/bin/env bash
# تصوير الموقع على محاكي أندرويد — بينده عليه .github/workflows/emulator-android8.yml.
#
# ليه في ملف مش جوّه الـworkflow: الأكشن بينفّذ `script` سطر سطر بـ`sh -c`، فأي
# بلوك متعدد السطور (for / { } / if) بيتقطع ويطلع «Syntax error: end of file
# unexpected». الملف بيتنفّذ مرة واحدة بـbash، والسطر الوحيد في الـworkflow بينده عليه.
#
# المدخلات من البيئة: URLS (صفحات مفصولة بمسافة) و WAIT_SECONDS (أقل وقت انتظار).
#
# **الانتظار قبل التصوير:** الموقع بيبني كل حاجة بالجافاسكريبت (الهيرو، شبكة
# القوالب، الكروت)، فانتظار ثابت مش كفاية — صورة `/#creator` طلعت فاضية في تشغيل
# ٣١ ديسمبر ٢٠٢٦ لأن الكاميرا سبقت الرسم. البديل هنا: نقيس نسبة البكسلات اللي
# مختلفة عن لون الخلفية الليلي في نص الشاشة التحتاني، ونفضل نعيد القياس لحد ما
# الصفحة ترسم فعلًا (أو نخلص الوقت). ده مش فحص DOM، لكنه بيقيس نفس الحاجة اللي
# الصورة بتوريها: إن فيه محتوى اترسم.

set -uo pipefail

: "${URLS:=https://ramadankarym.github.io/ https://ramadankarym.github.io/#creator https://ramadankarym.github.io/en/}"
: "${WAIT_SECONDS:=35}"

MIN_RATIO=0.03   # أقل نسبة رسم مقبولة
MAX_WAIT=150     # أقصى انتظار للرسم في الصفحة الواحدة (ثانية)

mkdir -p shots

{
  echo "device:   $(adb shell getprop ro.product.model | tr -d '\r')"
  echo "android:  $(adb shell getprop ro.build.version.release | tr -d '\r') (API $(adb shell getprop ro.build.version.sdk | tr -d '\r'))"
  echo "chrome:   $(adb shell dumpsys package com.android.chrome | grep -m1 versionName | tr -d '\r')"
  echo "wait:     ${WAIT_SECONDS}s على الأقل لكل صفحة، لحد رسم ${MIN_RATIO} من الشاشة"
} | tee shots/device.txt

# أول تشغيل لكروم على صورة نضيفة بيطلع شاشة ترحيب وإعداد بتغطي الصفحة.
# الملف ده بيخلي كروم يتخطاها؛ محتاج set-debug-app علشان كروم يقراه.
# --disable-translate + --lang=ar: شريط «This page is in Arabic. Translate?».
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check --disable-translate --lang=ar" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell wm dismiss-keyguard || true

# بيطبع نسبة البكسلات المرسومة، وبيرجع 0 لو النسبة عدّت الحد.
paint_ratio() {
  python3 - "$1" "$MIN_RATIO" <<'PY'
import struct, sys
raw, thresh = sys.argv[1], float(sys.argv[2])
d = open(raw, 'rb').read()
w, h, _fmt = struct.unpack('<III', d[:12])
px = d[12:12 + w * h * 4]
x0, x1 = int(w * 0.08), int(w * 0.92)
y0, y1 = int(h * 0.30), int(h * 0.80)
step = 4
tot = lit = 0
for y in range(y0, y1, step):
    base = y * w * 4
    for x in range(x0, x1, step):
        i = base + x * 4
        r, g, b = px[i], px[i + 1], px[i + 2]
        tot += 1
        if abs(r - 7) > 26 or abs(g - 27) > 26 or abs(b - 23) > 26:
            lit += 1
ratio = lit / tot if tot else 0.0
print(f"{ratio:.4f}")
sys.exit(0 if ratio >= thresh else 1)
PY
}

fail=0
i=0
first=1
for url in $URLS; do
  i=$((i + 1))
  name=$(printf '%s' "$url" | sed -e 's|https\?://||' -e 's|[^A-Za-z0-9._-]|_|g')
  echo "--- $i: $url"

  adb shell am force-stop com.android.chrome
  sleep 2
  adb shell am start -a android.intent.action.VIEW -d "$url" com.android.chrome > /dev/null

  # انتظار الرسم: مش أقل من WAIT_SECONDS، وبعدها نعيد القياس كل ٤ ثواني لحد ما يعدّي.
  sleep "$WAIT_SECONDS"
  waited=$WAIT_SECONDS
  ratio=""
  painted=1
  while [ "$waited" -lt "$MAX_WAIT" ]; do
    adb exec-out screencap > /tmp/raw.bin
    ratio=$(paint_ratio /tmp/raw.bin)
    painted=$?
    echo "  رسم ${ratio} بعد ${waited}ث"
    [ "$painted" = 0 ] && break
    sleep 4
    waited=$((waited + 4))
  done
  # صفحة مرسمتش = فشل، مش تحذير: ده بالظبط العيب اللي الفحص اتعمل عشانه (صورة
  # خلفية فاضية من غير محتوى). النسبة المقاسة بتتكتب في الرسالة عشان اللي يقرا
  # الـrun يعرف الصفحة رسمت قد إيه.
  if [ "$painted" != 0 ]; then
    echo "::error::الصفحة رسمت ${ratio} بس بعد ${waited}ث (الحد الأدنى ${MIN_RATIO}): $url"
    fail=1
  fi

  # فحص المقدمة: لو كروم مات أو خرج، اللي على الشاشة بيبقى لانشر الأندرويد
  # (خلفية صورة = نسبة رسم عالية جدًا)، فالنسبة لوحدها بتعدّي غلط. لازم نتأكد
  # إن كروم هو اللي في المقدمة قبل ما نصدّق أي قياس.
  focus=$(adb shell dumpsys window | grep -m1 mCurrentFocus | tr -d '\r')
  if ! printf '%s' "$focus" | grep -q 'com.android.chrome'; then
    echo "::error::كروم مش في المقدمة بعد ${waited}ث — ${focus} — ${url}"
    fail=1
  fi

  # كروم على أندرويد ١٣ بيطلع أول مرة دايالوج «Chrome notifications make things
  # easier» بيغطي نص الصفحة. بنضغط «No thanks» (شاشة ١٠٨٠×١٩٢٠، بروفايل Nexus 5).
  # على أندرويد ٨ الدايالوج ده مش موجود، فالضغطة مش بتتنفّذ.
  if [ "$first" = 1 ] && [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 33 ]; then
    adb shell input tap 525 1491 || true
    sleep 2
  fi

  # شريط موافقة Clarity بتاع الموقع نفسه (مش جزء من الصفحة) بيغطي آخر الشاشة
  # في أول زيارة. بنضغط «لا شكرًا» مرة واحدة — الاختيار بيتخزن للأصل كله.
  if [ "$first" = 1 ]; then
    adb shell input tap 432 1683 || true
    sleep 3
    first=0
  fi

  out="shots/${i}-${name}.png"
  adb exec-out screencap -p > "$out"
  if [ ! -s "$out" ]; then
    echo "!! التصوير طلع فاضي: $url"
    fail=1
  fi

  # سحب لتحت عشان الأقسام اللي بتتحمّل لما تدخل الشاشة، وبعدين صورة تانية.
  adb shell input swipe 540 1500 540 500 300
  sleep 1
  adb shell input swipe 540 1500 540 500 300
  sleep 6
  out2="shots/${i}-${name}-scrolled.png"
  adb exec-out screencap -p > "$out2"
  if [ ! -s "$out2" ]; then
    echo "!! التصوير التاني طلع فاضي: $url"
    fail=1
  fi

  echo "$i  $url  ${ratio}  $(adb shell dumpsys window | grep -m1 mCurrentFocus | tr -d '\r')" | tee -a shots/device.txt
done

# أخطاء الجافاسكريبت في كروم بتطلع في اللوج — بتتحفظ كدليل تاني مع الصور.
adb logcat -d -v brief | grep -i -E 'chromium|cr_|console' | tail -n 300 > shots/chrome-logcat.txt || true
adb shell am force-stop com.android.chrome || true

ls -l shots
exit "$fail"
