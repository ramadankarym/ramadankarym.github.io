/* إمساكية رمضان ١٤٤٨ على تقويم الزائر: ملف واحد فيه التلاتين يوم، بيتولد من صفحة محافظته نفسها.
   مفيش ملفات .ics مخزّنة على الموقع، ومفيش أي بيانات بتطلع من الجهاز. */
(function () {
  'use strict';
  var btn = document.getElementById('imsak-cal');
  if (!btn) return;
  var labelEl = document.getElementById('imsak-cal-label');
  var noteEl = document.getElementById('imsak-cal-note');
  var statusEl = document.getElementById('imsak-cal-status');
  var EN = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var SITE = 'https://ramadankarym.github.io';

  /* slug, اسم المحافظة بالعربي، بالإنجليزي، المدينة زي ما هي في قايمة مواقيت الصلاة */
  var GOVS = [
    ['cairo','القاهرة','Cairo','القاهرة'],
    ['alexandria','الأسكندرية','Alexandria','الأسكندرية'],
    ['portsaid','بورسعيد','Port Said','بورسعيد'],
    ['suez','السويس','Suez','السويس'],
    ['damietta','دمياط','Damietta','دمياط'],
    ['dakahlia','الدقهلية','Dakahlia','المنصورة'],
    ['sharqia','الشرقية','Sharqia','الزقازيق'],
    ['qalyubia','القليوبية','Qalyubia','بنها'],
    ['kafrelsheikh','كفر الشيخ','Kafr El-Sheikh','كفر الشيخ'],
    ['gharbia','الغربية','Gharbia','طنطا'],
    ['menoufia','المنوفية','Menoufia','شبين الكوم'],
    ['beheira','البحيرة','Beheira','دمنهور'],
    ['ismailia','الإسماعيلية','Ismailia','الإسماعيلية'],
    ['giza','الجيزة','Giza','الجيزة'],
    ['benisuef','بني سويف','Beni Suef','بني سويف'],
    ['fayoum','الفيوم','Fayoum','الفيوم'],
    ['minya','المنيا','Minya','المنيا'],
    ['asyut','أسيوط','Asyut','أسيوط'],
    ['sohag','سوهاج','Sohag','سوهاج'],
    ['qena','قنا','Qena','قنا'],
    ['luxor','الأقصر','Luxor','الأقصر'],
    ['aswan','أسوان','Aswan','أسوان'],
    ['redsea','البحر الأحمر','Red Sea','الغردقة'],
    ['newvalley','الوادي الجديد','New Valley','الخارجة'],
    ['matrouh','مطروح','Matrouh','مرسى مطروح'],
    ['northsinai','شمال سيناء','North Sinai','العريش'],
    ['southsinai','جنوب سيناء','South Sinai','شرم الشيخ']
  ];
  /* مدن في قايمة المواقيت مش مراكز محافظات: بتروح لمحافظتها */
  var ALIAS = {'6 أكتوبر':'giza','العاشر من رمضان':'sharqia','ميت غمر':'dakahlia','الطور':'southsinai','6 October':'giza','10th of Ramadan':'sharqia','Mit Ghamr':'dakahlia','El Tor':'southsinai'};

  var bySlug = {}, byCity = {};
  GOVS.forEach(function (g) { bySlug[g[0]] = g; byCity[g[3]] = g; });

  function currentCity() {
    try {
      var s = JSON.parse(localStorage.getItem('rk-prayer-v2'));
      var P = window.PrayerTimes;
      if (s && P && P.COUNTRIES) {
        for (var i = 0; i < P.COUNTRIES.length; i++) {
          var co = P.COUNTRIES[i];
          if (co.c === s.cc && co.cities[s.ci]) return co.cities[s.ci][0];
        }
      }
      if (P && P.guess) {
        var g = P.guess();
        if (g) for (var k = 0; k < P.COUNTRIES.length; k++) {
          if (P.COUNTRIES[k].c === g.cc && P.COUNTRIES[k].cities[g.ci]) return P.COUNTRIES[k].cities[g.ci][0];
        }
      }
    } catch (e) {}
    return null;
  }

  function govFor(city) {
    if (city && byCity[city]) return byCity[city];
    if (city && ALIAS[city] && bySlug[ALIAS[city]]) return bySlug[ALIAS[city]];
    return bySlug.cairo;
  }

  var gov = govFor(currentCity());

  function paint() {
    if (EN) {
      labelEl.textContent = 'Add the ' + gov[2] + ' imsakiyya to your calendar';
      noteEl.textContent = '30 days in one file · opens in Apple, Google and Samsung calendars';
    } else {
      labelEl.textContent = 'أضف إمساكية ' + gov[1] + ' على تقويمك';
      noteEl.textContent = '٣٠ يوم في ملف واحد · يفتح على آيفون وأندرويد وجوجل كالندر';
    }
  }
  paint();

  /* أرقام عربية-هندية → لاتينية، و«٤:٥٣ ص» → [4,53] */
  function num(s) {
    return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
                    .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
  }
  function clock(s) {
    var t = num(s), m = t.match(/(\d{1,2}):(\d{2})\s*([صمAPap]?)/);
    if (!m) return null;
    var h = parseInt(m[1], 10) % 12;
    if (/[مpP]/.test(m[3])) h += 12;
    return { h: h, m: parseInt(m[2], 10), text: m[1] + ':' + m[2] + (m[3] ? ' ' + m[3] : '') };
  }
  function stamp(iso, c) {
    var d = iso.replace(/-/g, '');
    return d + 'T' + ('0' + c.h).slice(-2) + ('0' + c.m).slice(-2) + '00';
  }
  function utcStamp() {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
  function esc(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  /* تقطيع السطور على ٧٢ بايت: بيفضّل يقف عند مسافة، ولو الكلمة أطول من سطر بيقطعها حرف حرف من غير ما يبوّظ العربي */
  function fold(line) {
    var enc = new TextEncoder(), parts = [], cur = '', bytes = 0;
    function addChar(ch) {
      var b = enc.encode(ch).length;
      if (bytes + b > 72) { parts.push(cur); cur = ' ' + ch; bytes = 1 + b; }
      else { cur += ch; bytes += b; }
    }
    var words = line.split(' ');
    for (var i = 0; i < words.length; i++) {
      if (i > 0) {
        if (bytes + 1 > 72) { parts.push(cur); cur = ' '; bytes = 1; }
        else { cur += ' '; bytes += 1; }
      }
      var w = words[i], wb = enc.encode(w).length;
      if (bytes + wb <= 72) { cur += w; bytes += wb; }
      else { for (var k = 0; k < w.length; k++) addChar(w[k]); }
    }
    parts.push(cur);
    return parts.join('\r\n');
  }

  function rowsFrom(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    return [].slice.call(doc.querySelectorAll('tbody tr[data-iso]')).map(function (tr) {
      var c = tr.cells;
      return {
        iso: tr.getAttribute('data-iso'),
        day: num(c[0].textContent).match(/\d+/)[0],
        imsak: c[1].textContent.trim(), fajr: c[2].textContent.trim(), sunrise: c[3].textContent.trim(),
        dhuhr: c[4].textContent.trim(), asr: c[5].textContent.trim(), maghrib: c[6].textContent.trim(),
        isha: c[7].textContent.trim()
      };
    });
  }

  function buildIcs(rows) {
    var name = EN ? 'Ramadan 1448 imsakiyya — ' + gov[2] : 'إمساكية رمضان ١٤٤٨ — ' + gov[1];
    var url = SITE + '/imsakiyya/' + gov[0] + '/';
    var L = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ramadankarym//imsakiyya-1448//' + (EN ? 'EN' : 'AR'),
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + esc(name), 'X-WR-TIMEZONE:Africa/Cairo',
      'X-WR-CALDESC:' + esc(EN ? 'Imsak and iftar for every day of Ramadan 1448 in ' + gov[2] + '. ' + url : 'الإمساك والإفطار لكل يوم في رمضان ١٤٤٨ — ' + gov[1] + '. ' + url),
      'BEGIN:VTIMEZONE', 'TZID:Africa/Cairo', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0200', 'TZNAME:EET', 'END:STANDARD', 'END:VTIMEZONE'
    ];
    var stampNow = utcStamp();
    rows.forEach(function (r) {
      var a = clock(r.imsak), b = clock(r.maghrib);
      if (!a || !b) return;
      var title = EN ? 'Ramadan day ' + r.day + ' — imsak ' + a.text + ', iftar ' + b.text
                     : 'صيام رمضان · يوم ' + r.day + ' — الإمساك ' + a.text + ' والإفطار ' + b.text;
      var desc = (EN
        ? 'Imsak ' + r.imsak + '\nFajr ' + r.fajr + '\nSunrise ' + r.sunrise + '\nDhuhr ' + r.dhuhr + '\nAsr ' + r.asr + '\nMaghrib ' + r.maghrib + '\nIsha ' + r.isha
        : 'الإمساك ' + r.imsak + '\nالفجر ' + r.fajr + '\nالشروق ' + r.sunrise + '\nالظهر ' + r.dhuhr + '\nالعصر ' + r.asr + '\nالمغرب ' + r.maghrib + '\nالعشاء ' + r.isha)
        + '\n\n' + name + '\n' + url;
      L.push('BEGIN:VEVENT');
      L.push('UID:imsakiyya-1448-' + r.iso + '-' + gov[0] + '@ramadankarym.github.io');
      L.push('DTSTAMP:' + stampNow);
      L.push('DTSTART;TZID=Africa/Cairo:' + stamp(r.iso, a));
      L.push('DTEND;TZID=Africa/Cairo:' + stamp(r.iso, b));
      L.push('SUMMARY:' + esc(title));
      L.push('DESCRIPTION:' + esc(desc));
      L.push('TRANSP:TRANSPARENT');
      L.push('BEGIN:VALARM', 'TRIGGER;RELATED=END:-PT15M', 'ACTION:DISPLAY',
             'DESCRIPTION:' + esc(EN ? 'Iftar in 15 minutes' : 'الإفطار بعد ١٥ دقيقة'), 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  function save(ics) {
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'imsakiyya-1448-' + gov[0] + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function ar(n) {
    return EN ? String(n) : String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }
  function say(msg, isErr) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.className = 'ib-cal-status' + (isErr ? ' err' : '');
    statusEl.textContent = msg;
  }

  btn.addEventListener('click', function () {
    if (btn.getAttribute('aria-busy') === 'true') return;
    btn.setAttribute('aria-busy', 'true');
    say(EN ? 'Preparing the ' + gov[2] + ' imsakiyya…' : 'بنجهّز إمساكية ' + gov[1] + '…');
    fetch('/imsakiyya/' + gov[0] + '/', { credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (html) {
        var rows = rowsFrom(html);
        if (rows.length < 29) throw new Error('rows ' + rows.length);
        save(buildIcs(rows));
        say(EN
          ? 'Done: ' + rows.length + ' days of ' + gov[2] + '. Open the downloaded file and it adds them all at once.'
          : 'تم: ' + ar(rows.length) + ' يوم لإمساكية ' + gov[1] + '. افتح الملف اللي اتنزّل وهيضيفهم مرة واحدة.');
      })
      .catch(function () {
        say(EN ? 'Could not build the file. Open the governorate page and try again.' : 'الملف ما اتبناش. افتح صفحة محافظتك وجرب تاني.', true);
      })
      .then(function () { btn.removeAttribute('aria-busy'); });
  });
})();
