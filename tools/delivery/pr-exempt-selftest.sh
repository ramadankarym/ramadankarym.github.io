#!/usr/bin/env bash
# اختبار سالب لاستثناء PR المدموج. المُقلّد بيمرّر تعبير jq الحقيقي على JSON
# حقيقي بـjq — يعني التست بيغطي التعبير نفسه، مش بيرد بقيمة جاهزة.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
S="$HERE/pr-exempt.sh"
fail=0

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cd "$tmp" || exit 1
git init -q -b main . && git config user.email t@t && git config user.name t
echo a > f && git add -A && git commit -qm "base"
echo b > f && git commit -qam "feat: حاجة (#397)" && C="$(git rev-parse HEAD)"
echo c > f && git commit -qam "chore: حاجة (#999)" && C999="$(git rev-parse HEAD)"
echo d > f && git commit -qam "chore: من غير رقم" && CNO="$(git rev-parse HEAD)"

cat > "$tmp/fakegh" <<'FAKE'
#!/usr/bin/env bash
path="$2"; expr="${4:-}"
case "$path" in
  */pulls/999) exit 1 ;;
  */pulls/*)          printf '%s' "${FAKE_PR_JSON:-{\"merged\":true,\"merge_commit_sha\":\"\",\"head\":{\"sha\":\"1111111111111111111111111111111111111111\"},\"merged_at\":\"2027-01-01T10:00:00Z\"}}" | jq -r "$expr" ;;
  */commits/*/status) printf '%s' "${FAKE_STATUS_JSON:-{\"statuses\":[{\"context\":\"review\",\"state\":\"success\",\"created_at\":\"2027-01-01T09:00:00Z\"}]}}" | jq -r "$expr" ;;
  */commits/*/pulls)  printf '%s' "${FAKE_PULLS_JSON:-[]}" | jq -r "$expr" ;;
  *) exit 1 ;;
esac
FAKE
chmod +x "$tmp/fakegh"

pr_json() { printf '{"merged":%s,"merge_commit_sha":"%s","head":{"sha":"%s"},"merged_at":"%s"}' "$1" "$2" "$3" "$4"; }

run() { # run <label> <commit> <want> <env...>
  local label="$1" c="$2" want="$3"; shift 3
  local out rc
  out="$(env GH_CMD="$tmp/fakegh" REPO="o/r" "$@" bash "$S" "$c" 2>&1)"; rc=$?
  if [ "$rc" -ne "$want" ]; then
    printf '✗ %s: اتوقع rc=%s وطلع %s\n   %s\n' "$label" "$want" "$rc" "$out"; fail=1
  else
    printf '✓ %s: rc=%s — %s\n' "$label" "$rc" "$(printf '%s' "$out" | tail -1)"
  fi
}

OK_STATUS='{"statuses":[{"context":"review","state":"success","created_at":"2027-01-01T09:00:00Z"}]}'

run "PR مدموج وموقّع قبل الدمج ومطابق للـsquash" "$C" 0 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS"

run "PR مش موجود على GitHub" "$C999" 1

run "PR مدموج بس الـreview لسه pending" "$C" 1 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON='{"statuses":[{"context":"review","state":"pending","created_at":"2027-01-01T09:00:00Z"}]}'

run "PR موجود بس مش مدموج" "$C" 1 \
    FAKE_PR_JSON="$(pr_json false "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS"

run "PR مدموج والكوميت مش مطابق والـAPI مش بيربطه" "$C" 1 \
    FAKE_PR_JSON="$(pr_json true 0000000000000000000000000000000000000000 2222222222222222222222222222222222222222 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS" \
    FAKE_PULLS_JSON='[]'

# rebase-and-merge: الكوميتات بتتكتب من جديد، فمفيش sha بيتطابق — العبرة بربط الـAPI
run "rebase merge: الـAPI بيربط الكوميت بالـPR" "$C" 0 \
    FAKE_PR_JSON="$(pr_json true 0000000000000000000000000000000000000000 2222222222222222222222222222222222222222 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS" \
    FAKE_PULLS_JSON='[{"number":397}]' \
    PR_LATE_SIGN_ALLOW=""

# العيب اللي المراجع لقاه: ترتيب statuses مش مضمون. النتيجة العبرة بالأحدث.
run "success قديم + failure جديد → مرفوض" "$C" 1 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON='{"statuses":[{"context":"review","state":"success","created_at":"2027-01-01T09:00:00Z"},{"context":"review","state":"failure","created_at":"2027-01-01T11:00:00Z"}]}'

run "failure قديم + success جديد → بيعدّي" "$C" 0 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T12:00:00Z)" \
    FAKE_STATUS_JSON='{"statuses":[{"context":"review","state":"failure","created_at":"2027-01-01T09:00:00Z"},{"context":"review","state":"success","created_at":"2027-01-01T11:00:00Z"}]}'

run "توقيع بعد الدمج لكوميت مش في القائمة" "$C" 1 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON='{"statuses":[{"context":"review","state":"success","created_at":"2027-01-01T12:00:00Z"}]}'

run "توقيع بعد الدمج لكوميت في القائمة المؤقتة" "$C" 0 \
    FAKE_PR_JSON="$(pr_json true "$C" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON='{"statuses":[{"context":"review","state":"success","created_at":"2027-01-01T12:00:00Z"}]}' \
    PR_LATE_SIGN_ALLOW="$C"

run "رسالة من غير رقم PR والـAPI مالاقاش" "$CNO" 1 \
    FAKE_PR_JSON="$(pr_json true "$CNO" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS" \
    FAKE_PULLS_JSON='[]'

run "رسالة من غير رقم PR بس الـAPI لاقى PR مدموج مطابق" "$CNO" 0 \
    FAKE_PR_JSON="$(pr_json true "$CNO" 1111111111111111111111111111111111111111 2027-01-01T10:00:00Z)" \
    FAKE_STATUS_JSON="$OK_STATUS" \
    FAKE_PULLS_JSON='[{"number":397}]'

if [ "$fail" -eq 0 ]; then echo "pr-exempt self-test: PASS"; else echo "pr-exempt self-test: FAIL"; fi
exit "$fail"
