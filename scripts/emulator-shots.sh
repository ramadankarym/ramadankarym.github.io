#!/usr/bin/env bash
# تصوير الموقع على محاكي أندرويد — بينده عليه .github/workflows/emulator-android8.yml.
#
# ليه في ملف مش جوّه الـworkflow: الأكشن بينفّذ `script` سطر سطر بـ`sh -c`، فأي
# بلوك متعدد السطور (for / { } / if) بيتقطع ويطلع «Syntax error: end of file
# unexpected». الملف بيتنفّذ مرة واحدة بـbash، والسطر الوحيد في الـworkflow بينده عليه.
#
# المدخلات من البيئة: URLS (صفحات مفصولة بمسافة) و WAIT_SECONDS.
# لو جايين فاضيين (تشغيل بـpush مش بـworkflow_dispatch) بياخد الافتراضي تحت.
#
# لكل صفحة صورتين: أول واحدة فوق، والتانية بعد سحب لتحت — لأن أقسام الموقع
# (مولّد الفيديو، البطاقة اليومية) بتتحمّل لما تدخل الشاشة.

set -uo pipefail

: "${URLS:=https://ramadankarym.github.io/ https://ramadankarym.github.io/#creator https://ramadankarym.github.io/en/}"
: "${WAIT_SECONDS:=35}"

mkdir -p shots

{
  echo "device:   $(adb shell getprop ro.product.model | tr -d '\r')"
  echo "android:  $(adb shell getprop ro.build.version.release | tr -d '\r') (API $(adb shell getprop ro.build.version.sdk | tr -d '\r'))"
  echo "chrome:   $(adb shell dumpsys package com.android.chrome | grep -m1 versionName | tr -d '\r')"
  echo "wait:     ${WAIT_SECONDS}s لكل صفحة"
} | tee shots/device.txt

# أول تشغيل لكروم على صورة نضيفة بيطلع شاشة ترحيب وإعداد بتغطي الصفحة.
# الملف ده بيخلي كروم يتخطاها؛ محتاج set-debug-app علشان كروم يقراه.
# --disable-translate + --lang=ar: شريط «This page is in Arabic. Translate?»
# كان بيغطي تلت الشاشة في كل صورة.
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check --disable-translate --lang=ar" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell wm dismiss-keyguard || true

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
  sleep "$WAIT_SECONDS"

  # كروم على أندرويد ١٣ بيطلع أول مرة دايالوج «Chrome notifications make things
  # easier» بيغطي نص الصفحة. بنضغط «No thanks» (إحداثيات الشاشة ١٠٨٠×١٩٢٠
  # ببروفايل Nexus 5). على أندرويد ٨ الدايالوج ده مش موجود، فالضغطة مش بتتنفّذ.
  if [ "$first" = 1 ] && [ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 33 ]; then
    adb shell input tap 525 1491 || true
    sleep 2
  fi

  # شريط موافقة Clarity بتاع الموقع نفسه (مش جزء من الصفحة) بيغطي آخر الشاشة
  # في أول زيارة. بنضغط «لا شكرًا» مرة واحدة — الاختيار بيتخزن للأصل كله،
  # فباقي الصفحات بتطلع من غير الشريط.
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

  echo "$i  $url  $(adb shell dumpsys window | grep -m1 mCurrentFocus | tr -d '\r')" | tee -a shots/device.txt
done

# أخطاء الجافاسكريبت في كروم بتطلع في اللوج — بتتحفظ كدليل تاني مع الصور.
adb logcat -d -v brief | grep -i -E 'chromium|cr_|console' | tail -n 300 > shots/chrome-logcat.txt || true
adb shell am force-stop com.android.chrome || true

ls -l shots
exit "$fail"
