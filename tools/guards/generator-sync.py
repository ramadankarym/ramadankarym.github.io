#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""حارس تزامن المولّدات: تشغيل المولّد على نسخة نضيفة لازم يطلّع نفس المخرَج الملتزم.

المشكلة اللي اتشافت (٢ يناير ٢٠٢٧): المولّدات في main كانت متأخرة عن الصفحات
الملتزمة — إعادة التوليد كانت بتمسح gtag.js و cannon-fx.js ولينك المدونة من
صفحات fr/tr/ur/id/ru، وأي حد يشغّل المولّد كان هيمسح حاجات شغالة من غير ما ياخد
باله. الحارس ده بيشغّل المولّدات على نسخة من الشجرة ويقارن الناتج بالملفات
الموجودة، وأي فرق = فشل.

الاستخدام:
  python3 tools/guards/generator-sync.py
  python3 tools/guards/generator-sync.py --self-test
أكواد الخروج: 0 تمام · 1 فيه فرق أو خطأ
"""
import argparse
import filecmp
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# المولّدات اللي بتكتب صفحات، والمجلدات اللي بتتحكم فيها.
GENERATORS = ['tools/lang/build.mjs', 'tools/id/build.mjs', 'tools/ru/build.mjs', 'tools/sitemap/build.mjs']
OUTPUT_DIRS = ['fr', 'tr', 'ur', 'id', 'ru']
# الخريطة بقى بيولّدها tools/sitemap/build.mjs لوحده (٢ يناير ٢٠٢٧)، فالتلاتة
# ملفات دي بقت جزء من المقارنة: sitemap.xml و sitemaps/main.xml و sitemap-index.xml.
SKIP = set()
MAP_FILES = ['sitemap.xml', os.path.join('sitemaps', 'main.xml'), 'sitemap-index.xml']
IGNORE_DIRS = {'.git', 'node_modules', '_site', 'parked'}


def copy_tree(src, dst):
    def ignore(dirname, names):
        return [n for n in names if n in IGNORE_DIRS]
    shutil.copytree(src, dst, ignore=ignore, symlinks=True)


def run_generators(tree):
    for gen in GENERATORS:
        path = os.path.join(tree, gen)
        if not os.path.exists(path):
            return f'المولّد مش موجود: {gen}'
        r = subprocess.run(['node', path], cwd=tree, capture_output=True, text=True)
        if r.returncode != 0:
            tail = (r.stderr or r.stdout or '').strip().splitlines()[-3:]
            return f'المولّد {gen} فشل (exit {r.returncode}): ' + ' | '.join(tail)
    return None


def compare(tree, root):
    """قارن مخرَج المولّد في tree بالملفات في root. بترجّع لستة اختلافات."""
    diffs = []
    for d in OUTPUT_DIRS:
        base = os.path.join(root, d)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = [n for n in dirnames if n not in IGNORE_DIRS]
            for fn in filenames:
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, root)
                if rel in SKIP or not fn.endswith(('.html', '.json', '.xml')):
                    continue
                other = os.path.join(tree, rel)
                if not os.path.exists(other):
                    diffs.append((rel, 'المولّد مش بيكتب الملف ده خالص'))
                    continue
                if not filecmp.cmp(full, other, shallow=False):
                    diffs.append((rel, first_diff(full, other)))
    for rel in MAP_FILES:
        full = os.path.join(root, rel)
        other = os.path.join(tree, rel)
        if not os.path.exists(full):
            continue
        if not os.path.exists(other):
            diffs.append((rel, 'المولّد مش بيكتب الملف ده خالص'))
        elif not filecmp.cmp(full, other, shallow=False):
            diffs.append((rel, first_diff(full, other)))
    return diffs


def first_diff(a, b):
    with open(a, encoding='utf-8', errors='replace') as fa, open(b, encoding='utf-8', errors='replace') as fb:
        la, lb = fa.readlines(), fb.readlines()
    for i in range(min(len(la), len(lb))):
        if la[i] != lb[i]:
            return f'أول فرق عند السطر {i + 1}: الموجود «{la[i].strip()[:90]}» · المولّد «{lb[i].strip()[:90]}»'
    return f'عدد السطور مختلف: الموجود {len(la)} · المولّد {len(lb)}'


def check(root):
    tmp = tempfile.mkdtemp(prefix='gensync-')
    try:
        tree = os.path.join(tmp, 'repo')
        copy_tree(root, tree)
        err = run_generators(tree)
        if err:
            print('✗ ' + err)
            return 1
        diffs = compare(tree, root)
        if diffs:
            print(f'✗ المولّد مش مطابق للمخرَج الملتزم — {len(diffs)} ملف:')
            for rel, why in diffs[:10]:
                print(f'    {rel}: {why}')
            if len(diffs) > 10:
                print(f'    … و{len(diffs) - 10} كمان')
            print('    الإصلاح في المولّد نفسه، وبعدين أعد التوليد — مش العكس.')
            return 1
        print('✓ كل مولّد بيعيد إنتاج المخرَج الملتزم بالحرف')
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def self_test():
    """اختبار سالب: نفس الشجرة، بس نعدّل ملف مولَّد قبل المقارنة — لازم يقع."""
    ok = 0
    tmp = tempfile.mkdtemp(prefix='gensync-selftest-')
    try:
        tree = os.path.join(tmp, 'repo')
        copy_tree(ROOT, tree)
        err = run_generators(tree)
        if err:
            print('✗ ' + err)
            return 1
        # (١) نسخة نضيفة: لازم تعدّي
        diffs = compare(tree, ROOT)
        if diffs:
            print(f'✗ الشجرة الأصلية نفسها فيها {len(diffs)} فرق — الاختبار مش صالح')
            for rel, why in diffs[:5]:
                print(f'    {rel}: {why}')
            return 1
        print('✓ الشجرة النضيفة بتعدّي')
        ok += 1
        # (٢) نغيّر ملف مولَّد في نسخة تانية ونشوف الحارس بيمسكه
        target = os.path.join(tree, 'fr', 'index.html')
        with open(target, encoding='utf-8') as f:
            body = f.read()
        with open(target, 'w', encoding='utf-8') as f:
            f.write(body.replace('</body>', '<script src="/fake-drift.js"></script>\n</body>', 1))
        diffs = compare(tree, ROOT)
        caught = any(rel == os.path.join('fr', 'index.html') for rel, _ in diffs)
        print(f'{f"✓" if caught else "✗"} الفرق المزروع في fr/index.html اتكشف ({len(diffs)} ملف)')
        if not caught:
            return 1
        ok += 1
        # (٣) ملف المولّد مسحه = المولّد مش بيكتبه: لازم يقع كمان
        os.remove(os.path.join(tree, 'id', 'index.html'))
        diffs = compare(tree, ROOT)
        caught2 = any(rel == os.path.join('id', 'index.html') for rel, _ in diffs)
        print(f'{f"✓" if caught2 else "✗"} ملف ناقص من المولّد اتكشف')
        if not caught2:
            return 1
        ok += 1
        # (٤) الخريطة: ملف واحد بس (sitemap.xml) من ٢ يناير ٢٠٢٧ — لو حد كتب فيه
        # بإيده (لينك زيادة)، المقارنة لازم تمسكها
        sm = os.path.join(tree, 'sitemap.xml')
        with open(sm, encoding='utf-8') as f:
            smbody = f.read()
        with open(sm, 'w', encoding='utf-8') as f:
            f.write(smbody.replace('</urlset>', '  <url>\n    <loc>https://ramadankarym.github.io/</loc>\n  </url>\n</urlset>'))
        diffs = compare(tree, ROOT)
        caught3 = any(rel == os.path.join('sitemap.xml') for rel, _ in diffs)
        print(f'{f"✓" if caught3 else "✗"} تعديل بإيد في sitemap.xml اتكشف')
        if not caught3:
            return 1
        ok += 1
        print(f'كل حالات الاختبار الذاتي ({ok}) عدّت')
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--self-test', action='store_true')
    args = ap.parse_args()
    sys.exit(self_test() if args.self_test else check(ROOT))


if __name__ == '__main__':
    main()
