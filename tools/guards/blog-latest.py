#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""فحص المدونة: أحدث بوست لازم يظهر على صفحتها الرئيسية، ومفيش حالة فاضية.

المشكلة اللي اتشافت: الصفحة الرئيسية للمدونة عرضت آخر بوست بتاريخ ٣٠ ديسمبر
مرة، ومرة تانية ظهرت فاضية. الفحص ده بيقارن أحدث بوست في فيد المدونة باللي
ظاهر على الصفحة، وبيفشل لو الصفحة فاضية أو الأحدث مش ظاهر.

الاستخدام:
  python3 tools/guards/blog-latest.py
  python3 tools/guards/blog-latest.py --self-test
أكواد الخروج: 0 تمام · 1 فيه مشكلة
"""
import argparse
import json
import re
import sys
import urllib.request

BLOG = "https://ramadankareem2027.blogspot.com"
EMPTY_MARKERS = ("لا يوجد أي شيء هنا", "لا توجد مشاركات", "No posts", "There are no posts")


def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; ramadan-kareem-check)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "ignore")


def newest_from_feed(html):
    d = json.loads(html)
    entries = d["feed"].get("entry", [])
    if not entries:
        return None, None
    e = entries[0]
    return e["title"]["$t"], e["published"]["$t"][:10]


def titles_on_page(html):
    out = re.findall(r"<h3[^>]*class=['\"]post-title[^>]*>(.*?)</h3>", html, re.S)
    return [re.sub(r"<[^>]+>", "", t).strip() for t in out]


def normalize(s):
    s = re.sub(r"&#\d+;", " ", s)
    return " ".join(re.sub(r"[^\w\u0621-\u064A]+", " ", s).split()).lower()


def check(page_html, feed_html):
    errs = []
    for m in EMPTY_MARKERS:
        if m in page_html:
            errs.append(f"صفحة المدونة فيها حالة فاضية: «{m}»")
    title, date = newest_from_feed(feed_html)
    if not title:
        return errs + ["فيد المدونة مفيهوش أي بوست"]
    page_titles = [normalize(t) for t in titles_on_page(page_html)]
    if not page_titles:
        errs.append("مفيش أي عنوان بوست ظاهر على صفحة المدونة")
    elif normalize(title) not in " | ".join(page_titles):
        errs.append(f"أحدث بوست ({date}) «{title}» مش ظاهر على صفحة المدونة")
    return errs


def self_test():
    ok = True
    def chk(n, c):
        nonlocal ok
        print(("✓ " if c else "✗ ") + n)
        ok = ok and c
    feed = json.dumps({"feed": {"entry": [
        {"title": {"$t": "قضاء الصيام اللي فات"}, "published": {"$t": "2027-01-01T10:00:00+02:00"}},
        {"title": {"$t": "بوست أقدم"}, "published": {"$t": "2026-12-30T10:00:00+02:00"}}]}}, ensure_ascii=False)
    page_ok = '<h3 class="post-title">قضاء الصيام اللي فات</h3><h3 class="post-title">بوست أقدم</h3>'
    chk("أحدث بوست ظاهر بيعدي", check(page_ok, feed) == [])
    page_old = '<h3 class="post-title">بوست أقدم</h3>'
    chk("أحدث بوست مش ظاهر بيتمسك", any("مش ظاهر" in e for e in check(page_old, feed)))
    page_empty = "<div>لا يوجد أي شيء هنا</div>"
    chk("الحالة الفاضية بتتمسك", any("فاضية" in e for e in check(page_empty, feed)))
    page_none = "<html><body></body></html>"
    chk("صفحة من غير عناوين بتتمسك", any("مفيش أي عنوان" in e for e in check(page_none, feed)))
    feed_empty = json.dumps({"feed": {"entry": []}})
    chk("فيد فاضي بيتمسك", any("فيد" in e for e in check(page_ok, feed_empty)))
    print("blog-latest self-test: " + ("PASS" if ok else "FAIL"))
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--page-file")
    ap.add_argument("--feed-file")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    try:
        page = open(a.page_file, encoding="utf-8").read() if a.page_file else fetch(BLOG + "/")
        feed = open(a.feed_file, encoding="utf-8").read() if a.feed_file else fetch(BLOG + "/feeds/posts/default?alt=json&max-results=5")
    except Exception as exc:
        print(f"✗ مش قادر أقرا المدونة: {exc}")
        return 1
    errs = check(page, feed)
    if errs:
        print("✗ مشكلة في صفحة المدونة:")
        for e in errs:
            print("   - " + e)
        return 1
    print("✓ أحدث بوست ظاهر على صفحة المدونة، ومفيش حالة فاضية")
    return 0


if __name__ == "__main__":
    sys.exit(main())
