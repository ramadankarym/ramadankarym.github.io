#!/usr/bin/env bash
# اختبار سالب لاستثناء PR المدموج: كل حالة بتكسر شرط واحد وبتتأكد إنه بيترفض.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
S="$HERE/pr-exempt.sh"
fail=0

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cd "$tmp" || exit 1
git init -q -b main . && git config user.email t@t && git config user.name t
echo a > f && git add -A && git commit -qm "base"
C="$tmp/c1"; echo b > f && git commit -qam "feat: حاجة (#397)" && C="$(git rev-parse HEAD)"
echo c > f && git commit -qam "chore: حاجة (#999)" && C999="$(git rev-parse HEAD)"
echo d > f && git commit -qam "chore: من غير رقم" && CNO="$(git rev-parse HEAD)"

# مُقلّد gh: بيقرا الرد من متغيّرات البيئة
cat > "$tmp/fakegh" <<'FAKE'
#!/usr/bin/env bash
# fakegh api <path> --jq <expr>  — بيرد على كل تعبير لوحده زي gh الحقيقي
path="$2"; expr="${4:-}"
case "$path" in
  */pulls/397)
    case "$expr" in
      *merged_at*)       printf '%s\n' "${FAKE_MERGED_AT:-2027-01-01T10:00:00Z}" ;;
      *merged*)          printf '%s\n' "${FAKE_397_MERGED:-true}" ;;
      *merge_commit_sha*) printf '%s\n' "${FAKE_397_MCS:-}" ;;
      *head*)            printf '%s\n' "${FAKE_397_HEAD:-1111111111111111111111111111111111111111}" ;;
      *) exit 1 ;;
    esac ;;
  */pulls/999) exit 1 ;;
  */commits/*/status)
    case "$expr" in
      *created_at*) printf '%s\n' "${FAKE_REVIEW_AT:-2027-01-01T09:00:00Z}" ;;
      *)            printf '%s\n' "${FAKE_REVIEW:-success}" ;;
    esac ;;
  */commits/*/pulls)  printf '%s\n' "${FAKE_ASSOC:-}" ;;
  *) exit 1 ;;
esac
FAKE
chmod +x "$tmp/fakegh"

run() { # run <label> <commit> <want: 0|1> <env...>
  local label="$1" c="$2" want="$3"; shift 3
  local out rc
  out="$(env GH_CMD="$tmp/fakegh" REPO="o/r" FAKE_397_MCS="$C" "$@" bash "$S" "$c" 2>&1)"; rc=$?
  if [ "$rc" -ne "$want" ]; then
    printf '✗ %s: اتوقع rc=%s وطلع %s\n   %s\n' "$label" "$want" "$rc" "$out"; fail=1
  else
    printf '✓ %s: rc=%s — %s\n' "$label" "$rc" "$(printf '%s' "$out" | tail -1)"
  fi
}

run "PR مدموج وموقّع ومطابق للـsquash" "$C" 0
run "PR مش موجود على GitHub" "$C999" 1
run "PR مدموج بس مش موقّع" "$C" 1 FAKE_REVIEW=pending
run "PR موجود بس مش مدموج" "$C" 1 FAKE_397_MERGED=false
run "PR مدموج بس الكوميت مش مطابق" "$C" 1 FAKE_397_MCS=0000000000000000000000000000000000000000
run "توقيع بعد الدمج لكوميت مش في القائمة" "$C" 1 FAKE_REVIEW_AT=2027-01-01T12:00:00Z
run "توقيع بعد الدمج لكوميت في القائمة المؤقتة" "$C" 0 FAKE_REVIEW_AT=2027-01-01T12:00:00Z PR_LATE_SIGN_ALLOW="$C"
run "رسالة من غير رقم PR والـAPI مالاقاش" "$CNO" 1
run "رسالة من غير رقم PR بس الـAPI لاقى PR مدموج مطابق" "$CNO" 0 FAKE_ASSOC=397 FAKE_397_MCS="$CNO"

if [ "$fail" -eq 0 ]; then echo "pr-exempt self-test: PASS"; else echo "pr-exempt self-test: FAIL"; fi
exit "$fail"
