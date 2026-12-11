/* Prayer times, computed on the device. No network request, no location sent anywhere.
   Standard solar-position method (same formulas as the open PrayTimes algorithm).
   Location data: Open-Meteo geocoding (GeoNames), bundled statically; nothing is fetched. */
(function () {
  'use strict';
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var sin = function (d) { return Math.sin(d * D2R); }, cos = function (d) { return Math.cos(d * D2R); };
  var fix = function (a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  var METHODS = {
    egypt:  { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl:    { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    umm:    { name: 'أم القرى (مكة المكرمة)', fajr: 18.5, ishaMin: 90 },
    karachi:{ name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    isna:   { name: 'أمريكا الشمالية (ISNA)', fajr: 15, isha: 15 }
  };

  /* ---------- language ----------
     The Arabic page loads this file alone. The English page also loads prayer-times-en.js first,
     which carries the English country/city/method names and UI strings; nothing else differs. */
  var ENP = (typeof window !== 'undefined' && window.RK_PT_EN) || null;
  var LANG = (ENP && typeof document !== 'undefined' && /^en/i.test(document.documentElement.getAttribute('lang') || '')) ? 'en' : 'ar';
  var T = LANG === 'en' ? ENP.strings : {
    gps: 'حدّد موقعي',
    gpsBusy: 'جاري التحديد...',
    gpsNoSupport: 'المتصفح لا يدعم تحديد الموقع',
    gpsFail: 'تعذّر تحديد الموقع، اختر مدينتك',
    here: 'موقعك الحالي',
    nearest: 'موقع جهازك (الأقرب: {city})',
    howGps: 'حسب موقع جهازك',
    howTz: 'تقدير من منطقتك الزمنية، غيّرها لو مختلفة',
    howDefault: 'مدينة افتراضية، اختر مدينتك',
    howChosen: 'اختيارك',
    sep: '، ',
    nextPrefix: 'الصلاة القادمة: ',
    nextIn: ' بعد ',
    hourOne: ' ساعة و',
    hourMany: ' ساعة و',
    minOne: ' دقيقة',
    minMany: ' دقيقة',
    note: 'مواقيت تقريبية · طريقة الحساب: ',
    noteIsha: ' (العشاء بعد المغرب بـ ٩٠ دقيقة و١٢٠ في رمضان)',
    notePrivacy: '. الحساب يتم على جهازك ولا يُرسل موقعك لأي جهة.',
    names: { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' },
    imsak: 'الإمساك',
    iftarTag: ' (الإفطار)',
    notYet: 'يُعلن ليلة الرؤية'
  };
  function cname(co) { var e = ENP && ENP.countries[co.c]; return (LANG === 'en' && e) ? e.name : co.n; }
  function cityname(co, i) { var e = ENP && ENP.countries[co.c]; return (LANG === 'en' && e && e.cities[i]) ? e.cities[i] : co.cities[i][0]; }
  function mname(k) { return (LANG === 'en' && ENP && ENP.methods[k]) ? ENP.methods[k] : METHODS[k].name; }

  var COUNTRIES=[
  {c:"EG",n:"مصر",m:"egypt",cities:[["القاهرة", 30.0626, 31.2497, "Africa/Cairo"],["الإسكندرية", 31.2018, 29.9158, "Africa/Cairo"],["الجيزة", 30.0094, 31.2086, "Africa/Cairo"],["بورسعيد", 31.2653, 32.3019, "Africa/Cairo"],["السويس", 29.9737, 32.5263, "Africa/Cairo"],["المنصورة", 31.0364, 31.3807, "Africa/Cairo"],["طنطا", 30.7885, 31.0019, "Africa/Cairo"],["أسيوط", 27.181, 31.1837, "Africa/Cairo"],["الفيوم", 29.3099, 30.8418, "Africa/Cairo"],["الزقازيق", 30.5877, 31.502, "Africa/Cairo"],["الإسماعيلية", 30.6043, 32.2722, "Africa/Cairo"],["الأقصر", 25.6989, 32.6421, "Africa/Cairo"],["أسوان", 24.0908, 32.8994, "Africa/Cairo"],["6 أكتوبر", 29.8167, 31.05, "Africa/Cairo"],["دمنهور", 31.0341, 30.4682, "Africa/Cairo"],["دمياط", 31.4165, 31.8133, "Africa/Cairo"],["المنيا", 28.0919, 30.7581, "Africa/Cairo"],["شبين الكوم", 30.5526, 31.009, "Africa/Cairo"],["سوهاج", 26.557, 31.6948, "Africa/Cairo"],["قنا", 26.1642, 32.7267, "Africa/Cairo"],["بني سويف", 29.2084, 31.0166, "Africa/Cairo"],["العاشر من رمضان", 30.2964, 31.7463, "Africa/Cairo"],["الغردقة", 27.2574, 33.8129, "Africa/Cairo"],["العريش", 31.1316, 33.7984, "Africa/Cairo"],["كفر الشيخ", 31.1117, 30.9399, "Africa/Cairo"],["بنها", 30.4598, 31.1842, "Africa/Cairo"],["مرسى مطروح", 31.3529, 27.2372, "Africa/Cairo"],["ميت غمر", 30.7152, 31.2592, "Africa/Cairo"],["الخارجة", 25.4514, 30.5463, "Africa/Cairo"],["شرم الشيخ", 27.9158, 34.3299, "Africa/Cairo"],["الطور", 28.2417, 33.6222, "Africa/Cairo"]]},
  {c:"SA",n:"السعودية",m:"umm",cities:[["جدة", 21.4901, 39.1862, "Asia/Riyadh"],["الرياض", 24.6877, 46.7219, "Asia/Riyadh"],["مكة المكرمة", 21.4266, 39.8256, "Asia/Riyadh"],["المدينة المنورة", 24.4686, 39.6142, "Asia/Riyadh"],["الدمام", 26.4344, 50.1033, "Asia/Riyadh"],["بريدة", 26.326, 43.975, "Asia/Riyadh"],["الطائف", 21.2703, 40.4158, "Asia/Riyadh"],["تبوك", 28.3998, 36.5715, "Asia/Riyadh"],["حائل", 27.5219, 41.6907, "Asia/Riyadh"],["نجران", 17.4933, 44.1277, "Asia/Riyadh"],["أبها", 18.2164, 42.5053, "Asia/Riyadh"],["جازان", 16.8892, 42.5511, "Asia/Riyadh"]]},
  {c:"AE",n:"الإمارات",m:"mwl",cities:[["دبي", 25.0772, 55.3093, "Asia/Dubai"],["أبوظبي", 24.4512, 54.397, "Asia/Dubai"],["الشارقة", 25.3342, 55.4122, "Asia/Dubai"],["العين", 24.1917, 55.7606, "Asia/Dubai"],["عجمان", 25.4018, 55.4788, "Asia/Dubai"],["رأس الخيمة", 25.7895, 55.9432, "Asia/Dubai"]]},
  {c:"QA",n:"قطر",m:"umm",cities:[["الدوحة", 25.2855, 51.531, "Asia/Qatar"],["الريان", 25.2919, 51.4244, "Asia/Qatar"],["الوكرة", 25.1715, 51.6034, "Asia/Qatar"]]},
  {c:"KW",n:"الكويت",m:"mwl",cities:[["الأحمدي", 29.0769, 48.0839, "Asia/Kuwait"],["مدينة الكويت", 29.367, 47.9743, "Asia/Kuwait"],["الجهراء", 29.3375, 47.6581, "Asia/Kuwait"]]},
  {c:"BH",n:"البحرين",m:"mwl",cities:[["المحرق", 26.2714, 50.6303, "Asia/Bahrain"],["المنامة", 26.2279, 50.5857, "Asia/Bahrain"]]},
  {c:"OM",n:"عُمان",m:"mwl",cities:[["مسقط", 23.5841, 58.4078, "Asia/Muscat"],["صلالة", 17.015, 54.0924, "Asia/Muscat"],["صحار", 24.3474, 56.7094, "Asia/Muscat"],["نزوى", 22.9333, 57.5333, "Asia/Muscat"]]},
  {c:"YE",n:"اليمن",m:"umm",cities:[["صنعاء", 15.3545, 44.2065, "Asia/Aden"],["عدن", 12.7796, 45.0385, "Asia/Aden"],["تعز", 13.5795, 44.0209, "Asia/Aden"],["الحديدة", 14.7978, 42.9545, "Asia/Aden"],["المكلا", 14.5425, 49.1242, "Asia/Aden"]]},
  {c:"IQ",n:"العراق",m:"mwl",cities:[["بغداد", 33.3406, 44.4009, "Asia/Baghdad"],["الموصل", 36.335, 43.1189, "Asia/Baghdad"],["أربيل", 36.1912, 44.0094, "Asia/Baghdad"],["البصرة", 30.5085, 47.7804, "Asia/Baghdad"],["كربلاء", 32.616, 44.0249, "Asia/Baghdad"],["كركوك", 35.4681, 44.3922, "Asia/Baghdad"],["السليمانية", 35.565, 45.4329, "Asia/Baghdad"],["النجف", 32.0259, 44.3462, "Asia/Baghdad"]]},
  {c:"SY",n:"سوريا",m:"mwl",cities:[["حلب", 36.2012, 37.1612, "Asia/Damascus"],["دمشق", 33.5102, 36.2913, "Asia/Damascus"],["حمص", 34.724, 36.7256, "Asia/Damascus"],["اللاذقية", 35.5312, 35.7909, "Asia/Damascus"],["حماة", 35.1318, 36.7578, "Asia/Damascus"],["دير الزور", 35.3359, 40.1408, "Asia/Damascus"]]},
  {c:"LB",n:"لبنان",m:"mwl",cities:[["بيروت", 33.8933, 35.5016, "Asia/Beirut"],["طرابلس", 34.4335, 35.8441, "Asia/Beirut"],["صيدا", 33.5575, 35.3715, "Asia/Beirut"],["صور", 33.2733, 35.1939, "Asia/Beirut"]]},
  {c:"JO",n:"الأردن",m:"mwl",cities:[["عمّان", 31.9552, 35.945, "Asia/Amman"],["الزرقاء", 32.0727, 36.088, "Asia/Amman"],["إربد", 32.5556, 35.85, "Asia/Amman"],["العقبة", 29.5267, 35.0078, "Asia/Amman"]]},
  {c:"PS",n:"فلسطين",m:"mwl",cities:[["القدس", 31.7834, 35.2339, "Asia/Hebron"],["غزة", 31.5016, 34.4667, "Asia/Gaza"],["الخليل", 31.5294, 35.0938, "Asia/Hebron"],["نابلس", 32.2211, 35.2544, "Asia/Hebron"],["رام الله", 31.8996, 35.2042, "Asia/Hebron"]]},
  {c:"LY",n:"ليبيا",m:"egypt",cities:[["طرابلس", 32.8874, 13.1873, "Africa/Tripoli"],["بنغازي", 32.1149, 20.0686, "Africa/Tripoli"],["مصراتة", 32.3753, 15.0925, "Africa/Tripoli"],["سبها", 27.0377, 14.4283, "Africa/Tripoli"]]},
  {c:"TN",n:"تونس",m:"mwl",cities:[["تونس", 36.819, 10.1658, "Africa/Tunis"],["صفاقس", 34.7406, 10.7603, "Africa/Tunis"],["سوسة", 35.8254, 10.637, "Africa/Tunis"],["القيروان", 35.6781, 10.0963, "Africa/Tunis"]]},
  {c:"DZ",n:"الجزائر",m:"mwl",cities:[["الجزائر العاصمة", 36.7323, 3.0875, "Africa/Algiers"],["وهران", 35.6991, -0.6359, "Africa/Algiers"],["قسنطينة", 36.365, 6.6147, "Africa/Algiers"],["عنابة", 36.9, 7.7667, "Africa/Algiers"]]},
  {c:"MA",n:"المغرب",m:"mwl",cities:[["الدار البيضاء", 33.5883, -7.6114, "Africa/Casablanca"],["الرباط", 34.0132, -6.8326, "Africa/Casablanca"],["فاس", 34.0331, -5.0003, "Africa/Casablanca"],["طنجة", 35.7673, -5.7998, "Africa/Casablanca"],["مراكش", 31.6342, -7.9999, "Africa/Casablanca"],["أكادير", 30.4202, -9.5982, "Africa/Casablanca"]]},
  {c:"MR",n:"موريتانيا",m:"mwl",cities:[["نواكشوط", 18.0858, -15.9785, "Africa/Nouakchott"],["نواذيبو", 20.9419, -17.0384, "Africa/Nouakchott"]]},
  {c:"SD",n:"السودان",m:"egypt",cities:[["الخرطوم", 15.5518, 32.5324, "Africa/Khartoum"],["أم درمان", 15.6445, 32.4777, "Africa/Khartoum"],["بورتسودان", 19.6175, 37.2164, "Africa/Khartoum"],["كسلا", 15.451, 36.4, "Africa/Khartoum"],["الأبيض", 13.1532, 30.2327, "Africa/Khartoum"]]},
  {c:"SO",n:"الصومال",m:"mwl",cities:[["مقديشو", 2.0371, 45.3438, "Africa/Mogadishu"],["هرجيسا", 9.56, 44.065, "Africa/Mogadishu"]]},
  {c:"DJ",n:"جيبوتي",m:"mwl",cities:[["جيبوتي", 11.8333, 42.5, "Africa/Djibouti"]]},
  {c:"TR",n:"تركيا",m:"mwl",cities:[["إسطنبول", 41.0138, 28.9497, "Europe/Istanbul"],["أنقرة", 39.9199, 32.8543, "Europe/Istanbul"],["بورصة", 40.1956, 29.0601, "Europe/Istanbul"],["إزمير", 38.4127, 27.1384, "Europe/Istanbul"],["أضنة", 36.9862, 35.3253, "Europe/Istanbul"],["قونية", 37.8713, 32.4846, "Europe/Istanbul"]]},
  {c:"IR",n:"إيران",m:"mwl",cities:[["طهران", 35.6944, 51.4215, "Asia/Tehran"],["مشهد", 36.2981, 59.6057, "Asia/Tehran"],["أصفهان", 32.6525, 51.6746, "Asia/Tehran"],["تبريز", 38.08, 46.2919, "Asia/Tehran"],["شيراز", 29.6103, 52.5311, "Asia/Tehran"]]},
  {c:"AF",n:"أفغانستان",m:"karachi",cities:[["كابل", 34.5281, 69.1723, "Asia/Kabul"],["هرات", 34.3482, 62.1997, "Asia/Kabul"],["قندهار", 31.6133, 65.7101, "Asia/Kabul"]]},
  {c:"PK",n:"باكستان",m:"karachi",cities:[["لاهور", 31.558, 74.3507, "Asia/Karachi"],["كراتشي", 24.8608, 67.0104, "Asia/Karachi"],["بيشاور", 34.008, 71.5785, "Asia/Karachi"],["فيصل آباد", 31.4155, 73.0897, "Asia/Karachi"],["كويتا", 30.1841, 67.0014, "Asia/Karachi"],["إسلام آباد", 33.7215, 73.0433, "Asia/Karachi"]]},
  {c:"IN",n:"الهند",m:"karachi",cities:[["مومباي", 19.0728, 72.8826, "Asia/Kolkata"],["حيدر آباد", 17.384, 78.4564, "Asia/Kolkata"],["تشيناي", 13.0878, 80.2785, "Asia/Kolkata"],["كولكاتا", 22.5626, 88.363, "Asia/Kolkata"],["لكناو", 26.8393, 80.9231, "Asia/Kolkata"],["نيودلهي", 28.6214, 77.2148, "Asia/Kolkata"]]},
  {c:"BD",n:"بنغلاديش",m:"karachi",cities:[["دكا", 23.7104, 90.4074, "Asia/Dhaka"],["شيتاغونغ", 22.3384, 91.8317, "Asia/Dhaka"],["سيلهيت", 24.899, 91.872, "Asia/Dhaka"]]},
  {c:"ID",n:"إندونيسيا",m:"mwl",cities:[["جاكرتا", -6.2146, 106.8451, "Asia/Jakarta"],["سورابايا", -7.2492, 112.7508, "Asia/Jakarta"],["باندونغ", -6.9222, 107.6069, "Asia/Jakarta"],["ميدان", 3.5833, 98.6667, "Asia/Jakarta"],["بالمبانغ", -2.9167, 104.7458, "Asia/Jakarta"],["ماكاسار", -5.1486, 119.4319, "Asia/Makassar"],["بانده آتشيه", 5.5417, 95.3333, "Asia/Jakarta"]]},
  {c:"MY",n:"ماليزيا",m:"mwl",cities:[["كوالالمبور", 3.1412, 101.6865, "Asia/Kuala_Lumpur"],["جوهور بهرو", 1.4655, 103.7578, "Asia/Kuala_Lumpur"],["كوتا كينابالو", 5.9749, 116.0724, "Asia/Kuching"],["جورج تاون", 5.4112, 100.3354, "Asia/Kuala_Lumpur"]]},
  {c:"SG",n:"سنغافورة",m:"mwl",cities:[["سنغافورة", 1.3667, 103.8, "Asia/Singapore"]]},
  {c:"BN",n:"بروناي",m:"mwl",cities:[["بندر سري بقاوان", 4.8903, 114.9401, "Asia/Brunei"]]},
  {c:"TH",n:"تايلاند",m:"mwl",cities:[["بانكوك", 13.754, 100.5014, "Asia/Bangkok"]]},
  {c:"PH",n:"الفلبين",m:"mwl",cities:[["مدينة دافاو", 7.1333, 125.65, "Asia/Manila"],["مانيلا", 14.6042, 120.9822, "Asia/Manila"]]},
  {c:"UZ",n:"أوزبكستان",m:"mwl",cities:[["طشقند", 41.2647, 69.2163, "Asia/Tashkent"],["سمرقند", 39.6546, 66.9644, "Asia/Samarkand"],["بخارى", 39.7703, 64.4307, "Asia/Samarkand"]]},
  {c:"KZ",n:"كازاخستان",m:"mwl",cities:[["ألماتي", 43.2525, 76.9115, "Asia/Almaty"],["أستانا", 51.1801, 71.446, "Asia/Almaty"]]},
  {c:"AZ",n:"أذربيجان",m:"mwl",cities:[["باكو", 40.3777, 49.892, "Asia/Baku"]]},
  {c:"NG",n:"نيجيريا",m:"mwl",cities:[["لاغوس", 6.4541, 3.3947, "Africa/Lagos"],["كانو", 12.0001, 8.5167, "Africa/Lagos"],["أبوجا", 9.0579, 7.4951, "Africa/Lagos"]]},
  {c:"SN",n:"السنغال",m:"mwl",cities:[["داكار", 14.6937, -17.4441, "Africa/Dakar"]]},
  {c:"ML",n:"مالي",m:"mwl",cities:[["باماكو", 12.6091, -7.9752, "Africa/Bamako"]]},
  {c:"NE",n:"النيجر",m:"mwl",cities:[["نيامي", 13.5137, 2.1098, "Africa/Niamey"]]},
  {c:"ET",n:"إثيوبيا",m:"mwl",cities:[["أديس أبابا", 9.025, 38.7469, "Africa/Addis_Ababa"]]},
  {c:"KE",n:"كينيا",m:"mwl",cities:[["نيروبي", -1.2833, 36.8167, "Africa/Nairobi"],["مومباسا", -4.0547, 39.6636, "Africa/Nairobi"]]},
  {c:"TZ",n:"تنزانيا",m:"mwl",cities:[["دار السلام", -6.8235, 39.2695, "Africa/Dar_es_Salaam"],["زنجبار", -6.1639, 39.1979, "Africa/Dar_es_Salaam"]]},
  {c:"ZA",n:"جنوب أفريقيا",m:"mwl",cities:[["جوهانسبرغ", -26.2023, 28.0436, "Africa/Johannesburg"],["كيب تاون", -33.9258, 18.4232, "Africa/Johannesburg"],["ديربان", -29.8579, 31.0292, "Africa/Johannesburg"]]},
  {c:"GB",n:"المملكة المتحدة",m:"mwl",cities:[["لندن", 51.5085, -0.1257, "Europe/London"],["برمنغهام", 52.4814, -1.8998, "Europe/London"],["غلاسكو", 55.8651, -4.2576, "Europe/London"],["مانشستر", 53.4809, -2.2374, "Europe/London"]]},
  {c:"FR",n:"فرنسا",m:"mwl",cities:[["باريس", 48.8534, 2.3488, "Europe/Paris"],["مرسيليا", 43.297, 5.3811, "Europe/Paris"],["ليون", 45.7491, 4.8479, "Europe/Paris"]]},
  {c:"DE",n:"ألمانيا",m:"mwl",cities:[["برلين", 52.5244, 13.4105, "Europe/Berlin"],["هامبورغ", 53.5507, 9.993, "Europe/Berlin"],["ميونخ", 48.1374, 11.5755, "Europe/Berlin"],["كولونيا", 50.9333, 6.95, "Europe/Berlin"]]},
  {c:"ES",n:"إسبانيا",m:"mwl",cities:[["مدريد", 40.4165, -3.7026, "Europe/Madrid"],["برشلونة", 41.3888, 2.159, "Europe/Madrid"]]},
  {c:"IT",n:"إيطاليا",m:"mwl",cities:[["روما", 41.8919, 12.5113, "Europe/Rome"],["ميلانو", 45.4643, 9.1895, "Europe/Rome"]]},
  {c:"NL",n:"هولندا",m:"mwl",cities:[["روتردام", 51.9225, 4.4792, "Europe/Amsterdam"],["أمستردام", 52.374, 4.8897, "Europe/Amsterdam"]]},
  {c:"BE",n:"بلجيكا",m:"mwl",cities:[["بروكسل", 50.8505, 4.3488, "Europe/Brussels"]]},
  {c:"SE",n:"السويد",m:"mwl",cities:[["ستوكهولم", 59.3294, 18.0687, "Europe/Stockholm"]]},
  {c:"RU",n:"روسيا",m:"mwl",cities:[["موسكو", 55.752, 37.6178, "Europe/Moscow"],["قازان", 55.7887, 49.1221, "Europe/Moscow"],["غروزني", 43.312, 45.6889, "Europe/Moscow"]]},
  {c:"US",n:"الولايات المتحدة",m:"isna",cities:[["نيويورك", 40.7143, -74.006, "America/New_York"],["لوس أنجلوس", 34.0522, -118.2437, "America/Los_Angeles"],["شيكاغو", 41.85, -87.65, "America/Chicago"],["هيوستن", 29.7633, -95.3633, "America/Chicago"],["واشنطن", 38.8951, -77.0364, "America/New_York"],["ديترويت", 42.3314, -83.0457, "America/Detroit"]]},
  {c:"CA",n:"كندا",m:"isna",cities:[["تورنتو", 43.7064, -79.3986, "America/Toronto"],["مونتريال", 45.5088, -73.5878, "America/Toronto"],["كالغاري", 51.0501, -114.0853, "America/Edmonton"],["أوتاوا", 45.4112, -75.6981, "America/Toronto"],["فانكوفر", 49.2497, -123.1193, "America/Vancouver"]]},
  {c:"AU",n:"أستراليا",m:"mwl",cities:[["سيدني", -33.8678, 151.2073, "Australia/Sydney"],["ملبورن", -37.814, 144.9633, "Australia/Melbourne"],["بيرث", -31.9522, 115.8614, "Australia/Perth"]]},
  {c:"NZ",n:"نيوزيلندا",m:"mwl",cities:[["أوكلاند", -36.8485, 174.7635, "Pacific/Auckland"]]},
  {c:"BR",n:"البرازيل",m:"mwl",cities:[["ساو باولو", -23.5475, -46.6361, "America/Sao_Paulo"]]}
  ];

  // Flat list for compatibility: [name, lat, lng, tz, method, countryCode]
  var CITIES = [];
  COUNTRIES.forEach(function (co) { co.cities.forEach(function (c) { CITIES.push([c[0], c[1], c[2], c[3], co.m, co.c]); }); });

  // Old flat list (rk-prayer-v1) kept only to migrate saved choices
  var OLD43 = [
    ['القاهرة', 30.0444, 31.2357], ['الإسكندرية', 31.2001, 29.9187], ['الجيزة', 30.0131, 31.2089],
    ['المنصورة', 31.0409, 31.3785], ['ميت غمر', 30.7167, 31.2564], ['أسوان', 24.0889, 32.8998],
    ['مكة المكرمة', 21.3891, 39.8579], ['المدينة المنورة', 24.4672, 39.6111], ['الرياض', 24.7136, 46.6753],
    ['دبي', 25.2048, 55.2708], ['الدوحة', 25.2854, 51.531], ['الكويت', 29.3759, 47.9774],
    ['عمّان', 31.9454, 35.9284], ['بغداد', 33.3152, 44.3661], ['إسطنبول', 41.0082, 28.9784],
    ['الدار البيضاء', 33.5731, -7.5898], ['الجزائر', 36.7538, 3.0588], ['تونس', 36.8065, 10.1815],
    ['الخرطوم', 15.5007, 32.5599], ['كراتشي', 24.8607, 67.0011], ['جاكرتا', -6.2088, 106.8456],
    ['كوالالمبور', 3.139, 101.6869], ['لندن', 51.5072, -0.1276], ['باريس', 48.8566, 2.3522],
    ['نيويورك', 40.7128, -74.006], ['تورنتو', 43.6532, -79.3832], ['لوس أنجلوس', 34.0522, -118.2437],
    ['شيكاغو', 41.8781, -87.6298], ['برلين', 52.52, 13.405], ['مدريد', 40.4168, -3.7038],
    ['موسكو', 55.7558, 37.6173], ['سيدني', -33.8688, 151.2093], ['دكا', 23.8103, 90.4125],
    ['دلهي', 28.6139, 77.209], ['طرابلس', 32.8872, 13.1913], ['بيروت', 33.8938, 35.5018],
    ['القدس', 31.7683, 35.2137], ['دمشق', 33.5138, 36.2765], ['مسقط', 23.5880, 58.3829],
    ['صنعاء', 15.3694, 44.191], ['لاغوس', 6.5244, 3.3792], ['نواكشوط', 18.0735, -15.9582]
  ];

  function jdate(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sun(jd) {
    var d = jd - 2451545, g = fix(357.529 + 0.98560028 * d, 360), q = fix(280.459 + 0.98564736 * d, 360);
    var L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    var e = 23.439 - 0.00000036 * d;
    var ra = Math.atan2(cos(e) * sin(L), cos(L)) * R2D / 15;
    return { decl: Math.asin(sin(e) * sin(L)) * R2D, eqt: q / 15 - fix(ra, 24) };
  }
  // hours (UTC, may be <0 or >24) for each prayer on civil date y-m-d at lat/lng
  function compute(y, m, d, lat, lng, methodKey, hanafi, ramadan) {
    var M = METHODS[methodKey] || METHODS.mwl, jd0 = jdate(y, m, d);
    function noon(t) { return 12 - sun(jd0 + t / 24).eqt - lng / 15; }
    function ang(a, t, ccw) {
      var dc = sun(jd0 + t / 24).decl;
      var v = (-sin(a) - sin(dc) * sin(lat)) / (cos(dc) * cos(lat));
      if (v < -1 || v > 1) return NaN;
      return noon(t) + (ccw ? -1 : 1) * Math.acos(v) * R2D / 15;
    }
    function asr(t) {
      var dc = sun(jd0 + t / 24).decl, f = hanafi ? 2 : 1;
      var a = -Math.atan(1 / (f + Math.tan(Math.abs(lat - dc) * D2R))) * R2D;
      return ang(a, t, false);
    }
    var t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    for (var i = 0; i < 2; i++) {
      t.fajr = ang(M.fajr, t.fajr, true);
      t.sunrise = ang(0.833, t.sunrise, true);
      t.dhuhr = noon(t.dhuhr);
      t.asr = asr(t.asr);
      t.sunset = ang(0.833, t.sunset, false);
      t.maghrib = t.sunset;
      t.isha = M.ishaMin ? NaN : ang(M.isha, t.isha, false);
    }
    // high latitudes: angle-based night portion when the sun never reaches the angle
    var night = fix(t.sunrise - t.sunset, 24);
    if (isNaN(night) || !isFinite(night)) night = NaN;
    if (isNaN(t.fajr) && !isNaN(night)) t.fajr = t.sunrise - night * (M.fajr / 60);
    if (!M.ishaMin && isNaN(t.isha) && !isNaN(night)) t.isha = t.sunset + night * (M.isha / 60);
    if (M.ishaMin) t.isha = t.maghrib + (ramadan ? 120 : M.ishaMin) / 60;
    return t;
  }

  function parts(date, tz) {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).forEach(function (x) { p[x.type] = +x.value; });
    return p;
  }
  // returns {key: Date}, rounded to the nearest minute
  function times(date, tz, lat, lng, methodKey, hanafi) {
    var p = parts(date, tz), hm = 0;
    try { hm = +new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: tz, month: 'numeric' }).format(date); } catch (e) {}
    var t = compute(p.year, p.month, p.day, lat, lng, methodKey, hanafi, hm === 9);
    var base = Date.UTC(p.year, p.month - 1, p.day), out = {};
    Object.keys(t).forEach(function (k) {
      if (isNaN(t[k])) { out[k] = null; return; }
      out[k] = new Date(Math.round((base + t[k] * 3600000) / 60000) * 60000);
    });
    return out;
  }

  /* ---------- location data helpers ---------- */
  function country(cc) { for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i].c === cc) return COUNTRIES[i]; return null; }
  function distKm(a, b, c, d) {
    var x = (c - a) * D2R, y = (d - b) * D2R * Math.cos((a + c) / 2 * D2R);
    return Math.sqrt(x * x + y * y) * 6371;
  }
  // nearest listed city across all countries -> {cc, ci, km}
  function nearest(lat, lng) {
    var bc = COUNTRIES[0].c, bi = 0, bd = 1e9;
    COUNTRIES.forEach(function (co) {
      co.cities.forEach(function (c, i) {
        var k = distKm(lat, lng, c[1], c[2]);
        if (k < bd) { bd = k; bc = co.c; bi = i; }
      });
    });
    return { cc: bc, ci: bi, km: bd };
  }
  var deviceTz = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
  function guess() {
    // 1) a listed city that uses this exact timezone (first match = largest city of that zone in our data)
    for (var i = 0; i < COUNTRIES.length; i++)
      for (var j = 0; j < COUNTRIES[i].cities.length; j++)
        if (COUNTRIES[i].cities[j][3] === deviceTz) return { cc: COUNTRIES[i].c, ci: j, how: 'tz' };
    // 2) same UTC offset right now, first matching country's largest city
    var off = -new Date().getTimezoneOffset();
    for (var k = 0; k < COUNTRIES.length; k++) {
      try {
        var v = new Intl.DateTimeFormat('en-US', { timeZone: COUNTRIES[k].cities[0][3], timeZoneName: 'shortOffset' }).formatToParts(new Date()).filter(function (x) { return x.type === 'timeZoneName'; })[0].value;
        var m = /GMT([+-]\d+)?(?::(\d+))?/.exec(v), h = m && m[1] ? +m[1] : 0, mm = m && m[2] ? +m[2] : 0;
        if (h * 60 + (h < 0 ? -mm : mm) === off) return { cc: COUNTRIES[k].c, ci: 0, how: 'offset' };
      } catch (e) {}
    }
    // 3) Makkah as a neutral default
    var sa = country('SA');
    for (var w = 0; w < sa.cities.length; w++) if (sa.cities[w][0] === 'مكة المكرمة') return { cc: 'SA', ci: w, how: 'default' };
    return { cc: 'SA', ci: 0, how: 'default' };
  }

  /* ---------- saved state (device only) ---------- */
  var KEY = 'rk-prayer-v2', OLDKEY = 'rk-prayer-v1';
  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (s && s.cc && country(s.cc) && country(s.cc).cities[s.ci] && METHODS[s.method]) {
      return { mode: s.mode === 'gps' ? 'gps' : 'city', cc: s.cc, ci: s.ci, lat: s.lat, lng: s.lng, method: s.method, how: 'saved', far: !!s.far };
    }
    // migrate the v1 flat-list choice
    try { s = JSON.parse(localStorage.getItem(OLDKEY)); } catch (e) { s = null; }
    if (s && METHODS[s.method]) {
      var la, ln;
      if (s.mode === 'gps' && typeof s.lat === 'number') { la = s.lat; ln = s.lng; }
      else if (typeof s.city === 'number' && OLD43[s.city]) { la = OLD43[s.city][1]; ln = OLD43[s.city][2]; }
      if (typeof la === 'number') {
        var n = nearest(la, ln);
        return { mode: s.mode === 'gps' ? 'gps' : 'city', cc: n.cc, ci: n.ci, lat: s.lat, lng: s.lng, method: s.method, how: 'saved', far: n.km >= 1500 };
      }
    }
    return null;
  }
  function saveState(S) {
    try { localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, cc: S.cc, ci: S.ci, lat: S.lat, lng: S.lng, method: S.method, far: S.far })); } catch (e) {}
  }
  // resolved view of a state: what pages need to compute and label
  function resolve(S) {
    var co = country(S.cc), city = co.cities[S.ci], gps = S.mode === 'gps' && typeof S.lat === 'number';
    return {
      lat: gps ? S.lat : city[1], lng: gps ? S.lng : city[2],
      tz: gps ? deviceTz : city[3], method: S.method, cc: S.cc, ci: S.ci, mode: S.mode, far: !!S.far,
      cityName: cityname(co, S.ci), countryName: cname(co),
      place: gps ? (S.far ? T.here : T.nearest.replace('{city}', cityname(co, S.ci))) : cityname(co, S.ci) + T.sep + cname(co),
      how: gps ? T.howGps : (S.how === 'tz' || S.how === 'offset') ? T.howTz : S.how === 'default' ? T.howDefault : T.howChosen
    };
  }

  /* ---------- styled dropdown (synced to a hidden native select) ---------- */
  function injectCss() {
    if (document.getElementById('rkdd-css')) return;
    var st = document.createElement('style');
    st.id = 'rkdd-css';
    st.textContent = '.rkdd{position:relative;flex:1 1 140px;min-width:130px}' +
      '.rkdd-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:40px;padding:8px 10px;border:1px solid rgba(228,199,131,.4);border-radius:12px;background:rgba(7,27,23,.85);color:var(--cream,#fff9e9);font-family:inherit;font-size:14px;cursor:pointer;text-align:start}' +
      '.rkdd-btn:hover{border-color:rgba(228,199,131,.65)}' +
      '.rkdd-btn[aria-expanded="true"]{border-color:#e4c783;box-shadow:0 0 0 1px rgba(228,199,131,.35)}' +
      '.rkdd-caret{flex:none;width:10px;height:6px;fill:#e4c783}' +
      '.rkdd-list{position:absolute;z-index:80;top:calc(100% + 4px);right:0;left:0;max-height:250px;overflow:auto;margin:0;padding:4px;list-style:none;border:1px solid rgba(228,199,131,.45);border-radius:12px;background:#0a241f;box-shadow:0 14px 34px rgba(0,0,0,.55)}' +
      '.rkdd-list li{padding:8px 10px;border-radius:8px;font-size:14px;color:#e9dfc2;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.rkdd-list li:hover,.rkdd-list li.hot{background:rgba(228,199,131,.14)}' +
      '.rkdd-list li[aria-selected="true"]{color:#f0d796;font-weight:700}' +
      '.rkdd-src{display:none!important}' +
      '@media print{.rkdd{display:none!important}}';
    document.head.appendChild(st);
  }
  function enhance(sel) {
    injectCss();
    var wrap = document.createElement('div'); wrap.className = 'rkdd';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'rkdd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    var lab = document.createElement('span'); lab.className = 'rkdd-label';
    var car = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    car.setAttribute('viewBox', '0 0 10 6'); car.setAttribute('class', 'rkdd-caret'); car.setAttribute('aria-hidden', 'true');
    car.innerHTML = '<path d="M1 1l4 4 4-4" stroke="#e4c783" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
    btn.appendChild(lab); btn.appendChild(car);
    var list = document.createElement('ul'); list.className = 'rkdd-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
    sel.classList.add('rkdd-src');
    sel.parentNode.insertBefore(wrap, sel.nextSibling);
    wrap.appendChild(btn); wrap.appendChild(list);
    var hot = -1;
    function sync() {
      var o = sel.options[sel.selectedIndex];
      lab.textContent = o ? o.text : '';
      [].forEach.call(list.children, function (li, i) { li.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false'); });
    }
    function rebuild() {
      list.innerHTML = '';
      [].forEach.call(sel.options, function (o, i) {
        var li = document.createElement('li');
        li.textContent = o.text; li.setAttribute('role', 'option'); li.setAttribute('data-i', i);
        li.addEventListener('click', function () { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); close(); btn.focus(); });
        list.appendChild(li);
      });
      sync();
    }
    function open() {
      closeAll();
      list.hidden = false; btn.setAttribute('aria-expanded', 'true');
      var cur = list.children[sel.selectedIndex];
      if (cur) cur.scrollIntoView({ block: 'nearest' });
    }
    function close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); hot = -1; }
    function closeAll() { [].forEach.call(document.querySelectorAll('.rkdd-list'), function (l) { l.hidden = true; }); [].forEach.call(document.querySelectorAll('.rkdd-btn'), function (b) { b.setAttribute('aria-expanded', 'false'); }); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); list.hidden ? open() : close(); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) { open(); return; }
        var n = sel.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1);
        n = Math.max(0, Math.min(sel.options.length - 1, n));
        sel.selectedIndex = n; sel.dispatchEvent(new Event('change', { bubbles: true }));
        var li = list.children[n]; if (li) li.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Escape') close();
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); list.hidden ? open() : close(); }
    });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
    sel.addEventListener('rk-rebuild', rebuild);
    sel.addEventListener('change', sync);
    rebuild();
    return { open: open, close: close, wrap: wrap };
  }

  /* ---------- shared location picker: country -> city, GPS, method ---------- */
  function bump(sel) { sel.dispatchEvent(new Event('rk-rebuild')); }
  function mount(els, onChange) {
    function gpsLabel(b, t){ var l = b.querySelector('.pt-gps-label'); if (l) l.textContent = t; else b.textContent = t; }
    if (els.gps) gpsLabel(els.gps, T.gps);
    var S = loadState();
    if (!S) { var g = guess(); S = { mode: 'city', cc: g.cc, ci: g.ci, lat: null, lng: null, method: country(g.cc).m, how: g.how, far: false }; }
    function fillCountries() {
      els.country.innerHTML = COUNTRIES.map(function (co) { return '<option value="' + co.c + '">' + cname(co) + '</option>'; }).join('');
      els.country.value = S.cc; bump(els.country);
    }
    function fillCities() {
      var co = country(S.cc);
      var h = co.cities.map(function (c, i) { return '<option value="' + i + '">' + cityname(co, i) + '</option>'; }).join('');
      if (S.mode === 'gps' && S.far) h += '<option value="__gps" selected>' + T.here + '</option>';
      els.city.innerHTML = h;
      els.city.value = (S.mode === 'gps' && S.far) ? '__gps' : String(S.ci);
      bump(els.city);
    }
    function fillMethods() {
      els.method.innerHTML = Object.keys(METHODS).map(function (k) { return '<option value="' + k + '">' + mname(k) + '</option>'; }).join('');
      els.method.value = S.method; bump(els.method);
    }
    function commit() { saveState(S); onChange(resolve(S)); }
    els.country.addEventListener('change', function () {
      S.cc = els.country.value; S.ci = 0; S.mode = 'city'; S.far = false;
      S.method = country(S.cc).m; S.how = 'chosen';
      fillCities(); els.method.value = S.method; bump(els.method); commit();
    });
    els.city.addEventListener('change', function () {
      if (els.city.value === '__gps') return;
      S.ci = +els.city.value; S.mode = 'city'; S.far = false;
      S.method = country(S.cc).m; S.how = 'chosen';
      els.method.value = S.method; bump(els.method); commit();
    });
    els.method.addEventListener('change', function () { S.method = els.method.value; commit(); });
    if (els.gps) els.gps.addEventListener('click', function () {
      var b = els.gps;
      if (!navigator.geolocation) { gpsLabel(b, T.gpsNoSupport); return; }
      b.disabled = true; gpsLabel(b, T.gpsBusy);
      navigator.geolocation.getCurrentPosition(function (p) {
        var n = nearest(p.coords.latitude, p.coords.longitude);
        S.mode = 'gps'; S.lat = p.coords.latitude; S.lng = p.coords.longitude;
        S.cc = n.cc; S.ci = n.ci; S.far = n.km >= 1500;
        S.method = S.far ? 'mwl' : country(n.cc).m; S.how = 'gps';
        b.disabled = false; gpsLabel(b, T.gps);
        els.country.value = S.cc; bump(els.country); fillCities(); els.method.value = S.method; bump(els.method);
        commit();
      }, function () { b.disabled = false; gpsLabel(b, T.gpsFail); }, { maximumAge: 3600000, timeout: 10000 });
    });
    fillCountries(); fillCities(); fillMethods();
    onChange(resolve(S));
    return { state: function () { return S; }, resolved: function () { return resolve(S); } };
  }

  // آخر مكان/طريقة حساب رُسمت في اللوحة، مع نفس المواقيت المرسومة، لصفحة بطاقة اليوم
  var lastR = null, lastT = null;
  window.PrayerTimes = { METHODS: METHODS, COUNTRIES: COUNTRIES, CITIES: CITIES, compute: compute, times: times, parts: parts, mount: mount, enhance: enhance, nearest: nearest, guess: guess, current: function () { return lastR ? { place: lastR, times: lastT } : null; } };

  /* ---------- UI (only runs on the home page section) ---------- */
  var root = typeof document !== 'undefined' && document.getElementById('prayer-times');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var NAMES = [['fajr', T.names.fajr], ['sunrise', T.names.sunrise], ['dhuhr', T.names.dhuhr], ['asr', T.names.asr], ['maghrib', T.names.maghrib], ['isha', T.names.isha]];
  var R = null, timer = null;
  var LOCALE = LANG === 'en' ? 'en-GB' : 'ar-EG';
  var HIJRI_LOCALE = LANG === 'en' ? 'en-u-ca-islamic-umalqura' : 'ar-SA-u-ca-islamic-umalqura';
  var NFD = new Intl.NumberFormat(LOCALE);

  function fmt(d, tz) {
    return d ? new Intl.DateTimeFormat(LOCALE, { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d) : '—';
  }
  function hijri(d, tz) {
    var p = {};
    new Intl.DateTimeFormat(HIJRI_LOCALE, { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' })
      .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p.day + ' ' + p.month + ' ' + p.year + (LANG === 'en' ? ' AH' : ' هـ');
  }
  function render() {
    if (!R) return;
    var now = new Date(), t = times(now, R.tz, R.lat, R.lng, R.method, false);
    lastT = t;
    var next = null;
    NAMES.forEach(function (n) { if (!next && n[0] !== 'sunrise' && t[n[0]] && t[n[0]] > now) next = n[0]; });
    var tomorrow = null;
    if (!next) { tomorrow = times(new Date(now.getTime() + 864e5), R.tz, R.lat, R.lng, R.method, false); next = 'fajr'; }
    // الإمساك: القيمة المشتركة من imsak.js؛ لو لسه ما اتحددتش ما نعرضش رقم ولا نخمّن
    var imsak = window.RK_IMSAK ? window.RK_IMSAK.at((tomorrow || t).fajr) : null;
    var rows = '<li><span>' + T.imsak + '</span>' + (imsak
      ? '<b>' + fmt(imsak, R.tz) + '</b>'
      : '<b class="tba" style="font-weight:600;font-size:14px;color:#b9cabd">' + T.notYet + '</b>') + '</li>';
    rows += NAMES.map(function (n) {
      var tt = (n[0] === next && tomorrow) ? tomorrow[n[0]] : t[n[0]];
      return '<li' + (n[0] === next ? ' class="next"' : '') + '><span>' + n[1] + (n[0] === 'maghrib' ? T.iftarTag : '') + '</span><b>' + fmt(tt, R.tz) + '</b></li>';
    }).join('');
    $('pt-list').innerHTML = rows;
    var nt = (tomorrow ? tomorrow : t)[next], diff = nt ? Math.max(0, Math.round((nt - now) / 60000)) : 0;
    var h = Math.floor(diff / 60), m = diff % 60;
    var nm = NAMES.filter(function (n) { return n[0] === next; })[0][1];
    $('pt-next').textContent = T.nextPrefix + nm + T.nextIn + (h ? NFD.format(h) + (h === 1 ? T.hourOne : T.hourMany) : '') + NFD.format(m) + (m === 1 ? T.minOne : T.minMany);
    $('pt-where').textContent = R.place + ' · ' + R.how;
    $('pt-date').textContent = new Intl.DateTimeFormat(LOCALE, { timeZone: R.tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now) + ' · ' + hijri(now, R.tz);
    $('pt-note').textContent = T.note + mname(R.method) + (METHODS[R.method].ishaMin ? T.noteIsha : '') + T.notePrivacy;
  }
  function init() {
    ['pt-country', 'pt-city', 'pt-method'].forEach(function (id) { enhance($(id)); });
    mount({ country: $('pt-country'), city: $('pt-city'), gps: $('pt-gps'), method: $('pt-method') }, function (r) { R = r; lastR = r; render(); });
    timer = setInterval(render, 30000);
  }
  init();
})();
