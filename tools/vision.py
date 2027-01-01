#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""طبقة الرؤية — عين على الصورة نفسها، مش على الإعلان.

props.py بيحرس الإعلان (props/drinks اللي بنكتبها). الطبقة دي بتحرس الصورة:
بتسأل مزوّد رؤية «إيه اللي في الصورة؟» وترجّع تاجات، وprops.py بيحكم عليها
بنفس قوايم الممنوع/المسموح. الفصل مقصود: القوايم والحكم في مكان واحد،
والمزوّد قابل للتبديل (Azure Vision الليلة، أو أي مزوّد تاني بعد كده).

المزوّدين:
  · AzureVision   — Azure AI Vision (Image Analysis). المفتاح من البيئة/ملف،
                    مش من الكود ومش من الريبو.
  · FakeVision    — مزوّد للاختبار: بيرجّع تاجات جاهزة من غير شبكة.
  · NullVision    — مفيش مفتاح: بيرجّع status="unavailable" بدل ما يعدّي كدب.

إعداد Azure (في البيئة أو في ملف، مش في الريبو):
    AZURE_VISION_ENDPOINT=https://<resource>.cognitiveservices.azure.com
    AZURE_VISION_KEY=...            # أو AZURE_VISION_KEY_FILE=/path/to/secret
    AZURE_VISION_API=v3.2           # اختياري: v3.2 (افتراضي) أو v4.0
"""
import json
import os
import urllib.error
import urllib.request


class BaseVision:
    name = "base"
    status = "unavailable"

    def analyze(self, path):  # pragma: no cover - واجهة
        raise NotImplementedError

    def describe(self):
        return {"provider": self.name, "status": self.status}


class NullVision(BaseVision):
    """مفيش مزوّد — الفحص بيرجع «مش منطبق» بدل ما يعدّي."""

    name = "none"
    status = "unavailable"

    def __init__(self, reason="مفيش مفتاح رؤية مضبوط"):
        self.reason = reason

    def analyze(self, path):
        return {"status": "unavailable", "provider": self.name,
                "tags": [], "error": self.reason}


class FakeVision(BaseVision):
    """للاختبار: تاجات ثابتة لكل صورة (أو دالة بترجع تاجات)."""

    name = "fake"
    status = "ready"

    def __init__(self, tags):
        self._tags = tags

    def analyze(self, path):
        tags = self._tags(path) if callable(self._tags) else self._tags
        out = []
        for t in tags or []:
            if isinstance(t, dict):
                out.append({"label": t.get("label", ""), "score": float(t.get("score", 1.0))})
            else:
                out.append({"label": str(t), "score": 1.0})
        return {"status": "ready", "provider": self.name, "tags": out, "error": None}


class AzureVision(BaseVision):
    """Azure AI Vision — Image Analysis (tags + objects)."""

    name = "azure"

    def __init__(self, endpoint, key, api="v3.2", timeout=30):
        self.endpoint = (endpoint or "").rstrip("/")
        self.key = key
        self.api = api
        self.timeout = timeout
        self.status = "ready" if (self.endpoint and key) else "unavailable"

    def _url(self):
        if self.api.startswith("v4"):
            return (f"{self.endpoint}/computervision:analyze"
                    "?api-version=2024-02-01&features=tags,objects")
        return f"{self.endpoint}/vision/v3.2/analyze?visualFeatures=Tags,Objects"

    def analyze(self, path):
        if self.status != "ready":
            return {"status": "unavailable", "provider": self.name,
                    "tags": [], "error": "endpoint/key ناقصين"}
        try:
            with open(path, "rb") as fh:
                body = fh.read()
        except OSError as exc:
            return {"status": "error", "provider": self.name, "tags": [], "error": str(exc)}
        req = urllib.request.Request(
            self._url(), data=body, method="POST",
            headers={"Content-Type": "application/octet-stream",
                     "Ocp-Apim-Subscription-Key": self.key})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", "replace")[:300]
            return {"status": "error", "provider": self.name, "tags": [],
                    "error": f"HTTP {exc.code}: {detail}"}
        except Exception as exc:
            return {"status": "error", "provider": self.name, "tags": [], "error": str(exc)}
        tags = []
        for t in (data.get("tags") or data.get("tagsResult", {}).get("values") or []):
            label = t.get("name") or t.get("tag", {}).get("name") or ""
            score = t.get("confidence") or t.get("tag", {}).get("confidence") or 0.0
            if label:
                tags.append({"label": label, "score": float(score)})
        for o in (data.get("objects") or data.get("objectsResult", {}).get("values") or []):
            obj = o.get("object", o)
            label = obj.get("object") or obj.get("name") or ""
            score = obj.get("confidence", 0.0)
            if label:
                tags.append({"label": label, "score": float(score)})
        return {"status": "ready", "provider": self.name, "tags": tags, "error": None}


def _read_key():
    key = os.environ.get("AZURE_VISION_KEY", "").strip()
    if key:
        return key
    path = os.environ.get("AZURE_VISION_KEY_FILE", "").strip()
    if path and os.path.exists(path):
        try:
            return open(path, encoding="utf-8").read().strip()
        except OSError:
            return ""
    return ""


def provider_from_env():
    """مزوّد جاهز لو المفاتيح موجودة، وإلا NullVision (مش منطبق)."""
    endpoint = os.environ.get("AZURE_VISION_ENDPOINT", "").strip()
    key = _read_key()
    if not (endpoint and key):
        return NullVision("AZURE_VISION_ENDPOINT/AZURE_VISION_KEY مش مضبوطين")
    api = os.environ.get("AZURE_VISION_API", "v3.2").strip() or "v3.2"
    return AzureVision(endpoint, key, api=api)


if __name__ == "__main__":
    import sys
    v = provider_from_env()
    print(json.dumps(v.describe(), ensure_ascii=False))
    for p in sys.argv[1:]:
        print(json.dumps(v.analyze(p), ensure_ascii=False))
