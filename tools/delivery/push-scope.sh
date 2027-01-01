#!/usr/bin/env bash
# نطاق الرفع على main: أنهي ملفات مسموح ترفعها مباشرة من غير PR.
#
# قرار Main ١ يناير ٢٠٢٧ ٤:٣٨ م (بعد قرار حمادة «الأصلح والأنفع للمشروع»):
# الطريق مسارين، مش مسار واحد.
#   ١. كود وقواعد وفحوص  →  PR وتوقيع المراجع ودمج حمادة. مفيش استثناء.
#   ٢. الباقة اليومية    →  رفع مباشر على main، بالمسارات المسموحة اللي تحت بس.
#
# السكربت ده هو المرجع الوحيد للمسارات المسموحة. بيستخدموه:
#   .githooks/pre-push                       (بيمنع الدفعة قبل ما تحصل)
#   .github/workflows/main-push-guard.yml    (بيسجّل كل دفعة على main)
#
# الاستخدام:
#   tools/delivery/push-scope.sh --base <sha> --head <sha>            ملفات المدى كله
#   tools/delivery/push-scope.sh --base <sha> --head <sha> --direct   الدفع المباشر بس:
#                                                                     الكوميتات على خط الوالد
#                                                                     الأول اللي GitHub مش
#                                                                     هو اللي عملها
#   tools/delivery/push-scope.sh --files <ملف>                        مسارات، واحد في كل سطر
#   tools/delivery/push-scope.sh --stdin                              نفس الحاجة من stdin
#   tools/delivery/push-scope.sh --self-test
#
# المسموح (وبس):
#   schedule-videos/**            فيديوهات السلوتات
#   schedule-images/**            صور السلوتات
#   schedule/posts.json           جدول النشر
#   deliveries/<YYYY-MM-DD>/**    باقة اليوم (بما فيها المانيفست ونتيجة البوابة)
#   state/**                      الحالة اللي الـworkflows بتكتبها
#
# أي ملف برّه الخمسة دول ممنوع — بما فيهم tools/ و .github/ و reel/ و AGENTS.md
# وأي ملف كود أو قواعد أو فحص، مهما كان السبب.
#
# أكواد الخروج:
#   0  كل الملفات مسموحة
#   1  فيه ملف ممنوع (بيتطبع على stdout)
#   2  git فشل (sha غلط)
#   3  الدفعة فاضية — مش طبيعي
#   4  استخدام غلط
#   5  مرجع الدفعة مش معروف (remote_sha كله أصفار)
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
set -uo pipefail

# مسار السكربت نفسه بالكامل — الاختبار بيتنقّل لمجلد تاني، فالمسار النسبي مش هيلاقيه.
SELF="$(cd "$(dirname "$0")" 2>/dev/null && pwd)/$(basename "$0")"

# --- التصنيف: ده قلب القاعدة. مسموح = 0، ممنوع = 1.
allowed() {
  # مسار فيه .. أو بيبدأ بـ/ بيتقبل حتى لو شكله من جوّه المسموح —
  # ده الطريق اللي بيتلف بيه على القاعدة.
  case "$1" in
    *..*) return 1 ;;
    /*)   return 1 ;;
  esac
  case "$1" in
    schedule-videos/[!/]*) return 0 ;;
    schedule-images/[!/]*) return 0 ;;
    state/[!/]*)           return 0 ;;
    schedule/posts.json)   return 0 ;;
  esac
  # باقة اليوم: deliveries/<YYYY-MM-DD>[-<اسم>]/<ملف> — مجلد واحد بس بتاريخ في أوله.
  printf '%s\n' "$1" | grep -Eq '^deliveries/[0-9]{4}-[0-9]{2}-[0-9]{2}[A-Za-z0-9_-]*/[^/]+$'
}

report() {
  # بيقرا المسارات من stdin، بيطبع سطر لكل ملف، ويرجّع 1 لو فيه ممنوع.
  local bad=0 n=0 path
  while IFS= read -r path || [ -n "$path" ]; do
    [ -n "$path" ] || continue
    n=$((n + 1))
    if allowed "$path"; then
      printf 'مسموح  %s\n' "$path"
    else
      printf 'ممنوع  %s\n' "$path"
      bad=$((bad + 1))
    fi
  done
  if [ "$n" -eq 0 ]; then
    echo "push-scope: مفيش ولا ملف في الدفعة" >&2
    return 3
  fi
  if [ "$bad" -gt 0 ]; then
    printf 'push-scope: %d من %d ملف برّه المسارات المسموحة — الدفعة مرفوضة.\n' "$bad" "$n" >&2
    return 1
  fi
  printf 'push-scope: %d ملف، كلهم في المسارات المسموحة.\n' "$n"
  return 0
}

usage() {
  sed -n '2,42p' "$0" | sed 's/^# \{0,1\}//'
  return 4
}

# --- وضع الدفع المباشر: بنمشي على خط الوالد الأول من head لـbase، وبنفحص
#     الكوميتات اللي مش GitHub هو اللي عملها.
#
#     ليه الـcommitter مش شكل الكوميت: الريبو بيتدمج بطريقتين (merge commit
#     زي #342 وsquash زي #383)، والاتنين بيتعملوا من GitHub فبيتسجل
#     committer = GitHub <noreply@github.com>. الدفع المباشر بالتوكن بيتسجل
#     باسم صاحب التوكن. القياس على ١ يناير ٢٠٢٧:
#       457d24df (squash #383)  → committer GitHub
#       386af0a0 (merge #379)   → committer GitHub
#       522af4e1 (queue مباشر)  → committer Hamada Zakaria Dawood
#     فالحكم على الـcommitter بيمسك الدفع المباشر مهما كانت طريقة الدمج.
direct_scan() {
  local base="$1" head="$2" commits c ce rc=0 found=0 skipped=0
  if ! commits="$(git rev-list --first-parent --reverse "${base}..${head}" 2>/dev/null)"; then
    echo "push-scope: git rev-list فشل بين ${base} و${head}" >&2
    return 2
  fi
  for c in $commits; do
    ce="$(git log -1 --format=%ce "$c" 2>/dev/null)"
    if [ "$ce" = "noreply@github.com" ]; then
      skipped=$((skipped + 1))
      printf -- '-- متخطى %s (%s) — عمله GitHub، يعني PR عدّى على المراجعة والدمج\n' \
        "$(git log -1 --format=%h "$c")" "$(git log -1 --format=%s "$c")"
      continue
    fi
    # دفع مباشر؟ مش بالضرورة: الـsquash merge بيبان كده. بنسأل GitHub API قبل أي حكم
    # (tools/delivery/pr-exempt.sh) — الاستثناء بيتقبل بس لو PR مدموج وموقّع ومطابق.
    if bash "$HERE/pr-exempt.sh" "$c" ${REPO:+--repo "$REPO"}; then
      skipped=$((skipped + 1))
      continue
    fi
    found=$((found + 1))
    printf -- '-- كوميت مباشر %s (%s) — committer: %s\n' \
      "$(git log -1 --format=%h "$c")" "$(git log -1 --format=%s "$c")" "$ce"
    git diff --name-only "${c}^" "${c}" | report || rc=1
  done
  if [ "$found" -eq 0 ]; then
    printf 'push-scope: مفيش دفع مباشر في المدى (%d كوميت من GitHub) — كله عدّى على المراجعة.\n' "$skipped"
    return 0
  fi
  if [ "$rc" -eq 0 ]; then
    printf 'push-scope: %d كوميت مباشر، كلهم في المسارات المسموحة.\n' "$found"
  fi
  return "$rc"
}

self_test() {
  local fail=0 got
  expect() { # expect <path> <ok|no>
    if allowed "$1"; then got=ok; else got=no; fi
    if [ "$got" != "$2" ]; then
      printf '✗ %s: اتوقع %s وطلع %s\n' "$1" "$2" "$got"
      fail=$((fail + 1))
    else
      printf '✓ %s → %s\n' "$1" "$got"
    fi
  }
  # مسموح
  expect "schedule-videos/reel_0102.mp4" ok
  expect "schedule-images/card_0102_1080x1920.png" ok
  expect "schedule/posts.json" ok
  expect "deliveries/2027-01-02-daily/manifest.json" ok
  expect "deliveries/2027-01-02-daily/cap_2000_group.txt" ok
  expect "deliveries/2027-01-02-daily/gate_result.json" ok
  expect "state/post-ids/2027-01-02.json" ok
  # ممنوع — الكود والقواعد والفحوص
  expect "tools/gate.py" no
  expect "tools/delivery/push-scope.sh" no
  expect ".github/workflows/delivery-gate.yml" no
  expect ".githooks/pre-push" no
  expect "reel/rules/run_playbook.md" no
  expect "AGENTS.md" no
  # ممنوع — الشكل الغلط
  expect "deliveries/README.md" no
  expect "deliveries/2027-01-02" no
  expect "deliveries/2027-1-2-daily/manifest.json" no
  expect "deliveries/2027-01-02-daily/sub/manifest.json" no
  expect "schedule/posts.preview.json" no
  expect "schedule/slot_guard_state.json" no
  expect "schedule-videos" no
  expect "state" no
  # ممنوع — التحايل بالمسار
  expect "docs/../tools/gate.py" no
  expect "deliveries/2027-01-02-daily/../../tools/gate.py" no
  expect "/etc/passwd" no

  # الاختبار على المسار الكامل، مش على الدالة لوحدها.
  local tmp rc
  tmp="$(mktemp)"
  printf 'schedule-videos/a.mp4\n' > "$tmp"
  bash "$SELF" --files "$tmp" >/dev/null 2>&1; rc=$?
  if [ "$rc" -ne 0 ]; then echo "✗ ملف مسموح لوحده رجع rc=$rc"; fail=$((fail + 1)); else echo "✓ ملف مسموح لوحده → rc=0"; fi
  printf 'schedule-videos/a.mp4\ntools/gate.py\n' > "$tmp"
  bash "$SELF" --files "$tmp" >/dev/null 2>&1; rc=$?
  if [ "$rc" -ne 1 ]; then echo "✗ ملف فيه ممنوع رجع rc=$rc (المفروض 1)"; fail=$((fail + 1)); else echo "✓ ملف فيه ممنوع → rc=1"; fi
  : > "$tmp"
  bash "$SELF" --files "$tmp" >/dev/null 2>&1; rc=$?
  if [ "$rc" -ne 3 ]; then echo "✗ ملف فاضي رجع rc=$rc (المفروض 3)"; fail=$((fail + 1)); else echo "✓ ملف فاضي → rc=3"; fi
  rm -f "$tmp"

  # اختبار حقيقي على ريبو git مؤقت: الدفع المباشر بيتلقط، ودمج PR بيعدّي.
  # ملف الخرج برّه الريبو — لو جوه، الكتابة عليه بتخلي git checkout يفشل
  # والاختبار بيقيس الحالة الغلط.
  local d out
  d="$(mktemp -d)"
  out="$(mktemp)"
  (
    cd "$d" || exit 1
    git init -q -b main . || exit 1
    git config user.email t@example.com
    git config user.name t
    mkdir -p schedule-videos tools
    echo a > schedule-videos/a.mp4
    git add -A && git commit -qm base
    base1="$(git rev-parse HEAD)"
    echo b > schedule-videos/b.mp4
    git add -A && git commit -qm media
    bash "$SELF" --base "$base1" --head HEAD --direct >/dev/null 2>&1
    echo "direct_allowed=$?"

    base2="$(git rev-parse HEAD)"
    echo 'x' > tools/gate.py
    git add -A && git commit -qm code
    bash "$SELF" --base "$base2" --head HEAD --direct >/dev/null 2>&1
    echo "direct_forbidden=$?"

    # دمج PR على GitHub: كوميت الدمج بيتعمل بـcommitter بتاع GitHub
    base3="$(git rev-parse HEAD)"
    git checkout -q -b feat
    echo 'y' >> tools/gate.py
    git add -A && git commit -qm code-on-branch
    git checkout -q main
    git -c user.name=GitHub -c user.email=noreply@github.com merge -q --no-ff -m "Merge pull request #1 from x/feat" feat
    bash "$SELF" --base "$base3" --head HEAD --direct >/dev/null 2>&1
    echo "merge_pr=$?"

    # squash merge على GitHub: كوميت واحد عادي، بس committer بتاع GitHub
    base4="$(git rev-parse HEAD)"
    git checkout -q -b sq
    echo 'z' >> tools/gate.py
    git add -A && git commit -qm "code squashed"
    git checkout -q main
    git merge -q --squash sq >/dev/null 2>&1
    git -c user.name=GitHub -c user.email=noreply@github.com commit -qm "code squashed (#99)"
    bash "$SELF" --base "$base4" --head HEAD --direct >/dev/null 2>&1
    echo "squash_pr=$?"

    # دفع مباشر بميديا بعد كل ده — لازم يفضل مسموح
    base5="$(git rev-parse HEAD)"
    echo c > schedule-videos/c.mp4
    git add -A && git commit -qm "queue: media"
    bash "$SELF" --base "$base5" --head HEAD --direct >/dev/null 2>&1
    echo "direct_after=$?"
  ) > "$out" 2>&1
  got_allowed="$(sed -n 's/^direct_allowed=//p' "$out")"
  got_forbidden="$(sed -n 's/^direct_forbidden=//p' "$out")"
  got_merge="$(sed -n 's/^merge_pr=//p' "$out")"
  got_squash="$(sed -n 's/^squash_pr=//p' "$out")"
  got_after="$(sed -n 's/^direct_after=//p' "$out")"
  if [ "$got_allowed" = "0" ]; then echo "✓ git: دفع مباشر بميديا بس → rc=0"; else echo "✗ git: دفع مباشر بميديا رجع rc=${got_allowed:-?} (المفروض 0)"; fail=$((fail + 1)); fi
  if [ "$got_forbidden" = "1" ]; then echo "✓ git: دفع مباشر بكود → rc=1"; else echo "✗ git: دفع مباشر بكود رجع rc=${got_forbidden:-?} (المفروض 1)"; fail=$((fail + 1)); fi
  if [ "$got_merge" = "0" ]; then echo "✓ git: دمج PR فيه كود → rc=0 (عدّى على المراجعة)"; else echo "✗ git: دمج PR رجع rc=${got_merge:-?} (المفروض 0)"; fail=$((fail + 1)); fi
  if [ "$got_squash" = "0" ]; then echo "✓ git: squash merge فيه كود → rc=0 (عدّى على المراجعة)"; else echo "✗ git: squash merge رجع rc=${got_squash:-?} (المفروض 0)"; fail=$((fail + 1)); fi
  if [ "$got_after" = "0" ]; then echo "✓ git: دفع مباشر بميديا بعد الدمج → rc=0"; else echo "✗ git: دفع مباشر بميديا رجع rc=${got_after:-?} (المفروض 0)"; fail=$((fail + 1)); fi
  rm -rf "$d" "$out"

  if [ "$fail" -gt 0 ]; then
    printf '\nself-test: %d فشل\n' "$fail"
    return 1
  fi
  echo ""
  echo "self-test: كل الحالات عدّت"
  return 0
}

main() {
  case "${1:-}" in
    --self-test) self_test; return $? ;;
    --base|--head|--files|--stdin|--direct) ;;
    "") usage; return 4 ;;
    *) echo "push-scope: خيار مش معروف: $1" >&2; usage; return 4 ;;
  esac

  local base="" head="" files="" direct=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --base)   base="${2:-}"; shift 2 ;;
      --head)   head="${2:-}"; shift 2 ;;
      --files)  files="${2:-}"; shift 2 ;;
      --stdin)  files="-"; shift ;;
      --direct) direct=1; shift ;;
      *) echo "push-scope: خيار مش معروف: $1" >&2; usage; return 4 ;;
    esac
  done

  if [ -n "$files" ]; then
    if [ "$files" = "-" ]; then report; return $?; fi
    [ -f "$files" ] || { echo "push-scope: الملف $files مش موجود" >&2; return 4; }
    report < "$files"; return $?
  fi

  [ -n "$base" ] && [ -n "$head" ] || { usage; return 4; }
  case "$base" in
    *0000000000000000000000000000000000000000)
      echo "push-scope: مرجع الدفعة كله أصفار — مفيش تاريخ أقارن بيه" >&2
      return 5 ;;
  esac

  if [ "$direct" -eq 1 ]; then
    direct_scan "$base" "$head"; return $?
  fi

  local changed
  if ! changed="$(git diff --name-only "${base}" "${head}" 2>/dev/null)"; then
    echo "push-scope: git diff فشل بين ${base} و${head}" >&2
    return 2
  fi
  printf '%s\n' "$changed" | report
  return $?
}

main "$@"
