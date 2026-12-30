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
  printf '%s\n' "${pkgs}"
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
