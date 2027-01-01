#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""استثناء «السجل التاريخي» — منطق واحد بيستخدمه الاثنين.

الباقة اللي نزلت فعلًا قبل ما البوابة تتوصل بمسار البناء محفوظة بحكمها الحقيقي
(FAIL) عشان يبان، ومش منطقي نعيد فحصها بقواعد اتولدت بعد ما خرجت للناس.

الاستثناء ضيّق (قرار Main، ١ يناير ٢٠٢٧ ٥:٢٢ م) — تلات شروط مع بعض:
  ١) `delivered_before_gate` = true في المانيفست.
  ٢) `delivered_before_gate_reason` فيه سبب مكتوب (مش فاضي).
  ٣) تاريخ النشر (بتوقيت القاهرة) ≤ ٢٠٢٧-٠١-٠١.

بيستخدمه:
  • `tools/gate-scope.sh` — يطلّع الباقة القديمة من نطاق الفحص في الـPR.
  • `.github/workflows/main-push-guard.yml` — ما يرفضش باقة تاريخية نتيجتها FAIL.

الاستخدام:
    python3 tools/delivery/history-exempt.py <package_dir>
أكواد الخروج: 0 = مستثنى · 1 = مش مستثنى (تتفحص عادي) · 2 = استخدام غلط
"""
import json
import os
import sys
from datetime import datetime, timezone

CUTOFF = "2027-01-01"  # آخر يوم مسموح للاستثناء (القاهرة)


def cairo_day(stamp: str) -> str:
    """تاريخ القاهرة من طابع ISO، أو '' لو الطابع مش مقروء."""
    if not stamp:
        return ""
    try:
        dt = datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))
    except ValueError:
        return ""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        dt = dt.astimezone(ZoneInfo("Africa/Cairo"))
    except Exception:
        dt = dt.astimezone(timezone.utc)
    return dt.date().isoformat()


def exempt(pkg_dir: str) -> bool:
    """True لو الباقة سجل تاريخي بالنسبه للقاعدة."""
    try:
        with open(os.path.join(pkg_dir, "manifest.json"), encoding="utf-8") as fh:
            m = json.load(fh)
    except Exception:
        return False
    if m.get("delivered_before_gate") is not True:
        return False
    if not str(m.get("delivered_before_gate_reason") or "").strip():
        return False
    day = cairo_day(m.get("publish_at") or "")
    if not day:
        return False
    return day <= CUTOFF


def main() -> int:
    if len(sys.argv) != 2:
        print("الاستخدام: python3 tools/delivery/history-exempt.py <package_dir>", file=sys.stderr)
        return 2
    return 0 if exempt(sys.argv[1]) else 1


if __name__ == "__main__":
    raise SystemExit(main())
