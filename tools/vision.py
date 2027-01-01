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
    """مفيش مزوّد.

    status="unavailable"        → محدش طالب الفحص (تشغيل محلي بدون مفاتيح): مش منطبق.
    status="missing_dependency" → الفحص متوقّع ومش قادر (مكتبة/موديل ناقص) → فشل.
    """

    name = "none"

    def __init__(self, reason="مفيش مفتاح رؤية مضبوط", status="unavailable"):
        self.reason = reason
        self.status = status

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



# ---------------------------------------------------------------------------
# كاشف محلي (YOLOv8n على ONNX) — من غير torch في CI
# ---------------------------------------------------------------------------
# قرار ١ يناير ٢٠٢٧: yolov8n على imgsz=1280 (أسرع وأصغر وأنضف على الصور المقبولة
# من 8s)، والحكم warn مش block لحد ما نجمع ٢٠-٣٠ صورة متسمّاة.
# الموديل: tools/images/models/yolov8n-1280.onnx (أو YOLO_ONNX_PATH).

COCO = {
    0: "person", 39: "bottle", 40: "wine glass", 41: "cup",
    45: "bowl", 47: "apple", 48: "sandwich", 49: "orange",
    55: "cake", 56: "chair", 57: "couch", 60: "dining table",
}


class LocalYolo(BaseVision):
    """كاشف كائنات محلي على ONNX Runtime — بيرجّع تاجات بالثقة."""

    name = "yolo"
    kind = "detector"

    def __init__(self, model_path, imgsz=1280, conf=0.15, iou=0.45):
        self.model_path = str(model_path)
        self.imgsz = imgsz
        self.conf = conf
        self.iou = iou
        self._sess = None
        self._np = None
        self.status = "ready" if os.path.exists(self.model_path) else "missing_dependency"
        self._error = None if self.status == "ready" else f"الموديل مش موجود: {self.model_path}"

    def _load(self):
        if self._sess is not None:
            return True
        try:
            import numpy as np
            import onnxruntime as ort
        except ImportError as exc:
            # الموديل موجود في الريبو يعني الفحص متوقّع → نقص المكتبة = فشل، مش تعدية.
            self.status = "missing_dependency"
            self._error = f"onnxruntime مش مثبت والفحص متوقّع: {exc}"
            return False
        try:
            self._sess = ort.InferenceSession(self.model_path,
                                              providers=["CPUExecutionProvider"])
            self._np = np
            return True
        except Exception as exc:
            self.status, self._error = "error", f"فشل تحميل الموديل: {exc}"
            return False

    def _preprocess(self, path):
        from PIL import Image
        np = self._np
        im = Image.open(path).convert("RGB")
        w0, h0 = im.size
        s = self.imgsz / max(w0, h0)
        nw, nh = int(round(w0 * s)), int(round(h0 * s))
        im = im.resize((nw, nh), Image.BILINEAR)
        canvas = Image.new("RGB", (self.imgsz, self.imgsz), (114, 114, 114))
        dx, dy = (self.imgsz - nw) // 2, (self.imgsz - nh) // 2
        canvas.paste(im, (dx, dy))
        arr = np.asarray(canvas, dtype=np.float32) / 255.0
        return arr.transpose(2, 0, 1)[None], s, dx, dy

    def analyze(self, path):
        if not self._load():
            return {"status": self.status, "provider": self.name, "tags": [],
                    "error": self._error}
        np = self._np
        try:
            inp, _s, _dx, _dy = self._preprocess(path)
        except Exception as exc:
            return {"status": "error", "provider": self.name, "tags": [], "error": str(exc)}
        try:
            name = self._sess.get_inputs()[0].name
            out = self._sess.run(None, {name: inp})[0]
        except Exception as exc:
            return {"status": "error", "provider": self.name, "tags": [], "error": str(exc)}
        pred = np.squeeze(out, 0)
        if pred.shape[0] < pred.shape[1]:
            pred = pred.transpose(1, 0)
        boxes, scores, classes = [], [], []
        for row in pred:
            cls_scores = row[4:]
            cid = int(cls_scores.argmax())
            conf = float(cls_scores[cid])
            if conf < self.conf:
                continue
            cx, cy, bw, bh = row[0], row[1], row[2], row[3]
            boxes.append([float(cx - bw / 2), float(cy - bh / 2), float(bw), float(bh)])
            scores.append(conf)
            classes.append(cid)
        keep = _nms(np, boxes, scores, self.iou) if boxes else []
        # الصندوق لازم: قاعدة الصب (٢ يناير ٢٠٢٧) بتقرا العلاقة بين القزازة
        # والكوب — مين أعلى من مين — مش الوجود لوحده. إحداثيات ٠..١ على الكانفس.
        tags = []
        for i in keep:
            bx, by, bw, bh = boxes[i]
            tags.append({"label": COCO.get(classes[i], f"class{classes[i]}"),
                         "score": round(float(scores[i]), 3),
                         "box": [round(bx / self.imgsz, 4), round(by / self.imgsz, 4),
                                 round(bw / self.imgsz, 4), round(bh / self.imgsz, 4)]})
        tags.sort(key=lambda t: -t["score"])
        return {"status": "ready", "provider": self.name, "tags": tags, "error": None,
                "kind": "detector"}


def _nms(np, boxes, scores, iou_thr):
    """NMS بسيط بالـnumpy."""
    b = np.array(boxes, dtype=np.float32)
    sc = np.array(scores, dtype=np.float32)
    x1, y1 = b[:, 0], b[:, 1]
    x2, y2 = b[:, 0] + b[:, 2], b[:, 1] + b[:, 3]
    areas = (x2 - x1) * (y2 - y1)
    order = sc.argsort()[::-1]
    keep = []
    while order.size:
        i = order[0]
        keep.append(int(i))
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0.0, xx2 - xx1)
        h = np.maximum(0.0, yy2 - yy1)
        inter = w * h
        ovr = inter / np.maximum(1e-6, areas[i] + areas[order[1:]] - inter)
        order = order[1:][ovr <= iou_thr]
    return keep


def _model_in_repo():
    """الموديل موجود في الريبو؟ (يعني الفحص متوقّع، مش اختياري)."""
    here = os.path.dirname(os.path.abspath(__file__))
    return os.path.exists(os.path.join(here, "images", "models", "yolov8n-1280.onnx"))


def local_yolo(model_path=None):
    """بيرجّع LocalYolo لو الموديل موجود، وإلا NullVision."""
    path = model_path or os.environ.get("YOLO_ONNX_PATH", "").strip()
    if not path:
        here = os.path.dirname(os.path.abspath(__file__))
        path = os.path.join(here, "images", "models", "yolov8n-1280.onnx")
    if os.path.exists(path):
        return LocalYolo(path)
    # الموديل بيتشحن في الريبو، فغيابه يعني تركيب مكسور — مش «مفيش فحص».
    return NullVision(f"موديل YOLO مش موجود: {path}", status="missing_dependency")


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
    """بيرجّع أفضل مزوّد متاح.

    الترتيب: VISION_PROVIDER (yolo|azure) لو محدد → كاشف YOLO المحلي لو الموديل
    موجود → Azure لو المفاتيح موجودة → NullVision («مش منطبق»).
    الكاشف المحلي أولًا: أسرع وأرخص ومش محتاج شبكة في CI.
    """
    want = os.environ.get("VISION_PROVIDER", "").strip().lower()
    endpoint = os.environ.get("AZURE_VISION_ENDPOINT", "").strip()
    key = _read_key()
    if want == "azure":
        if endpoint and key:
            api = os.environ.get("AZURE_VISION_API", "v3.2").strip() or "v3.2"
            return AzureVision(endpoint, key, api=api)
        return NullVision("VISION_PROVIDER=azure بس المفاتيح ناقصة",
                          status="missing_dependency")
    if want == "yolo":
        return local_yolo()
    yolo = local_yolo()
    if yolo.status == "ready":
        return yolo
    if yolo.status == "missing_dependency" and _model_in_repo():
        # الموديل بيتشحن في الريبو، يعني الفحص متوقّع. الحالة تفضل «ناقص تبعية»
        # عشان البوابة تفشل — ممنوع تتحول «مش منطبق» وتعدّي.
        return yolo
    if endpoint and key:
        api = os.environ.get("AZURE_VISION_API", "v3.2").strip() or "v3.2"
        return AzureVision(endpoint, key, api=api)
    return NullVision("مفيش مزوّد رؤية: مفيش موديل YOLO ولا مفاتيح Azure")


if __name__ == "__main__":
    import sys
    v = provider_from_env()
    print(json.dumps(v.describe(), ensure_ascii=False))
    for p in sys.argv[1:]:
        print(json.dumps(v.analyze(p), ensure_ascii=False))
