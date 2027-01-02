#!/usr/bin/env node
/* صفحات اللغات: الأردية والإندونيسية والتركية والفرنسية.
   نفس العداد ونفس مصدر المواقيت؛ الترجمات نص وظيفي فقط (مفيش نقل آيات أو أحاديث هنا).
   الاستخدام: node tools/lang/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const govs = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/imsakiyya/governorates.json'), 'utf8'));

const EN = { cairo: 'Cairo', alexandria: 'Alexandria', portsaid: 'Port Said', suez: 'Suez', damietta: 'Damietta', dakahlia: 'Dakahlia', sharqia: 'Sharqia', qalyubia: 'Qalyubia', kafrelsheikh: 'Kafr El-Sheikh', gharbia: 'Gharbia', menoufia: 'Menoufia', beheira: 'Beheira', ismailia: 'Ismailia', giza: 'Giza', benisuef: 'Beni Suef', fayoum: 'Fayoum', minya: 'Minya', asyut: 'Asyut', sohag: 'Sohag', qena: 'Qena', luxor: 'Luxor', aswan: 'Aswan', redsea: 'Red Sea', newvalley: 'New Valley', matrouh: 'Matrouh', northsinai: 'North Sinai', southsinai: 'South Sinai' };
const CITY = { cairo: 'Cairo', alexandria: 'Alexandria', portsaid: 'Port Said', suez: 'Suez', damietta: 'Damietta', dakahlia: 'Mansoura', sharqia: 'Zagazig', qalyubia: 'Banha', kafrelsheikh: 'Kafr El-Sheikh', gharbia: 'Tanta', menoufia: 'Shebin El-Kom', beheira: 'Damanhur', ismailia: 'Ismailia', giza: 'Giza', benisuef: 'Beni Suef', fayoum: 'Fayoum', minya: 'Minya', asyut: 'Asyut', sohag: 'Sohag', qena: 'Qena', luxor: 'Luxor', aswan: 'Aswan', redsea: 'Hurghada', newvalley: 'Kharga', matrouh: 'Marsa Matruh', northsinai: 'Arish', southsinai: 'Sharm El-Sheikh' };

const LANGS = {
  ur: {
    dir: 'rtl', name: 'اردو', htmlLang: 'ur', digits: 'ur',
    months: ['', 'محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاولی', 'جمادی الثانیہ', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدہ', 'ذو الحجہ'],
    hijriSuffix: ' ھ', kicker: 'رمضان ۱۴۴۸ تک کتنے دن باقی ہیں', calendarCta: 'رمضان کے اوقات اپنے کیلنڈر میں',
    social: ['فیس بک صفحہ', 'فیس بک گروپ', 'واٹس ایپ کمیونٹی', 'ٹیلی گرام چینل', 'ٹک ٹاک', 'ہمیں فالو کریں', 'یوٹیوب', 'انسٹاگرام'],
    blog: 'بلاگ',
    qrTitle: 'کوڈ اسکین کریں', qrSub: 'رمضان کریم اپنے موبائل پر کھولیں',
    title: 'رمضان 2027 کب ہے؟ باقی دن اور امساکیہ | رمضان کریم',
    desc: 'رمضان 2027 (۱۴۴۸ھ) ۸ فروری 2027 سے شروع ہونے کا امکان ہے۔ رمضان تک باقی دن، سحری اور افطار کے اوقات، اور مفت گریٹنگ کارڈ — بغیر اکاؤنٹ، آپ کے فون پر۔',
    h1: 'رمضان ۱۴۴۸ تک کتنے دن باقی ہیں؟',
    lead: 'یہ صفحہ آپ کے فون پر چلتا ہے، کوئی اکاؤنٹ یا رجسٹریشن نہیں، اور آپ کا کوئی ڈیٹا کہیں نہیں جاتا۔',
    days: 'دن باقی',
    hijriUnknown: 'ہجری تاریخ اعلان کے بعد',
    servicesTitle: 'خدمات',
    services: [
      ['گریٹنگ کارڈ', 'اپنے نام یا گھر والوں کے نام کے ساتھ اسٹوری کارڈ بنائیں اور ڈاؤن لوڈ کریں۔', '../card/'],
      ['ویڈیو میکر', 'رمضان کی مبارکباد کی ویڈیو بنائیں، صفحے کے ایک چھوٹے نشان کے ساتھ۔', '../#tool'],
      ['اذکار', 'صبح و شام کے اذکار، مستند کتاب سے۔', '../adhkar/'],
      ['امساکیہ', 'مصر کے ۲۷ صوبوں کے لیے سحری اور افطار کا پورا مہینہ۔', './imsakiyya/'],
      ['ویب سائٹ میں لگائیں', 'ایک سطر میں اپنی سائٹ پر یہ کاؤنٹ ڈاؤن لگائیں۔', './embed/']
    ],
    sources: 'ماخذ: دار الافتاء المصریہ اور الازہر الشریف۔',
    rights: 'جملہ حقوق محفوظ ہیں',
    brand: 'رمضان کریم',
    imsak: {
      title: 'رمضان ۱۴۴۸ کا امساکیہ — مصر کے صوبے | رمضان کریم',
      desc: 'مصر کے ۲۷ صوبوں کے لیے رمضان ۱۴۴۸ کے سحری اور افطار کے اوقات، مصری مساحت کے محکمے کے طریقے پر۔',
      h1: 'رمضان ۱۴۴۸ کا امساکیہ',
      lead: 'ہر صوبے کے لیے پورے تیس دن کے اوقات: سحری (فجر سے ۲۰ منٹ پہلے) اور افطار (مغرب)۔',
      note: 'اوقات مصری مساحت کے محکمے کے طریقے پر شمار کیے گئے ہیں، اور جدول عربی ہندسوں میں ہے۔',
      grid: 'اپنا صوبہ منتخب کریں',
      cal: 'کیلنڈر فائل (‎.ics) کسی بھی کیلنڈر ایپ میں کام کرتی ہے اور فون بند ہونے پر بھی یاد دہانی دیتی ہے۔',
      calLink: 'کیلنڈر فائل ڈاؤن لوڈ کریں'
    },
    embed: {
      title: 'اپنی سائٹ پر رمضان کاؤنٹ ڈاؤن لگائیں | رمضان کریم',
      desc: 'ایک سطر HTML آپ کی سائٹ پر رمضان ۱۴۴۸ کا کاؤنٹ ڈاؤن لگا دیتی ہے۔ خود بخود اپ ڈیٹ ہوتا ہے اور زائرین سے کوئی ڈیٹا نہیں لیتا۔',
      h1: 'اپنی سائٹ پر کاؤنٹ ڈاؤن لگائیں',
      lead: 'ایک سطر لگائیں، اور رمضان ۱۴۴۸ کا کاؤنٹ ڈاؤن اسی سبز اور سنہری رنگ میں آپ کی سائٹ پر نظر آئے گا۔',
      preview: 'یہ ایسا دکھے گا',
      code: 'کوڈ',
      steps: ['سطر کاپی کریں اور اپنے صفحے میں وہاں رکھیں جہاں کاؤنٹ ڈاؤن چاہیے۔', 'اونچائی ۳۳۰ پکسل اور چوڑائی ۱۰۰٪ رکھیں۔', 'کاؤنٹ ڈاؤن پر ہمارے صفحے کا لنک ہوتا ہے، اسے نہ ہٹائیں۔'],
      copy: 'کاپی کریں', copied: 'کاپی ہو گیا'
    }
  },
  id: {
    dir: 'ltr', name: 'Bahasa Indonesia', htmlLang: 'id', digits: 'latin',
    months: ['', 'Muharam', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'],
    hijriSuffix: ' H', kicker: 'Menuju Ramadan 1448', calendarCta: 'Jadwal Ramadan di kalender Anda',
    social: ['Halaman Facebook', 'Grup Facebook', 'Komunitas WhatsApp', 'Saluran Telegram', 'TikTok', 'Ikuti kami', 'YouTube', 'Instagram'],
    blog: 'Blog',
    qrTitle: 'Pindai kode', qrSub: 'Buka Ramadan Kareem di ponsel Anda',
    title: 'Awal Ramadan 2027 tanggal berapa? Hitung mundur dan imsakiyah',
    desc: 'Ramadan 2027 (1448 H) diperkirakan mulai 8 Februari 2027. Sisa hari menuju Ramadan, jadwal imsak dan iftar, dan kartu ucapan gratis — tanpa akun, di ponsel Anda.',
    h1: 'Berapa hari lagi menuju Ramadan 1448?',
    lead: 'Halaman ini berjalan di ponsel Anda, tanpa akun dan tanpa mengirim data ke mana pun.',
    days: 'hari lagi',
    hijriUnknown: 'Tanggal Hijriah setelah pengumuman',
    servicesTitle: 'Layanan',
    services: [
      ['Kartu ucapan', 'Buat kartu ukuran story dengan nama Anda atau nama keluarga, lalu unduh.', '../card/'],
      ['Pembuat video', 'Buat video ucapan Ramadan, dengan tanda kecil dari halaman.', '../#tool'],
      ['Dzikir', 'Dzikir pagi dan petang dari kitab yang sahih.', '../adhkar/'],
      ['Imsakiyah', 'Imsak dan iftar sebulan penuh untuk 27 provinsi di Mesir.', './imsakiyya/'],
      ['Sematkan di situs', 'Pasang hitung mundur ini di situs Anda dengan satu baris kode.', './embed/']
    ],
    sources: 'Sumber: Dar al-Ifta Mesir dan Al-Azhar.',
    prayerTitle: 'Jadwal salat hari ini di Kairo',
    prayerNames: ['Subuh', 'Syuruq', 'Zuhur', 'Asar', 'Magrib', 'Isya'],
    prayerNote: 'Waktu dihitung dengan metode Otoritas Survei Mesir untuk Kairo. Untuk provinsi Anda, pilih dari halaman imsakiyah.',
    prayerWhere: 'Kairo, Mesir',
    aboutTitle: 'Tentang Ramadan Kareem',
    about: [
      'Ramadan Kareem adalah proyek Mesir yang gratis dan tidak mengambil akun: hitung mundur Ramadan 1448, jadwal salat harian, imsakiyah tiga puluh hari untuk 27 provinsi, kartu ucapan, pembuat video ucapan, dan zikir pagi serta petang.',
      'Semua perhitungan berjalan di ponsel Anda. Tidak ada pendaftaran, tidak ada data pribadi yang dikirim ke server, dan tidak ada iklan. Tanggal Ramadan bersifat perkiraan sampai Dar al-Ifta Mesir mengumumkan hasil rukyat, dan halaman ini menyebut sumbernya dengan jelas.'
    ],
    faqTitle: 'Pertanyaan yang sering diajukan',
    faq: [
      ['Kapan Ramadan 2027 dimulai?', 'Diperkirakan 8 Februari 2027, yang bertepatan dengan 1 Ramadan 1448 H. Tanggal pastinya bergantung pada pengumuman resmi Dar al-Ifta Mesir setelah rukyat hilal.'],
      ['Berapa hari lagi menuju Ramadan?', 'Angka di bagian atas halaman ini berkurang satu hari setiap magrib waktu Kairo, karena awal hari Hijriah dimulai saat matahari terbenam.'],
      ['Apakah jadwal imsak dan iftar tersedia untuk provinsi saya?', 'Ya. Halaman imsakiyah memuat 27 provinsi di Mesir, masing-masing dengan tabel tiga puluh hari untuk imsak, fajar, dan magrib.'],
      ['Apakah saya perlu membuat akun?', 'Tidak. Tidak ada akun, tidak ada surel, dan tidak ada data yang dikirim. Semua yang Anda lihat dihitung di perangkat Anda.'],
      ['Apakah tanggal Hijriah di sini resmi?', 'Tidak. Tanggal Hijriah di halaman ini adalah perkiraan perhitungan, dan yang resmi adalah pengumuman Dar al-Ifta Mesir.'],
      ['Bisakah saya menyematkan hitung mundur di situs saya?', 'Bisa, dengan satu baris HTML di halaman sematkan. Hitung mundur itu memperbarui dirinya sendiri dan tidak mengambil data pengunjung.']
    ],
    rights: 'Hak cipta dilindungi',
    brand: 'Ramadan Kareem',
    imsak: {
      title: 'Imsakiyah Ramadan 1448 — provinsi di Mesir | Ramadan Kareem',
      desc: 'Jadwal imsak dan iftar Ramadan 1448 untuk 27 provinsi di Mesir, dengan metode Otoritas Survei Mesir.',
      h1: 'Imsakiyah Ramadan 1448',
      lead: 'Jadwal tiga puluh hari untuk setiap provinsi: imsak (dua puluh menit sebelum fajar) dan iftar (maghrib).',
      note: 'Waktu dihitung dengan metode Otoritas Survei Mesir; tabelnya dalam angka Arab.',
      grid: 'Pilih provinsi Anda',
      cal: 'Berkas kalender (.ics) bekerja di aplikasi kalender apa pun dan tetap mengingatkan saat ponsel terkunci.',
      calLink: 'Unduh berkas kalender'
    },
    embed: {
      title: 'Sematkan hitung mundur Ramadan di situs Anda | Ramadan Kareem',
      desc: 'Satu baris HTML memasang hitung mundur Ramadan 1448 di situs Anda. Memperbarui sendiri dan tidak mengambil data pengunjung.',
      h1: 'Sematkan hitung mundur di situs Anda',
      lead: 'Satu baris, dan hitung mundur Ramadan 1448 tampil di situs Anda dengan warna hijau dan emas yang sama.',
      preview: 'Tampilannya',
      code: 'Kode',
      steps: ['Salin baris ini dan letakkan di tempat hitung mundur seharusnya.', 'Biarkan tinggi 330 piksel dan lebar 100%.', 'Hitung mundur ini menautkan ke situs kami, jangan hapus tautannya.'],
      copy: 'Salin', copied: 'Tersalin'
    }
  },
  tr: {
    dir: 'ltr', name: 'Türkçe', htmlLang: 'tr', digits: 'latin',
    months: ['', 'Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'],
    hijriSuffix: ' H', kicker: 'Ramazan 1448’e kalan', calendarCta: 'Ramazan vakitleri takviminizde',
    social: ['Facebook sayfası', 'Facebook grubu', 'WhatsApp topluluğu', 'Telegram kanalı', 'TikTok', 'Bizi takip edin', 'YouTube', 'Instagram'],
    blog: 'Blog',
    qrTitle: 'Kodu okutun', qrSub: 'Ramadan Kareem’i telefonunuzda açın',
    title: 'Ramazan 2027 ne zaman başlıyor? Geri sayım ve imsakiye',
    desc: 'Ramazan 2027 (1448) 8 Şubat 2027’de başlıyor. Ramazan’a kalan gün sayısı, imsak ve iftar vakitleri, ücretsiz tebrik kartı — hesapsız, telefonunuzda.',
    h1: 'Ramazan 1448’e kaç gün kaldı?',
    lead: 'Bu sayfa telefonunuzda çalışır; hesap yok, kayıt yok ve hiçbir veriniz bir yere gönderilmez.',
    days: 'gün kaldı',
    hijriUnknown: 'Hicri tarih duyurudan sonra',
    servicesTitle: 'Hizmetler',
    services: [
      ['Tebrik kartı', 'Kendi adınız veya ailenizin adlarıyla hikâye boyutunda kart hazırlayın ve indirin.', '../card/'],
      ['Video aracı', 'Filigransız Ramazan tebrik videosu hazırlayın.', '../#tool'],
      ['Zikirler', 'Sabah ve akşam zikirleri, güvenilir kaynaktan.', '../adhkar/'],
      ['İmsakiye', 'Mısır’daki 27 il için tam ay imsak ve iftar vakitleri.', './imsakiyya/'],
      ['Sitenize ekleyin', 'Bu geri sayımı tek satırla sitenize koyun.', './embed/']
    ],
    sources: 'Kaynak: Mısır Darü’l-İftası ve Ezher.',
    rights: 'Tüm hakları saklıdır',
    brand: 'Ramadan Kareem',
    imsak: {
      title: 'Ramazan 1448 imsakiyesi — Mısır illeri | Ramadan Kareem',
      desc: 'Mısır’daki 27 il için Ramazan 1448 imsak ve iftar vakitleri, Mısır Ölçüm Kurumu yöntemiyle.',
      h1: 'Ramazan 1448 imsakiyesi',
      lead: 'Her il için otuz günlük vakitler: imsak (fecirden yirmi dakika önce) ve iftar (akşam).',
      note: 'Vakitler Mısır Ölçüm Kurumu yöntemiyle hesaplanır; tablo Arap rakamlarıyladır.',
      grid: 'İlinizi seçin',
      cal: 'Takvim dosyası (.ics) her takvim uygulamasında çalışır ve telefon kilitliyken de hatırlatır.',
      calLink: 'Takvim dosyasını indir'
    },
    embed: {
      title: 'Ramazan geri sayımını sitenize ekleyin | Ramadan Kareem',
      desc: 'Tek satır HTML, Ramazan 1448 geri sayımını sitenize koyar. Kendini günceller ve ziyaretçilerden veri almaz.',
      h1: 'Geri sayımı sitenize ekleyin',
      lead: 'Tek satır, ve Ramazan 1448 geri sayımı aynı yeşil ve altın rengiyle sitenizde görünür.',
      preview: 'Görünümü',
      code: 'Kod',
      steps: ['Satırı kopyalayın ve geri sayımın görünmesini istediğiniz yere koyun.', 'Yüksekliği 330 piksel, genişliği %100 bırakın.', 'Geri sayım sitemize bağlantı verir; bağlantıyı kaldırmayın.'],
      copy: 'Kopyala', copied: 'Kopyalandı'
    }
  },
  fr: {
    dir: 'ltr', name: 'Français', htmlLang: 'fr', digits: 'latin',
    months: ['', 'Mouharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Joumada al-Oula', 'Joumada al-Akhira', 'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-Qida', 'Dhou al-Hijja'],
    hijriSuffix: ' H', kicker: 'Avant le Ramadan 1448', calendarCta: 'Les horaires dans votre calendrier',
    social: ['Page Facebook', 'Groupe Facebook', 'Communauté WhatsApp', 'Chaîne Telegram', 'TikTok', 'Suivez-nous', 'YouTube', 'Instagram'],
    blog: 'Blog',
    qrTitle: 'Scannez le code', qrSub: 'Ouvrez Ramadan Kareem sur votre téléphone',
    title: 'Dates du ramadan 2027 : début, fin et compte à rebours',
    desc: 'Le ramadan 2027 (1448 H) est prévu le 8 février 2027. Jours restants, horaires d’imsak et d’iftar, et carte de vœux gratuite — sans compte, sur votre téléphone.',
    h1: 'Combien de jours reste-t-il avant le Ramadan 1448 ?',
    lead: 'Cette page fonctionne sur votre téléphone, sans compte et sans envoyer vos données où que ce soit.',
    days: 'jours restants',
    hijriUnknown: 'Date hégirienne après l’annonce',
    servicesTitle: 'Services',
    services: [
      ['Carte de vœux', 'Créez une carte au format story avec votre nom ou ceux de votre famille, puis téléchargez-la.', '../card/'],
      ['Créateur de vidéo', 'Créez une vidéo de vœux de Ramadan, avec une petite marque de la page.', '../#tool'],
      ['Adhkar', 'Les invocations du matin et du soir, d’un recueil sûr.', '../adhkar/'],
      ['Imsakiyya', 'Imsak et iftar pour tout le mois, dans les 27 gouvernorats d’Égypte.', './imsakiyya/'],
      ['Intégrer à votre site', 'Placez ce compte à rebours sur votre site en une ligne.', './embed/']
    ],
    sources: 'Source : Dar al-Ifta d’Égypte et Al-Azhar.',
    rights: 'Tous droits réservés',
    brand: 'Ramadan Kareem',
    imsak: {
      title: 'Imsakiyya du Ramadan 1448 — gouvernorats d’Égypte | Ramadan Kareem',
      desc: 'Horaires d’imsak et d’iftar du Ramadan 1448 dans les 27 gouvernorats d’Égypte, selon la méthode de l’Autorité égyptienne de topographie.',
      h1: 'Imsakiyya du Ramadan 1448',
      lead: 'Trente jours d’horaires pour chaque gouvernorat : imsak (vingt minutes avant l’aube) et iftar (maghreb).',
      note: 'Les horaires sont calculés selon la méthode de l’Autorité égyptienne de topographie ; le tableau est en chiffres arabes.',
      grid: 'Choisissez votre gouvernorat',
      cal: 'Le fichier calendrier (.ics) fonctionne dans n’importe quelle application et rappelle les horaires même téléphone verrouillé.',
      calLink: 'Télécharger le fichier calendrier'
    },
    embed: {
      title: 'Intégrez le compte à rebours du Ramadan à votre site | Ramadan Kareem',
      desc: 'Une ligne de HTML place le compte à rebours du Ramadan 1448 sur votre site. Il se met à jour seul et ne collecte rien.',
      h1: 'Intégrez le compte à rebours à votre site',
      lead: 'Une ligne, et le compte à rebours du Ramadan 1448 apparaît sur votre site, dans le même vert et or.',
      preview: 'Aperçu',
      code: 'Le code',
      steps: ['Copiez cette ligne et placez-la là où le compte à rebours doit apparaître.', 'Gardez une hauteur de 330 px et une largeur de 100 %.', 'Le compte à rebours renvoie vers notre site ; ne retirez pas ce lien.'],
      copy: 'Copier', copied: 'Copié'
    }
  }
};

/* ---------- القوالب ---------- */
const CSS = (L, home) => `${home && L.prayerTitle ? `.pt{list-style:none;margin:12px 0 0;padding:0;border:1px solid var(--line);border-radius:16px;overflow:hidden}
.pt li{display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--line)}
.pt li:last-child{border-bottom:0}
.pt b{color:var(--gold-soft);font-variant-numeric:tabular-nums}
h3{margin:18px 0 4px;font-size:17px}
` : ''}:root{--gold:#e4c783;--gold-soft:#f5deb0;--cream:#fff9e9;--night:#071b17;--line:rgba(228,199,131,.30)}
*{box-sizing:border-box}
html{background:var(--night);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;padding:22px 16px 44px;color:var(--cream);font-family:'Tajawal',Tahoma,system-ui,sans-serif;
background:radial-gradient(ellipse at 50% 4%,rgba(32,81,62,.34),transparent 38rem),linear-gradient(160deg,#081b17 0%,#0a211b 58%,#071814 100%)}
main{max-width:860px;margin:0 auto}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:22px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--gold-soft)}
.brand img{width:auto;height:46px;max-height:46px;border-radius:0}
.brand b{font-size:16px}
.lang-switch{position:relative;display:inline-flex}
.lang-switch .globe{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;margin-inline-end:6px}
.lang-menu{position:absolute;top:calc(100% + 6px);inset-inline-end:0;z-index:90;display:flex;flex-direction:column;min-width:160px;padding:6px;border:1px solid rgba(228,199,131,.45);border-radius:14px;background:#0a241f;box-shadow:0 16px 36px rgba(0,0,0,.6)}
.lang-menu[hidden]{display:none}
.lang-menu a{padding:9px 12px;border-radius:9px;color:#e9dfc2;font-size:14px;text-decoration:none;text-align:start}
.lang-menu a:hover,.lang-menu a:focus-visible{background:rgba(228,199,131,.14);outline:none}
.lang-menu a[aria-current]{color:#f5deb0;font-weight:800;background:rgba(228,199,131,.1)}
.langs{display:flex;gap:6px;flex-wrap:wrap}
.langs a{padding:5px 10px;border:1px solid rgba(228,199,131,.32);border-radius:999px;color:#e8d9b2;font-size:12px;text-decoration:none}
.langs a[aria-current]{background:rgba(228,199,131,.16);border-color:rgba(228,199,131,.7);color:#f5deb0}
h1{margin:8px 0 10px;font-family:'Amiri',serif;font-size:30px;line-height:1.4;color:var(--gold-soft);text-align:center}
.lead{margin:0 auto 18px;max-width:38rem;text-align:center;color:#c3d2c7;font-size:15px;line-height:1.9}
.count{margin:0 auto 20px;max-width:460px;padding:18px;border:1px solid var(--line);border-radius:20px;text-align:center;
background:linear-gradient(180deg,rgba(228,199,131,.07),rgba(228,199,131,.015))}
.count .num{display:flex;align-items:baseline;justify-content:center;gap:8px}
.count b{font-family:'Amiri',serif;font-size:62px;color:var(--gold);font-weight:700}
.count span{font-size:16px;font-weight:700;color:var(--gold-soft)}
.count .hijri{margin:4px 0 0;font-size:13.5px;color:#b9cbc0}
h2{font-size:18px;color:var(--gold-soft);margin:26px 0 10px;text-align:center}
.grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.card{display:block;padding:14px 16px;border:1px solid rgba(228,199,131,.30);border-radius:14px;text-decoration:none;
background:rgba(228,199,131,.05)}
.card:hover,.card:focus-visible{background:rgba(228,199,131,.12);border-color:rgba(228,199,131,.6)}
.card strong{display:block;color:#f5deb0;font-size:15px;margin-bottom:4px}
.card span{color:#b9cbc0;font-size:13px;line-height:1.7}
.govgrid{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.govgrid a{display:block;padding:10px 12px;border:1px solid rgba(228,199,131,.28);border-radius:12px;text-decoration:none;color:#e8d9b2;font-size:13.5px;background:rgba(228,199,131,.04)}
.govgrid a:hover,.govgrid a:focus-visible{background:rgba(228,199,131,.12)}
.govgrid a span{display:block;color:#9fb3a7;font-size:12px;margin-top:2px}
.note{color:#b9cbc0;font-size:13.5px;line-height:1.9;text-align:center;max-width:38rem;margin:10px auto}
.cta{display:inline-flex;align-items:center;justify-content:center;margin:8px auto 0;padding:10px 18px;border:1px solid rgba(228,199,131,.5);
border-radius:999px;color:#f0d796;text-decoration:none;font-weight:700;font-size:14px;background:rgba(228,199,131,.09)}
.preview{border:1px solid var(--line);border-radius:18px;padding:10px;background:rgba(255,255,255,.02);max-width:520px;margin:0 auto}
.preview iframe{display:block;width:100%;height:330px;border:0;border-radius:12px}
.code{position:relative;margin:0 auto;max-width:720px;border:1px solid var(--line);border-radius:14px;background:#061713;overflow:auto}
.code pre{margin:0;padding:16px;direction:ltr;text-align:left;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.7;color:#dfe9df;white-space:pre-wrap;word-break:break-word}
.codebar{display:flex;justify-content:flex-end;padding:8px 8px 0}
.copy{padding:6px 12px;border:1px solid rgba(228,199,131,.45);border-radius:999px;background:rgba(7,27,23,.9);color:#f0d796;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit}
ol.steps{margin:10px auto 0;max-width:720px;color:#d7e3d9;font-size:14px;line-height:1.95;padding-inline-start:22px}
footer{margin-top:34px;padding-top:16px;border-top:1px solid rgba(228,199,131,.16);color:#9fb3a7;font-size:13px;text-align:center;line-height:1.9}
footer a{color:#f0d796;text-decoration:none}
.follow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:26px 0 0}
.follow-label{grid-column:1/-1;text-align:center;color:#a9bdb0;font-size:13px;margin-bottom:2px}
.follow{align-items:stretch}
.follow a{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:42px;height:100%;padding:8px 10px;border:1px solid rgba(228,199,131,.45);border-radius:999px;background:rgba(228,199,131,.07);color:#e4c783;font-size:13.5px;font-weight:700;text-decoration:none;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
.follow a:hover,.follow a:focus-visible{background:rgba(228,199,131,.15);border-color:rgba(228,199,131,.8)}
.follow a:focus-visible{outline:2px solid #f5deb0;outline-offset:3px}
@media (min-width:761px){.follow{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;max-width:860px;margin-inline:auto}}
.qr-scan{display:flex;flex-direction:column;align-items:center;gap:10px;margin:24px 0 0;text-align:center}
.qr-scan img{width:112px;height:112px;border-radius:12px;display:block}
.qr-scan p{margin:0;line-height:1.9;text-align:center}
.qr-scan strong{display:block;color:#f5deb0;font-size:14.5px;font-weight:800;line-height:1.9}
.qr-scan span{display:block;color:#a9bdb0;font-size:12.5px;line-height:1.9}
@media(max-width:420px){.qr-scan img{width:96px;height:96px}}
${L.htmlLang === 'ur' ? "body{font-family:'Amiri','Noto Naskh Arabic',Tahoma,sans-serif;font-size:16px;line-height:2}" : ''}`;

const GLOBE = '<svg class="globe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.7 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.7-3.6-9S9.6 5.6 12 3z"/></svg>';
const LANGSWITCH = (cur) => {
  // اللغات الإضافية مقفولة دلوقتي (noindex,nofollow) لحد ما الدومين يتشترى، فالاختيار عربي/إنجليزي بس.
  const items = [['ar', 'العربية', '/'], ['en', 'English', '/en/']];
  const label = (items.find(i => i[0] === cur) || items[0])[1];
  const links = items.map(([code, name, href]) =>
    '<a role="menuitem" href="' + href + '" hreflang="' + code + '" lang="' + code + '"' + (code === cur ? ' aria-current="page"' : '') + '>' + name + '</a>').join('');
  return '<span class="lang-switch"><button class="creator-link lang-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Language">'
    + GLOBE + '<span>' + label + '</span></button><span class="lang-menu" role="menu" hidden>' + links + '</span></span>';
};

const GTAG = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-QSDY2V3R1E"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-QSDY2V3R1E');
</script>
`;
/* قاعدة حمادة: اللوجو بلا قص دايرة — المدفع والعجل برّه الحلقة، فأي border-radius بيقصّهم.
   و width:auto + max-height عشان اللوجو ما يتسحقش في الهيدر. */
const head = (L, code, canon, title, desc, up, home, withGtag) => `<!doctype html>
<html lang="${L.htmlLang}" dir="${L.dir}">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
${withGtag ? GTAG : ''}<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071b17">
<title>${title}</title>
<meta name="description" content="${desc}">
${code === 'ar' || code === 'en' ? '' : '<meta name="robots" content="noindex,nofollow">'}
<link rel="canonical" href="${canon}">
<link rel="alternate" hreflang="ar" href="${canon.replace('https://ramadankarym.github.io/' + code + '/', 'https://ramadankarym.github.io/')}">
<link rel="alternate" hreflang="en" href="${canon.replace('https://ramadankarym.github.io/' + code + '/', 'https://ramadankarym.github.io/en/')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${L.brand}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="https://ramadankarym.github.io/social-card-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="${up}icon-logo-32.png">
<link rel="stylesheet" href="${up}fonts.css?v=2">
<style>${CSS(L, home)}</style>
</head>
<body>
<main>
<div class="top">
  <a class="brand" href="./"><img src="${up}2-logo-full-320.webp" width="46" height="46" alt="${L.brand}"><b class="rk-wordmark">${L.brand}</b></a>
  ${LANGSWITCH(code)}
</div>`;

const WA = 'https://chat.whatsapp.com/BnFgo6SITL71IDhUFScol3';
const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="16" height="16" style="vertical-align:-3px;margin-inline-end:6px;fill:currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';
const TG = 'https://t.me/ramadankarym_eg';
const followRow = (L) => `<nav class="follow" aria-label="${L.social[5]}">
  <span class="follow-label">${L.social[5]}</span>
  <a href="https://www.facebook.com/RamadanKarym1448" target="_blank" rel="noopener">${L.social[0]}</a>
  <a href="https://www.facebook.com/groups/ramadankarem1" target="_blank" rel="noopener">${L.social[1]}</a>
  <a href="${WA}" target="_blank" rel="noopener">${L.social[2]}</a>
  <a href="${TG}" target="_blank" rel="noopener">${L.social[3]}</a>
  <a href="https://ramadankareem2027.blogspot.com/" target="_blank" rel="noopener">${L.blog}</a>
  <a href="https://www.tiktok.com/@ramadankarym" target="_blank" rel="noopener">${L.social[4]}</a>
  <a href="https://www.youtube.com/@ramadankareem_eg" target="_blank" rel="noopener">${L.social[6]}</a>
  <a class="follow-instagram" href="https://www.instagram.com/ramadankarym2027/" target="_blank" rel="noopener">${L.social[7]}</a>
</nav>
`;
const qrRow = (L, up) => `<div class="qr-scan">
  <img src="${up}brand/qr-site-320.png" width="112" height="112" alt="${L.qrTitle} — ${L.qrSub}" loading="lazy" decoding="async">
  <p><strong>${L.qrTitle}</strong><span>${L.qrSub}</span></p>
</div>
`;
const foot = (L, up) => `${followRow(L)}${qrRow(L, up)}<footer>
  <p>${L.rights} <a href="${up}"><span class="rk-wordmark">${L.brand}</span></a></p>
  <p><a href="${up}terms/">Terms</a> · <a href="${up}privacy/">Privacy</a> &middot; <a href="https://ramadankareem2027.blogspot.com/" target="_blank" rel="noopener">Blog</a></p>
</footer>
</main>
<script src="${up}lang-switch.js?v=1" defer></script>
<script src="https://ramadankarym.github.io/share-wa.js?v=2" defer></script>
  <script src="/gc.js?v=1" defer></script>
<script src="${up}cannon-fx.js" defer></script>
</body>
</html>`;

/* ---------- بناء الصفحات ---------- */
const AR_D = { ur: '۰۱۲۳۴۵۶۷۸۹', latin: null };
const base = 'https://ramadankarym.github.io/';
const written = [];

function write(rel, html) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
  written.push(rel);
}

/* 'id' مش هنا: النسخة الإندونيسية بقت صفحة حقيقية بأوقات إندونيسيا (tools/id/build.mjs)،
   والصفحات المترجمة القديمة بتاعتها اتشالت. */
for (const [code, L] of Object.entries(LANGS)) {
  if (code === 'id') continue;
  const upHome = '../';
  const up = '../../';

  /* الصفحة الرئيسية */
  const homeCanon = base + code + '/';
  const cards = L.services.map(([t, d, href]) =>
    '<a class="card" href="' + href + '"><strong>' + t + '</strong><span>' + d + '</span></a>').join('\n    ');
  const ptRow = (i) => '<li><span>' + L.prayerNames[i] + '</span><b>—</b></li>';
  const extraSections = [
    L.prayerTitle
      ? '<h2>' + L.prayerTitle + '</h2>\n<p class="note">' + L.prayerWhere + '</p>\n<ul class="pt" id="rk-pt">'
        + [0, 1, 2, 3, 4, 5].map(ptRow).join('') + '</ul>\n<p class="note">' + L.prayerNote + '</p>\n'
      : '',
    L.aboutTitle
      ? '<h2>' + L.aboutTitle + '</h2>\n' + L.about.map((t) => '<p>' + t + '</p>').join('\n') + '\n'
      : '',
    L.faqTitle
      ? '<h2>' + L.faqTitle + '</h2>\n' + L.faq.map(([q, a]) => '<h3>' + q + '</h3>\n<p>' + a + '</p>').join('\n') + '\n'
      : ''
  ].join('');
  const home = head(L, code, homeCanon, L.title, L.desc, upHome, true, true) + `
<h1>${L.h1}</h1>
<p class="lead">${L.lead}</p>
<div class="count">
  <div class="num"><b id="rk-days">—</b><span>${L.days}</span></div>
  <p class="hijri" id="rk-hijri"></p>
  <a class="cta" id="calendar-cta" href="./imsakiyya/">${L.calendarCta}</a>
</div>
<h2>${L.servicesTitle}</h2>
<div class="grid">
    ${cards}
</div>
${extraSections}<p class="note">${L.sources}</p>
${foot(L, upHome)}
<script src="${upHome}countdown-core.js?v=25"></script>
<script src="${upHome}hijri.js?v=1"></script>${L.prayerTitle ? `<script src="${upHome}prayer-times.js?v=5"></script>\n<script>\n(function () {\n  var P = window.PrayerTimes;\n  if (!P) return;\n  var eg = P.COUNTRIES.find(function (c) { return c.c === 'EG'; });\n  var city = eg.cities[0];\n  var t = P.times(new Date(), city[3], city[1], city[2], 'egypt', false);\n  var fmt = new Intl.DateTimeFormat('id-ID', { timeZone: city[3], hour: 'numeric', minute: '2-digit', hour12: false });\n  var keys = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];\n  var items = document.querySelectorAll('#rk-pt li b');\n  keys.forEach(function (k, i) { if (t[k] && items[i]) items[i].textContent = fmt.format(t[k]); });\n})();\n</script>\n` : ''}
<script>
(function () {
  var DIG = ${L.digits === 'ur' ? "'۰۱۲۳۴۵۶۷۸۹'" : 'null'};
  var HJM = ${JSON.stringify(L.months)};
  var HJS = ${JSON.stringify(L.hijriSuffix)};
  function num(n) { return DIG ? String(n).replace(/\\d/g, function (d) { return DIG[+d]; }) : String(n); }
  var days = document.getElementById('rk-days');
  var hijri = document.getElementById('rk-hijri');
  function paint() {
    if (window.RK) days.textContent = num(RK.daysLeft(Date.now()));
    if (window.RKHijri && RK.cairoToday) {
      var c = RK.cairoToday(Date.now());
      var h = RKHijri.fromMs(Date.UTC(c.year, c.month, c.day, 12));
      if (h) hijri.textContent = num(h.d) + ' ' + (HJM[h.m] || h.en) + ' ' + num(h.y) + HJS;
    }
  }
  paint();
  setInterval(paint, 30000);
})();
</script>`;
  write(code + '/index.html', home.replace(/\n{3,}/g, '\n\n'));

  /* الإمساكية */
  const imsCanon = base + code + '/imsakiyya/';
  const govCards = govs.map(g => {
    const govName = code === 'ur' ? g.gov : (EN[g.slug] || g.gov);
    const cityName = code === 'ur' ? g.city : (CITY[g.slug] || g.city);
    return '<a href="../../imsakiyya/' + g.slug + '/">' + govName + '<span>' + cityName + '</span></a>';
  }).join('\n    ');
  const ims = head(L, code, imsCanon, L.imsak.title, L.imsak.desc, up, false, true) + `
<h1>${L.imsak.h1}</h1>
<p class="lead">${L.imsak.lead}</p>
<p class="note">${L.imsak.note}</p>
<h2>${L.imsak.grid}</h2>
<div class="govgrid">
    ${govCards}
</div>
${foot(L, up)}`;
  write(code + '/imsakiyya/index.html', ims);

  /* التضمين */
  const embCanon = base + code + '/embed/';
  const widgetSrc = 'https://ramadankarym.github.io/' + code + '/embed/counter/';
  const snippet = '<iframe src="' + widgetSrc + '" width="100%" height="330" style="border:0;border-radius:16px;max-width:460px" title="Ramadan 1448" loading="lazy"></iframe>';
  const emb = head(L, code, embCanon, L.embed.title, L.embed.desc, up, false, false) + `
<h1>${L.embed.h1}</h1>
<p class="lead">${L.embed.lead}</p>
<h2>${L.embed.preview}</h2>
<div class="preview"><iframe src="./counter/" title="Ramadan 1448" loading="lazy"></iframe></div>
<h2>${L.embed.code}</h2>
<div class="code"><div class="codebar"><button class="copy" id="copy" type="button">${L.embed.copy}</button></div><pre id="snippet">${snippet.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></div>
<ol class="steps">${L.embed.steps.map(s => '<li>' + s + '</li>').join('')}</ol>
${foot(L, up)}
<script>
(function () {
  var b = document.getElementById('copy'), pre = document.getElementById('snippet');
  if (!b || !pre) return;
  b.addEventListener('click', function () {
    var t = pre.textContent;
    function done() { b.textContent = ${JSON.stringify(L.embed.copied)}; setTimeout(function () { b.textContent = ${JSON.stringify(L.embed.copy)}; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () {});
    else {
      var r = document.createRange(); r.selectNodeContents(pre);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      try { document.execCommand('copy'); done(); } catch (e) {}
    }
  });
})();
</script>`;
  write(code + '/embed/index.html', emb);

  /* عداد التضمين بلغة الصفحة */
  const widget = `<!doctype html>
<html lang="${L.htmlLang}" dir="${L.dir}">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark"><style>html{background:#071b17;color-scheme:dark}body{background:#071b17}</style>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ramadan 1448 — ${L.brand}</title>
<meta name="robots" content="noindex,nofollow">
<link rel="icon" type="image/png" sizes="32x32" href="../../../icon-logo-32.png">
<link rel="stylesheet" href="../../../fonts.css?v=2">
<style>
:root{--gold:#e4c783;--gold-soft:#f5deb0;--cream:#fff9e9;--line:rgba(228,199,131,.30)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:14px;color:var(--cream);
font-family:${L.htmlLang === 'ur' ? "'Amiri',Tahoma,sans-serif" : "'Tajawal',Tahoma,system-ui,sans-serif"};background:radial-gradient(ellipse at 50% 0%,rgba(32,81,62,.55),transparent 70%),linear-gradient(160deg,#081b17 0%,#0a211b 60%,#071814 100%)}
.card{width:100%;max-width:460px;padding:20px 22px 18px;border:1px solid var(--line);border-radius:20px;text-align:center;
background:linear-gradient(180deg,rgba(228,199,131,.07),rgba(228,199,131,.015));box-shadow:0 10px 30px rgba(0,0,0,.35)}
.kicker{margin:0 0 6px;font-size:13px;font-weight:700;color:#cfe0d3}
.num{display:flex;align-items:baseline;justify-content:center;gap:8px;margin:2px 0 4px}
.num b{font-family:'Amiri',serif;font-size:64px;line-height:1.05;color:var(--gold)}
.num span{font-size:17px;font-weight:700;color:var(--gold-soft)}
.hijri{margin:2px 0 0;font-size:13.5px;color:#b9cbc0}
.brand{display:inline-flex;align-items:center;gap:7px;margin-top:12px;padding:7px 14px;border:1px solid rgba(228,199,131,.42);
border-radius:999px;color:#f0d796;font-size:12.5px;font-weight:700;text-decoration:none;background:rgba(228,199,131,.08)}
</style>
</head>
<body>
<main class="card">
  <p class="kicker">${L.kicker}</p>
  <p class="num"><b id="rk-days">—</b><span>${L.days}</span></p>
  <p class="hijri" id="rk-hijri"></p>
  <a class="brand" href="https://ramadankarym.github.io/${code}/" target="_blank" rel="noopener"><span class="rk-wordmark">${L.brand}</span></a>
</main>
<script src="../../../countdown-core.js?v=25"></script>
<script src="../../../hijri.js?v=1"></script>
<script>
(function () {
  var DIG = ${L.digits === 'ur' ? "'۰۱۲۳۴۵۶۷۸۹'" : 'null'};
  var HJM = ${JSON.stringify(L.months)};
  var HJS = ${JSON.stringify(L.hijriSuffix)};
  function num(n) { return DIG ? String(n).replace(/\\d/g, function (d) { return DIG[+d]; }) : String(n); }
  var d = document.getElementById('rk-days'), h = document.getElementById('rk-hijri');
  function paint() {
    if (window.RK) d.textContent = num(RK.daysLeft(Date.now()));
    if (window.RKHijri && RK.cairoToday) {
      var c = RK.cairoToday(Date.now());
      var x = RKHijri.fromMs(Date.UTC(c.year, c.month, c.day, 12));
      if (x) h.textContent = num(x.d) + ' ' + (HJM[x.m] || x.en) + ' ' + num(x.y) + HJS;
    }
  }
  paint(); setInterval(paint, 30000);
})();
</script>
</body>
</html>`;
  write(code + '/embed/counter/index.html', widget);
}

console.log('pages written:', written.length);
for (const w of written) console.log('  ', w);
