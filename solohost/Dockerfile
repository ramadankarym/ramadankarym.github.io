# صورة SoloHost لتطبيق «رمضان كريم»: ملفات الموقع الثابت نفسها داخل nginx.
# البناء من جذر الريبو:  docker build -f solohost/Dockerfile .
FROM nginx:1.27-alpine

COPY . /usr/share/nginx/html

# تحضير خاص بالتطبيق فقط: إزالة سكربت/زر تسجيل الدخول بباي من النسخة المدمجة.
# pi-signin.js لا يعمل إلا داخل Pi Browser، وداخل الحاوية تُقدَّم الصفحة من 127.0.0.1،
# فلا معنى له هناك. لا يمس هذا أي ملف في الموقع العام.
RUN set -eu; \
    for f in /usr/share/nginx/html/index.html /usr/share/nginx/html/en/index.html; do \
      sed -i -E 's#<script src="(\.\./|\./)?pi-signin\.js[^"]*"[^>]*></script>##' "$f"; \
      if grep -q 'pi-signin' "$f"; then echo "prepare: pi-signin ما زال موجودًا في $f" >&2; exit 1; fi; \
    done; \
    rm -f /usr/share/nginx/html/pi-signin.js; \
    if grep -q 'pi-signin\.js' /usr/share/nginx/html/sw.js; then sed -i '/pi-signin\.js/d' /usr/share/nginx/html/sw.js; fi; \
    if grep -q 'pi-signin' /usr/share/nginx/html/index.html /usr/share/nginx/html/en/index.html /usr/share/nginx/html/sw.js; then echo "prepare: بقايا pi-signin" >&2; exit 1; fi; \
    rm -rf /usr/share/nginx/html/solohost /usr/share/nginx/html/.github /usr/share/nginx/html/.githooks

EXPOSE 80
