#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""جمع عيّنة الكاشف — كل صورة بتتفحص بتتحفظ مع حكمها.

الهدف (١ يناير ٢٠٢٧): نوصل ٢٠-٣٠ صورة متسمّاة، وبعدها نحوّل حكم الكاشف من
warn لـblock بأرقام حقيقية بدل التخمين.

كل سطر في tools/images/samples/labels.jsonl:
    {"sha256","path","label":"accepted|rejected|unknown","warn":[],"block":[],
     "detections":[{label,score}],"provider","at"}

الاستخدام:
    python3 tools/images/samples.py add IMAGE [--label accepted|rejected] [--note ...]
    python3 tools/images/samples.py spec spec.json [--label accepted]
    python3 tools/images/samples.py stats
"""
import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tools/images/samples/labels.jsonl"

sys.path.insert(0, str(ROOT / "tools"))
import props as propscheck        # noqa: E402
import vision as visionmod        # noqa: E402


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def record(path, label="unknown", note="", vision=None, out=OUT):
    v = vision or visionmod.local_yolo()
    res = propscheck.check_image(path, [], v)
    row = {
        "sha256": sha256(path),
        "path": str(path),
        "label": label,
        "note": note,
        "provider": res.get("provider"),
        "status": res.get("status"),
        "warn": res.get("warnings") or [],
        "block": res.get("problems") or [],
        "detections": [{"label": t["label"], "score": t["score"]}
                       for t in (res.get("tags") or [])[:12]],
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")
    return row


def stats(out=OUT):
    if not out.exists():
        return {"total": 0, "accepted": 0, "rejected": 0, "unknown": 0, "warned": 0}
    rows = [json.loads(l) for l in out.read_text(encoding="utf-8").splitlines() if l.strip()]
    by = {}
    for r in rows:
        by[r.get("label", "unknown")] = by.get(r.get("label", "unknown"), 0) + 1
    return {"total": len(rows), "accepted": by.get("accepted", 0),
            "rejected": by.get("rejected", 0), "unknown": by.get("unknown", 0),
            "warned": sum(1 for r in rows if r.get("warn"))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["add", "spec", "stats"])
    ap.add_argument("target", nargs="?")
    ap.add_argument("--label", default="unknown")
    ap.add_argument("--note", default="")
    a = ap.parse_args()
    if a.cmd == "stats":
        print(json.dumps(stats(), ensure_ascii=False))
        return 0
    v = visionmod.local_yolo()
    if a.cmd == "add":
        print(json.dumps(record(a.target, a.label, a.note, v), ensure_ascii=False))
        return 0
    data = json.loads(Path(a.target).read_text(encoding="utf-8"))
    items = data.get("slides") if isinstance(data, dict) else data
    n = 0
    for it in items or []:
        src = it.get("src")
        if src and Path(src).exists():
            record(src, a.label, it.get("key", ""), v)
            n += 1
    print(json.dumps({"recorded": n, **stats()}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
