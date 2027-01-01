#!/usr/bin/env bash
# الباقات اللي دخلت main من كوميتات عادية (مش من دمج PR).
#
# كان المنطق ده جوّه .github/workflows/main-push-guard.yml كخط أنابيب:
#   for c in $(git rev-list ...); do git diff --name-only "$c^" "$c"; done | grep -E ... | sort -u
# وفي الخطوة دي `pipefail` شغّال. أول دفع على main فيه دمج PR بس (مفيش كوميت
# عادي خالص) → مفيش أي سطر يعدّي من grep → grep بيرجع 1 → pipefail بيرجّع 1
# → `set -e` بيقتل الخطوة. النتيجة: الحارس بقى **أحمر على main** ورسالته نفسها
# بتقول «مفيش دفع مباشر … كله عدّى على المراجعة». حصل مع دمج #395/#394
# (a43b2924) — يعني الحارس كان هيفضل أحمر على كل دفع فيه دمج PR بس.
#
# الفرق عن النسخة اللي كانت في الـworkflow: السكربت ده بيرجع 0 دايمًا، والناتج
# الفاضي معناه «مفيش باقات» مش «فشل». والحالات اللي فيها كوميتات عادية لسه
# بتطلّع أسماء الباقات زي ما هي.

set -uo pipefail

PKG_RE='^deliveries/[0-9]{4}-[0-9]{2}-[0-9]{2}[A-Za-z0-9_-]*/'

collect() {
  local base="$1" head="$2" c
  for c in $(git rev-list --first-parent --no-merges --reverse "$base..$head" 2>/dev/null); do
    git diff --name-only "$c^" "$c" 2>/dev/null || true
  done | grep -E "$PKG_RE" | cut -d/ -f2 | sort -u || true
  return 0
}

self_test() {
  local tmp rc=0
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' RETURN

  # ١) مدى فيه دمج PR بس — المفروض ناتج فاضي وrc=0 (ده العيب اللي اتصلح)
  local r="$tmp/mergeonly"
  mkdir -p "$r" && cd "$r" || return 1
  git init -q -b main . && git config user.email t@t && git config user.name t
  echo a > f.txt && git add -A && git commit -qm base
  local base; base="$(git rev-parse HEAD)"
  git checkout -q -b side && echo b > g.txt && git add -A && git commit -qm side
  git checkout -q main && git merge -q --no-ff side -m "Merge pull request #1 from side"
  local head; head="$(git rev-parse HEAD)"
  local out; out="$(bash "$HERE/entered-packages.sh" "$base" "$head")"; local rc1=$?
  if [ "$rc1" -ne 0 ] || [ -n "$out" ]; then
    echo "✗ دمج PR بس: rc=$rc1 والناتج «$out» — المفروض rc=0 وفاضي"; rc=1
  else
    echo "✓ دمج PR بس: rc=0 ومفيش باقات"
  fi

  # ٢) كوميت عادي بيضيف باقة — لازم تطلع باسمها
  local r2="$tmp/plain"
  mkdir -p "$r2" && cd "$r2" || return 1
  git init -q -b main . && git config user.email t@t && git config user.name t
  echo a > f.txt && git add -A && git commit -qm base
  local base2; base2="$(git rev-parse HEAD)"
  mkdir -p deliveries/2027-01-03-daily && echo '{}' > deliveries/2027-01-03-daily/manifest.json
  git add -A && git commit -qm "باقة"
  local head2; head2="$(git rev-parse HEAD)"
  local out2; out2="$(bash "$HERE/entered-packages.sh" "$base2" "$head2")"; local rc2=$?
  if [ "$rc2" -ne 0 ] || [ "$out2" != "2027-01-03-daily" ]; then
    echo "✗ كوميت عادي بيضيف باقة: rc=$rc2 والناتج «$out2»"; rc=1
  else
    echo "✓ كوميت عادي بيضيف باقة: طلّعت 2027-01-03-daily"
  fi

  # ٣) مدى فاضي (base = head) — ناتج فاضي وrc=0
  local out3; out3="$(bash "$HERE/entered-packages.sh" "$base2" "$base2")"; local rc3=$?
  if [ "$rc3" -ne 0 ] || [ -n "$out3" ]; then
    echo "✗ مدى فاضي: rc=$rc3 والناتج «$out3»"; rc=1
  else
    echo "✓ مدى فاضي: rc=0 ومفيش باقات"
  fi

  if [ "$rc" -eq 0 ]; then echo "entered-packages self-test: PASS"; else echo "entered-packages self-test: FAIL"; fi
  return "$rc"
}

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

case "${1:-}" in
  --self-test) self_test ;;
  "")
    echo "الاستخدام: tools/delivery/entered-packages.sh <base> <head> | --self-test" >&2
    exit 2 ;;
  *)
    collect "$1" "${2:-HEAD}" ;;
esac
