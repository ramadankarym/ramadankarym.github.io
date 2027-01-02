#!/usr/bin/env bash
# نطاق البوابة: أنهي باقات تتفحص في الـPR.
#
#   tools/gate-scope.sh <base_sha> <head_sha>     يطبع مجلدات الباقات المتغيّرة، واحد في كل سطر
#   tools/gate-scope.sh --self-test               اختبارات السكربت نفسه (من غير شبكة)
#
# أكواد الخروج:
#   0  نجح — فيه باقات (اتطبعت) أو مفيش باقة اتغيرت (ملاحظة على stderr، الـjob يفضل أخضر)
#   2  git diff فشل (sha غلط) — لازم الـjob يقع بصوت عالي
#   3  الـdiff رجع فاضي خالص — مش طبيعي في PR، لازم يقع
set -uo pipefail

scope() {
  local base="$1" head="$2" changed pkgs
  if ! changed="$(git diff --name-only "${base}...${head}" 2>/dev/null)"; then
    echo "gate-scope: git diff فشل بين ${base} و${head}" >&2
    return 2
  fi
  if [ -z "${changed}" ]; then
    echo "gate-scope: الـdiff رجع فاضي — مفيش أي ملف اتغير" >&2
    return 3
  fi
  pkgs="$(printf '%s\n' "${changed}" \
    | grep -E '^deliveries/[^/]+/manifest\.json$' \
    | sed -E 's#^(deliveries/[^/]+)/manifest\.json$#\1#' \
    | sort -u)"
  if [ -z "${pkgs}" ]; then
    echo "gate-scope: الـPR مسّهش أي manifest باقة — مفيش فحص أرشيف النهاردة" >&2
    return 0
  fi

  # باقة اتسلّمت خلاص (publish_at قبل النهاردة) مش بنعيد نصحّحها.
  #
  # السبب (١ يناير ٢٠٢٧): أي تعديل في مانيفست باقة قديمة — زي ما نعلن فيه
  # "assets" بعد ما القاعدة اتضافت — كان بيرجّع البوابة تفحص الباقة القديمة كلها
  # بقواعد اتولدت بعد ما الباقة خرجت للناس (شكل الباقة · عمر الباقة · سرعة الصوت ·
  # لوجو واحد في كل فريم)، فالباقة المستحيل تتصلح بتوقّع الـPR وmain يفضل أحمر
  # للأبد. الباقة اللي عدّت على البوابة وخرجت مالهاش إعادة تصحيح بأثر رجعي.
  #
  # اللي بيتخطى هو الباقة القديمة بس: باقة جديدة (publish_at النهاردة أو بعدها)
  # بتتفحص عادي، ومانيفست من غير publish_at بيفضل في النطاق عشان ما يهربش بصمت.
  local keep="" pj pa day today
  # GATE_SCOPE_TODAY بيتقري بس جوه الاختبار الذاتي (GATE_SCOPE_SELFTEST=1) — عشان
  # ما يبقاش باب خلفي في التشغيل الحقيقي يقول إن باقة قديمة وهي جديدة.
  if [ "${GATE_SCOPE_SELFTEST:-}" = "1" ] && [ -n "${GATE_SCOPE_TODAY:-}" ]; then
    today="${GATE_SCOPE_TODAY}"
  else
    today="$(TZ=Africa/Cairo date +%F)"
  fi
  while IFS= read -r d; do
    [ -n "${d}" ] || continue
    pj="${d}/manifest.json"
    pa_flag="$(python3 - "${pj}" <<'PYEOF' 2>/dev/null
import json,sys
try:
    m=json.load(open(sys.argv[1],encoding="utf-8"))
except Exception:
    print("")
    print("")
    print("")
    raise SystemExit
print(m.get("publish_at") or "")
print("1" if m.get("delivered_before_gate") is True else "")
print("1" if str(m.get("delivered_before_gate_reason") or "").strip() else "")
PYEOF
)"
    pa="$(printf '%s\n' "${pa_flag}" | sed -n '1p')"
    dbg_flag="$(printf '%s\n' "${pa_flag}" | sed -n '2p')"
    dbg_reason="$(printf '%s\n' "${pa_flag}" | sed -n '3p')"

    # سجل تاريخي: المنطق في مكان واحد — tools/delivery/history-exempt.py
    # (نفس الدالة اللي main-push-guard بيستخدمها، فالنسختين مستحيل يختلفوا).
    if python3 "$(cd "$(dirname "$0")" && pwd)/delivery/history-exempt.py" "${d}" 2>/dev/null; then
      echo "gate-scope: ${d} سجل تاريخي (سبب مكتوب · ١ يناير ٢٠٢٧ أو قبله) — مش بنعيد فحصه" >&2
      continue
    fi
    if [ -z "${pa}" ]; then
      keep="${keep}${d}"$'\n'
      continue
    fi
    day="$(TZ=Africa/Cairo date -d "${pa}" +%F 2>/dev/null || echo "")"
    if [ -z "${day}" ]; then
      keep="${keep}${d}"$'\n'
      continue
    fi
    # شرط تاني: الباقة تكون موجودة أصلًا في الـbase. باقة جديدة بيضيفها الـPR
    # بتاريخ قديم مالهاش تخطي — ده كان هيسيب باب الفحص مفتوح على وسعه.
    if [ "${day}" \< "${today}" ] && git cat-file -e "${base}:${d}/manifest.json" 2>/dev/null; then
      echo "gate-scope: ${d} باقة اتسلّمت (${day}) وموجودة في الـbase — مش بنعيد تصحيحها" >&2
      continue
    fi
    keep="${keep}${d}"$'\n'
  done <<< "${pkgs}"

  keep="$(printf '%s' "${keep}" | sed '/^$/d')"
  if [ -z "${keep}" ]; then
    echo "gate-scope: كل الباقات المتغيّرة اتسلّمت خلاص — مفيش باقة تتفحص" >&2
    return 0
  fi
  printf '%s\n' "${keep}"
  return 0
}

self_test() {
  local tmp rc fail=0 out base base2 here
  here="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
  tmp="$(mktemp -d)"
  cd "${tmp}" || return 1
  git init -q .
  git config user.email t@t; git config user.name t
  mkdir -p deliveries/2026-12-01-a deliveries/2026-12-02-b tools
  echo '{}' > deliveries/2026-12-01-a/manifest.json
  echo '{}' > deliveries/2026-12-02-b/manifest.json
  echo x > tools/gate.py
  git add -A; git commit -qm base
  base="$(git rev-parse HEAD)"

  echo '{"x":1}' > deliveries/2026-12-01-a/manifest.json
  git add -A; git commit -qm one
  out="$(bash "${here}" "${base}" HEAD)"
  if [ "${out}" != "deliveries/2026-12-01-a" ]; then echo "FAIL: باقة واحدة — طلع «${out}»"; fail=1; fi

  base2="$(git rev-parse HEAD)"
  echo y >> tools/gate.py
  git add -A; git commit -qm tools
  out="$(bash "${here}" "${base2}" HEAD 2>/dev/null)"; rc=$?
  if [ "${rc}" -ne 0 ] || [ -n "${out}" ]; then echo "FAIL: tools فقط — rc=${rc} out=«${out}»"; fail=1; fi

  bash "${here}" "${base}" deadbeefdeadbeef >/dev/null 2>&1; rc=$?
  if [ "${rc}" -ne 2 ]; then echo "FAIL: sha غلط — rc=${rc}"; fail=1; fi

  # باقة اتسلّمت (publish_at في الماضي) بتتخطى — وباقة لسه هتطلع (المستقبل) ما تتخطاش.
  mkdir -p deliveries/2026-12-01-old deliveries/2030-01-01-new
  cat > deliveries/2026-12-01-old/manifest.json <<'JSON'
{"package_id":"old","publish_at":"2026-12-01T21:20:00+02:00","assets":{"reel":true,"story":true,"card":true,"counter":true,"audio":true}}
JSON
  cat > deliveries/2030-01-01-new/manifest.json <<'JSON'
{"package_id":"new","publish_at":"2030-01-01T21:20:00+02:00","assets":{"reel":true,"story":true,"card":true,"counter":true,"audio":true}}
JSON
  git add -A; git commit -qm old-and-new
  base3="$(git rev-parse HEAD)"
  printf '%s\n' '{"package_id":"old","publish_at":"2026-12-01T21:20:00+02:00","x":2}' > deliveries/2026-12-01-old/manifest.json
  printf '%s\n' '{"package_id":"new","publish_at":"2030-01-01T21:20:00+02:00","x":2}' > deliveries/2030-01-01-new/manifest.json
  git add -A; git commit -qm touch-both
  out="$(bash "${here}" "${base3}" HEAD 2>/dev/null)"
  if [ "${out}" != "deliveries/2030-01-01-new" ]; then echo "FAIL: الباقة القديمة لازم تتخطى والجديدة لأ — طلع «${out}»"; fail=1; fi

  # باقة جديدة بيضيفها الـPR بتاريخ قديم: ما تتخطاش (الباب اللي كان مفتوح).
  base5="$(git rev-parse HEAD)"
  mkdir -p deliveries/2026-12-05-smuggled
  printf '%s\n' '{"package_id":"smuggled","publish_at":"2026-12-05T21:20:00+02:00","assets":{"reel":true,"story":true,"card":true,"counter":true,"audio":true}}' > deliveries/2026-12-05-smuggled/manifest.json
  git add -A; git commit -qm smuggled
  out="$(bash "${here}" "${base5}" HEAD 2>/dev/null)"
  if [ "${out}" != "deliveries/2026-12-05-smuggled" ]; then echo "FAIL: باقة جديدة بتاريخ قديم لازم تتفحص — طلع «${out}»"; fail=1; fi

  # مانيفست من غير publish_at ما يهربش: لازم يفضل في النطاق.
  mkdir -p deliveries/2026-12-03-nopub
  echo '{"package_id":"nopub"}' > deliveries/2026-12-03-nopub/manifest.json
  git add -A; git commit -qm nopub
  base4="$(git rev-parse HEAD)"
  printf '%s\n' '{"package_id":"nopub","x":3}' > deliveries/2026-12-03-nopub/manifest.json
  git add -A; git commit -qm touch-nopub
  out="$(bash "${here}" "${base4}" HEAD 2>/dev/null)"
  if [ "${out}" != "deliveries/2026-12-03-nopub" ]; then echo "FAIL: باقة من غير publish_at لازم تتفحص — طلع «${out}»"; fail=1; fi

  # سجل تاريخي: استثناء ضيّق — لازم سبب مكتوب + باقة ١ يناير ٢٠٢٧ أو قبله.
  mkdir -p deliveries/2027-01-01-hist
  printf '%s\n' '{"package_id":"hist","publish_at":"2027-01-01T20:45:00+02:00","delivered_before_gate":true,"delivered_before_gate_reason":"اتنشرت قبل ما البوابة تتوصل بالمسار","assets":{"reel":true,"story":true,"card":true,"counter":true,"audio":true}}' > deliveries/2027-01-01-hist/manifest.json
  git add -A; git commit -qm hist
  h1="$(git rev-parse HEAD)"
  printf '%s\n' '{"package_id":"hist","publish_at":"2027-01-01T20:45:00+02:00","delivered_before_gate":true,"delivered_before_gate_reason":"اتنشرت قبل ما البوابة تتوصل بالمسار","x":1}' > deliveries/2027-01-01-hist/manifest.json
  git add -A; git commit -qm touch-hist
  out="$(bash "${here}" "${h1}" HEAD 2>/dev/null)"
  if [ -n "${out}" ]; then echo "FAIL: ١ يناير بسبب مكتوب لازم يتخطى — طلع «${out}»"; fail=1; fi

  # نفس العلم على باقة بعد ١ يناير = ما يتخطاش (ده اللي بيسدّ الباب الخلفي).
  mkdir -p deliveries/2030-01-01-hist2
  printf '%s\n' '{"package_id":"hist2","publish_at":"2030-01-01T20:45:00+02:00","delivered_before_gate":true,"delivered_before_gate_reason":"سبب","assets":{"reel":true,"story":true,"card":true,"counter":true,"audio":true}}' > deliveries/2030-01-01-hist2/manifest.json
  git add -A; git commit -qm hist2
  h2="$(git rev-parse HEAD)"
  printf '%s\n' '{"package_id":"hist2","publish_at":"2030-01-01T20:45:00+02:00","delivered_before_gate":true,"delivered_before_gate_reason":"سبب","x":2}' > deliveries/2030-01-01-hist2/manifest.json
  git add -A; git commit -qm touch-hist2
  out="$(bash "${here}" "${h2}" HEAD 2>/dev/null)"
  if [ "${out}" != "deliveries/2030-01-01-hist2" ]; then echo "FAIL: العلم بعد ١ يناير لازم يتفحص — طلع «${out}»"; fail=1; fi

  # ومن غير سبب مكتوب = ما يتخطاش. الباقة بتاريخ **النهاردة** (مش تاريخ مثبّت):
  # التاريخ المثبّت (٢٠٢٧-٠١-٠١) كان بيخلي الباقة «قديمة» تاني يوم فبتتخطى بالعمر
  # مش بالسبب، فالاختبار كان بيقع لوحده مع تغيّر اليوم. (٢ يناير ٢٠٢٧)
  st_today="${GATE_SCOPE_TODAY:-$(TZ=Africa/Cairo date +%F)}"
  export GATE_SCOPE_SELFTEST=1
  mkdir -p "deliveries/${st_today}-hist3"
  printf '%s\n' "{\"package_id\":\"hist3\",\"publish_at\":\"${st_today}T20:45:00+02:00\",\"delivered_before_gate\":true,\"assets\":{\"reel\":true,\"story\":true,\"card\":true,\"counter\":true,\"audio\":true}}" > "deliveries/${st_today}-hist3/manifest.json"
  git add -A; git commit -qm hist3
  h3="$(git rev-parse HEAD)"
  printf '%s\n' "{\"package_id\":\"hist3\",\"publish_at\":\"${st_today}T20:45:00+02:00\",\"delivered_before_gate\":true,\"x\":3}" > "deliveries/${st_today}-hist3/manifest.json"
  git add -A; git commit -qm touch-hist3
  out="$(bash "${here}" "${h3}" HEAD 2>/dev/null)"
  if [ "${out}" != "deliveries/${st_today}-hist3" ]; then echo "FAIL: العلم من غير سبب لازم يتفحص — طلع «${out}»"; fail=1; fi

  cd /; rm -rf "${tmp}"
  if [ "${fail}" -ne 0 ]; then echo "gate-scope self-test: FAIL"; return 1; fi
  echo "gate-scope self-test: PASS"
  return 0
}

case "${1:-}" in
  --self-test) self_test ;;
  "") echo "usage: $0 <base_sha> <head_sha> | --self-test" >&2; exit 2 ;;
  *) scope "$1" "${2:-HEAD}" ;;
esac
