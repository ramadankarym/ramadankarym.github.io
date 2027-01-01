# -*- coding: utf-8 -*-
"""اختبار استثناء السجل التاريخي — نفس الملف اللي بيستخدمه gate-scope و main-push-guard.

كل حالة بتتبني في مجلد مؤقت. الحالات اللي بتعتمد على تاريخ الكوميت بتبني
مستودع git حقيقي جوه المجلد المؤقت، وتعمل كوميت بتاريخ متحكم فيه، فالاختبار
بيمشي على نفس مسار الكود اللي بيشتغل في CI مش على محاكاة ليه.

الحالة اللي اتضافت بعد ملاحظة المراجع على #395: مانيفست مُرجّع لـ١ يناير
+ العلم + السبب، بس الكوميت النهاردة → لازم تترفض. قبل كده كانت بتعدّي،
وكان أي حد يقدر يعدّي باقة جديدة بتعديل المانيفست.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "history-exempt.py"
fail = 0
GOOD_MANIFEST = {"publish_at": "2027-01-01T20:45:00+02:00",
                 "delivered_before_gate": True,
                 "delivered_before_gate_reason": "نزلت قبل ما البوابة تتوصل"}


def run(pkg: Path) -> int:
    return subprocess.run([sys.executable, str(SCRIPT), str(pkg)],
                          capture_output=True, text=True).returncode


def report(label: str, got_exempt: bool, want_exempt: bool, rc: int) -> None:
    global fail
    if got_exempt != want_exempt:
        print(f"✗ {label}: المتوقع {'استثناء' if want_exempt else 'فحص'} "
              f"وطلع {'استثناء' if got_exempt else 'فحص'} (rc={rc})")
        fail = 1
    else:
        print(f"✓ {label}: {'مستثنى' if got_exempt else 'يتفحص'}")


def git(repo: Path, *args, date: str = None) -> None:
    env = dict(os.environ)
    if date:
        env["GIT_AUTHOR_DATE"] = date
        env["GIT_COMMITTER_DATE"] = date
    subprocess.run(["git", "-C", str(repo), *args], check=True,
                   capture_output=True, env=env)


def new_repo(tmp: Path, name: str) -> Path:
    repo = tmp / name
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    git(repo, "config", "user.email", "test@local")
    git(repo, "config", "user.name", "test")
    return repo


def commit_pkg(repo: Path, rel: str, manifest: dict, date: str) -> Path:
    pkg = repo / rel
    pkg.mkdir(parents=True, exist_ok=True)
    (pkg / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "package " + rel, date=date)
    return pkg


with tempfile.TemporaryDirectory(prefix="hist_exempt_") as tmpdir:
    tmp = Path(tmpdir)

    # ١) سليم: مانيفست ١ يناير وكوميت ١ يناير
    repo = new_repo(tmp, "ok")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily", GOOD_MANIFEST, "2027-01-01T20:45:00+02:00")
    rc = run(pkg)
    report("سليم (مانيفست ١ يناير · كوميت ١ يناير)", rc == 0, True, rc)

    # ٢) اللي المراجع طلبه: مانيفست مُرجّع لـ١ يناير بس الكوميت النهاردة
    repo = new_repo(tmp, "backdated")
    pkg = commit_pkg(repo, "deliveries/2027-01-02-daily", GOOD_MANIFEST, "2027-01-02T10:00:00+02:00")
    rc = run(pkg)
    report("مانيفست ١ يناير · كوميت ٢ يناير (التاريخ من git)", rc == 0, False, rc)

    # ٣) مانيفست بعد الحد حتى لو الكوميت ١ يناير
    repo = new_repo(tmp, "manifest_late")
    late = dict(GOOD_MANIFEST, publish_at="2027-01-02T00:30:00+02:00")
    pkg = commit_pkg(repo, "deliveries/2027-01-02-daily", late, "2027-01-01T09:00:00+02:00")
    rc = run(pkg)
    report("مانيفست ٢ يناير · كوميت ١ يناير", rc == 0, False, rc)

    # ٤) كوميت ٣١ ديسمبر (قبل الحد) — مسموح
    repo = new_repo(tmp, "early")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily", GOOD_MANIFEST, "2026-12-31T22:00:00+02:00")
    rc = run(pkg)
    report("كوميت ٣١ ديسمبر", rc == 0, True, rc)

    # ٥) الباقة اتضافت ٣١ ديسمبر واتعدّلت ٥ يناير — العبرة بأقدم كوميت ضافها
    repo = new_repo(tmp, "modified_later")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily", GOOD_MANIFEST, "2026-12-31T22:00:00+02:00")
    (pkg / "gate_result.json").write_text('{"verdict":"FAIL"}', encoding="utf-8")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "تعديل بعدين", date="2027-01-05T12:00:00+02:00")
    rc = run(pkg)
    report("اتضافت ٣١ ديسمبر واتعدّلت ٥ يناير", rc == 0, True, rc)

    # ٦) من غير العلم
    repo = new_repo(tmp, "no_flag")
    m = dict(GOOD_MANIFEST)
    m.pop("delivered_before_gate")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily", m, "2027-01-01T20:45:00+02:00")
    rc = run(pkg)
    report("من غير العلم", rc == 0, False, rc)

    # ٧) العلم نص مش true
    repo = new_repo(tmp, "flag_str")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily",
                     dict(GOOD_MANIFEST, delivered_before_gate="true"), "2027-01-01T20:45:00+02:00")
    rc = run(pkg)
    report("العلم = نص مش true", rc == 0, False, rc)

    # ٨) سبب فاضي
    repo = new_repo(tmp, "no_reason")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily",
                     dict(GOOD_MANIFEST, delivered_before_gate_reason="   "), "2027-01-01T20:45:00+02:00")
    rc = run(pkg)
    report("سبب فاضي", rc == 0, False, rc)

    # ٩) من غير تاريخ نشر
    repo = new_repo(tmp, "no_publish")
    m = dict(GOOD_MANIFEST)
    m.pop("publish_at")
    pkg = commit_pkg(repo, "deliveries/2027-01-01-daily", m, "2027-01-01T20:45:00+02:00")
    rc = run(pkg)
    report("من غير تاريخ نشر", rc == 0, False, rc)

    # ١٠) بره git خالص: مفيش تاريخ كوميت → يتفحص (فشل مغلق)
    plain = tmp / "plain" / "pkg"
    plain.mkdir(parents=True)
    (plain / "manifest.json").write_text(json.dumps(GOOD_MANIFEST, ensure_ascii=False), encoding="utf-8")
    rc = run(plain)
    report("بره مستودع git (مفيش تاريخ)", rc == 0, False, rc)

    # ١١) مجلد من غير مانيفست
    empty = tmp / "empty"
    empty.mkdir()
    rc = run(empty)
    report("مجلد من غير مانيفست", rc == 0, False, rc)

    # ١٢) استخدام غلط
    rc = subprocess.run([sys.executable, str(SCRIPT)], capture_output=True).returncode
    if rc != 2:
        print(f"✗ من غير وسيط: المفروض rc=2 وطلع {rc}")
        fail = 1
    else:
        print("✓ من غير وسيط: rc=2")

if fail:
    print("history-exempt self-test: FAIL")
    raise SystemExit(1)
print("history-exempt self-test: PASS")
