# -*- coding: utf-8 -*-
"""اختبار استثناء السجل التاريخي — نفس الملف اللي بيستخدمه gate-scope و main-push-guard.

كل حالة بتتبني في مجلد مؤقت، فمفيش اعتماد على أي باقة حقيقية في الريبو.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "history-exempt.py"
fail = 0


def run(pkg: Path) -> int:
    return subprocess.run([sys.executable, str(SCRIPT), str(pkg)],
                          capture_output=True, text=True).returncode


CASES = [
    # (اسم، مانيفست، المفروض يتستثنى؟)
    ("سجل تاريخي سليم (١ يناير + سبب)", {"publish_at": "2027-01-01T20:45:00+02:00",
                                        "delivered_before_gate": True,
                                        "delivered_before_gate_reason": "نزلت قبل ما البوابة تتوصل"}, True),
    ("١ يناير ٢٣:٥٩ القاهرة — آخر لحظة مسموحة", {"publish_at": "2027-01-01T23:59:00+02:00",
                                                "delivered_before_gate": True,
                                                "delivered_before_gate_reason": "سبب"}, True),
    ("٢ يناير — بعد الحد", {"publish_at": "2027-01-02T00:30:00+02:00",
                            "delivered_before_gate": True,
                            "delivered_before_gate_reason": "سبب"}, False),
    ("من غير سبب مكتوب", {"publish_at": "2027-01-01T20:45:00+02:00",
                          "delivered_before_gate": True,
                          "delivered_before_gate_reason": "   "}, False),
    ("من غير العلم", {"publish_at": "2027-01-01T20:45:00+02:00",
                      "delivered_before_gate_reason": "سبب"}, False),
    ("العلم = نص مش true", {"publish_at": "2027-01-01T20:45:00+02:00",
                            "delivered_before_gate": "true",
                            "delivered_before_gate_reason": "سبب"}, False),
    ("من غير تاريخ نشر", {"delivered_before_gate": True,
                          "delivered_before_gate_reason": "سبب"}, False),
]

with tempfile.TemporaryDirectory(prefix="hist_exempt_") as tmp:
    for i, (label, manifest, want) in enumerate(CASES):
        pkg = Path(tmp) / f"p{i}"
        pkg.mkdir()
        (pkg / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
        rc = run(pkg)
        got = (rc == 0)
        if got != want:
            print(f"✗ {label}: المتوقع {'استثناء' if want else 'فحص'} وطلع {'استثناء' if got else 'فحص'} (rc={rc})")
            fail = 1
        else:
            print(f"✓ {label}: {'مستثنى' if got else 'يتفحص'}")

    # مجلد من غير مانيفست أصلًا
    empty = Path(tmp) / "empty"
    empty.mkdir()
    rc = run(empty)
    if rc != 1:
        print(f"✗ مجلد من غير مانيفست: المفروض rc=1 وطلع {rc}")
        fail = 1
    else:
        print("✓ مجلد من غير مانيفست: مش مستثنى")

if fail:
    print("history-exempt self-test: FAIL")
    raise SystemExit(1)
print("history-exempt self-test: PASS")
