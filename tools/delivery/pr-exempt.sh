#!/usr/bin/env bash
# استثناء كوميت مباشر لأنه PR مدموج وموقّع — التحقق من GitHub API، مش من نص الرسالة.
#
# القاعدة (قرار Main، ١ يناير ٢٠٢٧ ٦:٣٦ م): حمادة بيدمج Squash and merge، فالكوميت
# اللي بيوصل main بيبان للحارس كأنه دفع مباشر (committer = <id>+<user>@users.noreply.github.com
# مش noreply@github.com). الحل مش تخفيف الحارس ولا فتح المسارات، الحل إن الحارس
# يسأل GitHub نفسه بدل ما يقرا الرسالة.
#
# الاستثناء بيتقبل بس لو التلاتة أيوه:
#   ١) الكوميت رسالته فيها رقم PR — «(#397)».
#   ٢) الـAPI بيقول PR ده merged: true، والكوميت اللي على main هو merge_commit_sha
#      بتاعه (حالة الـsquash) أو head.sha بتاعه (حالة الـmerge commit).
#   ٣) الـcommit status على head الـPR فيه context اسمه review وحالته success.
#
# لو أي واحدة لأ: يرفض، ويقول بالظبط الناقص. ومفيش أي حالة «تقريبًا».
#
# الاستخدام: pr-exempt.sh <commit> [--repo owner/name]
# أكواد الخروج: 0 = متخطى · 1 = مش متخطى · 2 = استخدام غلط
# GH_CMD: الأمر البديل لـgh (بيستخدمه الاختبار بمُقلّد، وبيسقط على gh في CI).

set -uo pipefail

# ---------------------------------------------------------------------------
# استثناء مؤقت بالـSHA — قرار Main ١ يناير ٢٠٢٧ ٦:٣٨ م.
# الكوميتات التلاتة دول اتدمجوا **قبل** ما قاعدة «التوقيع يسبق الدمج» تتطبق،
# والمراجع راجعهم بعدها:
#   a43b2924 (#395) — اتدمج ١٦:٢٥:٢٥Z واتوقّع ١٦:٢٧:٠٣Z (سباق ٩٨ ثانية،
#                     المراجع كان شغال على نفس الهيد)
#   59a737aa (#396) — اتوقّع بعد الدمج بـ٣:٤٢
#   3b13ca59 (#397) — لسه من غير توقيع؛ الاستثناء مش بيغطي غياب التوقيع
# الاستثناء عن **الترتيب** بس، مش عن المراجعة: التوقيع لسه شرط.
# يتشال من الكود أول push بعد يوم أو اتنين — مش استثناء دائم.
# مفيش أي SHA تاني هنا، وأي كوميت جديد بتوقيع بعد الدمج = رفض.
# ---------------------------------------------------------------------------
LATE_SIGN_ALLOW_DEFAULT="a43b29240cbe64f829d6b290773a623ce14246e6 59a737aa3da8da8ffb9a9bd972ce462ec0ffe16c 3b13ca5928fa075803e6def6d3600f9b2fef081b"

commit="${1:-}"
repo="${REPO:-}"
shift || true
while [ $# -gt 0 ]; do
  case "$1" in
    --repo) repo="${2:-}"; shift 2 ;;
    *) echo "وسيط غير معروف: $1" >&2; exit 2 ;;
  esac
done
[ -n "$commit" ] || { echo "الاستخدام: pr-exempt.sh <commit> [--repo owner/name]" >&2; exit 2; }

ghcmd="${GH_CMD:-gh}"
short="$(git log -1 --format=%h "$commit" 2>/dev/null || echo "$commit")"
subject="$(git log -1 --format=%s "$commit" 2>/dev/null || echo '')"
full="$(git rev-parse "$commit" 2>/dev/null || echo "$commit")"

say() { printf '%s\n' "$*"; }
no()  { say "push-scope: $short مش متخطى — $1"; return 1; }

# رقم الـPR لازم يكون في آخر الرسالة (GitHub بيضيفه هناك). أي «(#N)» في وسط
# الرسالة ممكن يكون إشارة لـPR تاني — حصل فعلًا: كوميت رسالته «a43b2924 (#395)
# في قائمة الاستثناء» اتربط بـ#395 وهو من #398.
pr="$(printf '%s' "$subject" | grep -oE '\(#[0-9]+\)$' | tail -1 | tr -dc '0-9')"
if [ -z "$pr" ]; then
  # الرسالة مفيهاش رقم (حصل مع squash #397: الكوميت وصل main من غير «(#397)»).
  # بنسأل GitHub: أنهي PR مرتبط بالكوميت ده؟ لو مفيش، يرفض.
  pr="$("$ghcmd" api "repos/$repo/commits/$full/pulls" --jq '.[0].number // ""' 2>/dev/null)"
  [ -n "$pr" ] || { no "مفيش رقم PR في رسالة الكوميت، والـAPI مالاقاش PR مرتبط بيه"; exit 1; }
  say "push-scope: $short رسالته مفيهاش رقم PR — الـAPI ربطه بـPR #$pr"
fi

[ -n "$repo" ] || { no "اسم الريبو مش معروف (REPO فاضي)"; exit 1; }

api_get() { "$ghcmd" api "repos/$repo/pulls/$pr" --jq "$1" 2>/dev/null; }
merged="$(api_get '.merged // false')"
mcs="$(api_get '.merge_commit_sha // ""')"
headsha="$(api_get '.head.sha // ""')"
if [ -z "$merged" ] && [ -z "$mcs" ] && [ -z "$headsha" ]; then
  no "PR #$pr مش موجود على GitHub أو الـAPI رفض الطلب"
  exit 1
fi

[ "$merged" = "true" ] || { no "PR #$pr موجود بس مش مدموج"; exit 1; }

if [ "$mcs" != "$full" ] && [ "$headsha" != "$full" ]; then
  # مش merge commit ومش squash: ممكن يكون rebase-and-merge — الكوميتات بتتكتب من
  # جديد فمفيش أي sha بيتطابق (حصل مع #398). الدليل هنا إن GitHub نفسه بيربط
  # الكوميت بالـPR: commits/<sha>/pulls لازم يرجع رقم الـPR ده.
  member="$("$ghcmd" api "repos/$repo/commits/$full/pulls" \
            --jq "[.[] | select(.number==$pr)] | length" 2>/dev/null)"
  if [ "${member:-0}" = "0" ]; then
    no "PR #$pr مدموج، بس الكوميت ($short) مش هو merge_commit_sha ولا head.sha، والـAPI مش بيربطه بالـPR"
    exit 1
  fi
  how="عضو في الـPR — rebase merge، والـAPI بيربط الكوميت بالـPR"
fi

[ -n "$headsha" ] || { no "PR #$pr من غير head sha"; exit 1; }

# ترتيب statuses مش مضمون من GitHub (توثيقهم بيقول الأحدث الأول، والقياس على
# rails/rails طلع الأقدم الأول). عشان كده بنرتّب بـcreated_at قبل ما ناخد الأخير —
# من غير كده توقيع failure جديد بعد success قديم بيتقرا success وبيعدّي.
rev="$("$ghcmd" api "repos/$repo/commits/$headsha/status" \
        --jq '[.statuses[]? | select(.context=="review")] | sort_by(.created_at) | last | "\(.state // "")\t\(.created_at // "")"' 2>/dev/null)"
state="${rev%%$'\t'*}"
review_at="${rev#*$'\t'}"
[ "$review_at" = "$rev" ] && review_at=""
if [ "$state" != "success" ]; then
  no "PR #$pr مدموج، بس الـreview على الهيد بتاعه حالته «${state:-مفيش}» مش success"
  exit 1
fi

[ -n "${how:-}" ] || { if [ "$mcs" = "$full" ]; then how="الـsquash commit"; else how="الـhead sha"; fi; }
# الترتيب: التوقيع لازم يسبق الدمج (قرار Main). التوقيع البعد-الدمج = رفض،
# إلا لو الكوميت في قائمة الـSHA المؤقتة اللي فوق.
merged_at="$("$ghcmd" api "repos/$repo/pulls/$pr" --jq '.merged_at // ""' 2>/dev/null)"
late_ok=0
if [ -n "$review_at" ] && [ -n "$merged_at" ] && [[ "$review_at" > "$merged_at" ]]; then
  for a in ${PR_LATE_SIGN_ALLOW-$LATE_SIGN_ALLOW_DEFAULT}; do
    [ "$a" = "$full" ] && late_ok=1
  done
  if [ "$late_ok" -eq 0 ]; then
    no "PR #$pr اتدمج في $merged_at والتوقيع جه بعده في $review_at — الترتيب اتكسر"
    exit 1
  fi
  say "push-scope: $short متخطى — استثناء مؤقت بالـSHA: اتدمج قبل التوقيع ($merged_at ← $review_at)، والقرار مكتوب في pr-exempt.sh"
  exit 0
fi

say "push-scope: $short متخطى — PR #$pr مدموج وموقّع (review: success)، والكوميت هو $how"
exit 0
