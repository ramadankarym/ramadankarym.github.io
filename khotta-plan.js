/* khotta-plan.js — «خطة رمضان الشخصية». كل الحساب في متصفح الزائر: مفيش إرسال بيانات ولا تتبع.
   المحاور والخطوات مكتوبة هنا مرة واحدة، والصفحتين العربي والإنجليزي بيقروا منها.
   الأداة مش بتفتي: مفيش حكم شرعي جوه الخطة، وأي حكم بيتنقل من دار الإفتاء بلينكه في الصفحة. */
(function (global) {
  'use strict';

  var DAY = 86400000;

  // ١ رمضان ١٤٤٨ تقديري (الموقع كله بيستخدم نفس التاريخ لحد إعلان دار الإفتاء).
  var RAMADAN = { year: 1448, start: '2027-02-08', estimated: true };

  /* ---------- المحاور ---------- */

  var THEMES = [
    {
      id: 'salah',
      ar: 'الصلاة',
      en: 'Prayer',
      em: '☾',
      tool: { href: '/', ar: 'مواقيت الصلاة في مدينتك', en: 'Prayer times for your city' },
      kw: ['صلا', 'صلي', 'فجر', 'ظهر', 'عصر', 'مغرب', 'عشا', 'خشوع', 'سجود', 'تراويح', 'وتر', 'قيام', 'فرض', 'فرايض', 'سنن', 'اذان'],
      kwEn: ['pray', 'salah', 'fajr', 'prayer', 'mosque', 'masjid', 'taraweeh', 'sujud', 'khushu'],
      actions: [
        { ar: 'صلي الفروض الخمسة في وقتها. ابدأ بالفجر: حط المنبه قبل الفجر بعشر دقايق.', en: 'Pray all five prayers on time. Start with Fajr: set your alarm ten minutes before it.' },
        { ar: 'قبل كل صلاة، اقعد دقيقة ساكتة من غير موبايل، وبعدين قوم صلي.', en: 'Before each prayer, sit quietly for a minute without your phone, then get up and pray.' },
        { ar: 'سيب الموبايل في أوضة تانية وقت الصلاة.', en: 'Leave your phone in another room while you pray.' },
        { ar: 'صلي ركعتين سنة قبل الفرض أو بعده.', en: 'Pray two rak‘as of sunnah before or after a fard prayer.' },
        { ar: 'بعد كل صلاة، اقعد دقيقة استغفار وذكر قبل ما تقوم.', en: 'After each prayer, stay a minute for istighfar and dhikr before you get up.' },
        { ar: 'صلي فرض واحد في اليوم مع حد من أهلك، ولو في البيت.', en: 'Pray one prayer a day with someone in your household.' },
        { ar: 'النهاردة ركّز في السجود: قول «سبحان ربي الأعلى» تلات مرات بهدوء.', en: 'Today, slow down in sujud: say “Subhana Rabbi al-A‘la” three times, calmly.' },
        { ar: 'صلي الوتر قبل ما تنام، ولو ركعة واحدة.', en: 'Pray witr before you sleep, even one rak‘a.' }
      ]
    },
    {
      id: 'quran',
      ar: 'القرآن',
      en: 'Quran',
      em: '۩',
      tool: { href: '/muallem/', ar: 'المصحف: اقرا واسمَع آية آية', en: 'The mushaf: read and listen ayah by ayah' },
      kw: ['قران', 'مصحف', 'ورد', 'ختمه', 'تلاوه', 'اتلو', 'احفظ', 'حفظ', 'سوره', 'جزء', 'تدبر', 'اقرا', 'قراءه', 'تفسير'],
      kwEn: ['quran', 'qur’an', 'mushaf', 'recite', 'recitation', 'memor', 'surah', 'tafsir', 'read the quran'],
      actions: [
        { ar: 'اقرا صفحة واحدة بعد الفجر، قبل ما تفتح الموبايل.', en: 'Read one page after Fajr, before you open your phone.' },
        { ar: 'اقرا صفحة تانية بعد العصر.', en: 'Read a second page after ‘Asr.' },
        { ar: 'اقرا بصوت مسموع، حتى لو انت لوحدك.', en: 'Read out loud, even if you are alone.' },
        { ar: 'ارجع للآية اللي وقفت عندها، واقرا معناها في تفسير بسيط.', en: 'Go back to the ayah you stopped at, and read its meaning in a simple tafsir.' },
        { ar: 'اختار سورة قصيرة تحفظها في رمضان، وابدأ أول تلات آيات.', en: 'Pick a short surah to memorise this Ramadan, and start with the first three ayat.' },
        { ar: 'كمّل تلات آيات كمان، وسمّعهم لحد في البيت.', en: 'Add three more ayat, and recite them to someone at home.' },
        { ar: 'اقرا وردك من المصحف على الموقع، وخلي القارئ يمشي معاك آية آية.', en: 'Read your portion in the site’s mushaf, with the reciter following you ayah by ayah.' },
        { ar: 'اقرا صفحة قبل النوم، وادعي بعدها.', en: 'Read a page before sleep, and make dua after it.' }
      ]
    },
    {
      id: 'tongue',
      ar: 'اللسان والأعصاب',
      en: 'Tongue and temper',
      em: '✧',
      tool: { href: '/adhkar/', ar: 'أذكار الصباح والمساء', en: 'Morning and evening adhkar' },
      kw: ['غيبه', 'نميمه', 'لسان', 'لساني', 'كلام', 'ازعق', 'زعيق', 'زعل', 'شتم', 'كذب', 'غضب', 'اغضب', 'اعصاب', 'عصبيه', 'صوت', 'جدال', 'خناق', 'هادي', 'هدوء', 'صبر', 'عصبي'],
      kwEn: ['anger', 'angry', 'shout', 'yell', 'gossip', 'lying', 'lie', 'tongue', 'temper', 'argue', 'patience', 'swear'],
      actions: [
        { ar: 'النهاردة متتكلمش عن حد مش موجود في المجلس.', en: 'Today, do not talk about anyone who is not in the room.' },
        { ar: 'لما تحس إنك هتزعق، اسكت عشر ثواني وخد نفس.', en: 'When you feel yourself about to shout, go quiet for ten seconds and breathe.' },
        { ar: 'قول «مش متأكد» أو «الله أعلم» بدل ما تجزم بحاجة مش عارفها.', en: 'Say “I’m not sure” instead of stating something you do not know.' },
        { ar: 'اعتذر لحد زعقتله أو جرحته، ولو بكلمة واحدة.', en: 'Apologise to anyone you shouted at or hurt, even in one sentence.' },
        { ar: 'لو الكلام اتجه لغيبة حد، حوّل الموضوع بهدوء من غير ما تزعق.', en: 'If the conversation turns to backbiting, move it on calmly.' },
        { ar: 'استغفر مية مرة النهاردة، وانت ماشي أو سايق.', en: 'Say istighfar a hundred times today, while walking or driving.' },
        { ar: 'قبل ما تبعت رسالة وانت متضايق، استنى عشر دقايق.', en: 'Before you send a message while upset, wait ten minutes.' },
        { ar: 'راجع يومك بالليل: في كلمة وحشة قلتها؟ استغفر، وقرر متكررهاش.', en: 'Review your day at night: a harsh word you said? Ask forgiveness, and decide not to repeat it.' }
      ]
    },
    {
      id: 'phone',
      ar: 'الموبايل والوقت',
      en: 'Phone and time',
      em: '◷',
      tool: { href: '/', ar: 'إذاعة القرآن الكريم: اسمع بدل السكرول', en: 'Quran radio: listen instead of scrolling' },
      kw: ['موبايل', 'تليفون', 'سوشيال', 'فيس', 'تيك', 'توك', 'انستا', 'واتس', 'سكرول', 'يوتيوب', 'العاب', 'لعبه', 'نت', 'انترنت', 'وقت', 'ضايع', 'تسويف', 'مذاكره', 'دراسه', 'انتاجيه', 'سهر'],
      kwEn: ['phone', 'social', 'instagram', 'tiktok', 'facebook', 'whatsapp', 'youtube', 'scroll', 'screen', 'procrastinat', 'time', 'games'],
      actions: [
        { ar: 'شيل تطبيق السوشيال من الشاشة الأولى.', en: 'Move the social app off your home screen.' },
        { ar: 'متفتحش الموبايل أول ساعة بعد ما تصحى.', en: 'Do not open your phone in the first hour after you wake.' },
        { ar: 'حدد نص ساعة في اليوم للسوشيال، ووقّت لنفسك.', en: 'Set thirty minutes a day for social media, and time yourself.' },
        { ar: 'سيب الموبايل في أوضة تانية ساعة قبل النوم.', en: 'Leave your phone in another room for the hour before sleep.' },
        { ar: 'اقفل الإشعارات كلها إلا المكالمات.', en: 'Turn off every notification except calls.' },
        { ar: 'بدّل ربع ساعة سكرول بربع ساعة مشي أو قراءة.', en: 'Swap fifteen minutes of scrolling for fifteen minutes of walking or reading.' },
        { ar: 'امسح عشر تطبيقات أو عشر صور مش محتاجها.', en: 'Delete ten apps or ten photos you do not need.' },
        { ar: 'متفتحش الموبايل وانت بتكلم حد في البيت.', en: 'Do not open your phone while someone at home is talking to you.' }
      ]
    },
    {
      id: 'family',
      ar: 'الأهل والبيت',
      en: 'Family and home',
      em: '❦',
      tool: { href: '/card/', ar: 'كارت تهنئة للعيلة والأحباب', en: 'A greeting card for your family' },
      kw: ['امي', 'ابويا', 'ابي', 'والد', 'والده', 'مراتي', 'جوزي', 'زوجتي', 'زوجي', 'ولادي', 'عيالي', 'اهلي', 'عيلتي', 'رحم', 'قرايب', 'اخويا', 'اختي', 'بنتي', 'ابني', 'البيت', 'صله', 'اسرتي'],
      kwEn: ['mother', 'father', 'wife', 'husband', 'kids', 'children', 'family', 'parents', 'brother', 'sister', 'home', 'relatives', 'son', 'daughter'],
      actions: [
        { ar: 'كلم أمك أو أبوك النهاردة، ولو خمس دقايق.', en: 'Call your mother or father today, even for five minutes.' },
        { ar: 'اسأل قريب عن حاله، مش رسالة جماعية.', en: 'Ask a relative how they are, one to one, not in a group message.' },
        { ar: 'افطر مع أهلك على نفس السفرة، والموبايل بعيد.', en: 'Break your fast at the same table as your family, phone away.' },
        { ar: 'اعمل حاجة صغيرة للي معاك في البيت من غير ما يطلب.', en: 'Do one small thing for someone at home before they ask.' },
        { ar: 'العب مع ولادك ربع ساعة بتركيز كامل.', en: 'Play with your children for a quarter of an hour, fully present.' },
        { ar: 'زور قريب أو صاحب مريض، أو كلم كبير في العيلة.', en: 'Visit a sick relative or friend, or call the eldest in the family.' },
        { ar: 'صالح حد بينك وبينه حاجة، ولو برسالة قصيرة.', en: 'Make peace with someone you have drifted from, even in a short message.' },
        { ar: 'ساعد في شغل البيت من غير ما حد يطلب.', en: 'Help with the housework without being asked.' }
      ]
    },
    {
      id: 'health',
      ar: 'الصحة والنوم',
      en: 'Health and sleep',
      em: '✚',
      tool: { href: '/', ar: 'مواقيت الفطار والسحور', en: 'Iftar and suhoor times' },
      kw: ['نوم', 'انام', 'سهر', 'صحه', 'صحتي', 'جسمي', 'وزن', 'رياضه', 'اكل', 'سكري', 'تعب', 'طاقه', 'كسل', 'تمرين', 'مشي', 'ميه', 'مايه', 'سجاير', 'سجائر', 'شاي', 'قهوه', 'بطن'],
      kwEn: ['sleep', 'health', 'weight', 'exercise', 'gym', 'walk', 'sugar', 'food', 'eating', 'smok', 'cigarett', 'coffee', 'tired', 'energy'],
      actions: [
        { ar: 'نام قبل نص الليل.', en: 'Be asleep before midnight.' },
        { ar: 'اشرب تمن كبايات مية، وسيب كوباية جنبك.', en: 'Drink eight glasses of water, and keep one beside you.' },
        { ar: 'امشي عشرين دقيقة بعد الفطار.', en: 'Walk for twenty minutes after iftar.' },
        { ar: 'قلل سكر المشروب واحد.', en: 'Cut the sugar in one drink.' },
        { ar: 'كل بالراحة، وقوم من السفرة قبل الشبع.', en: 'Eat slowly, and leave the table before you are full.' },
        { ar: 'نام عشرين دقيقة قيلولة بدل ما تفتح الموبايل.', en: 'Take a twenty-minute nap instead of opening your phone.' },
        { ar: 'اعمل تمرين عشر دقايق في البيت، ولو مشي على السلم.', en: 'Do ten minutes of movement at home, even walking the stairs.' },
        { ar: 'اكتب حاجة واحدة في جسمك بتتعبك، وقرر خطوة صغيرة ليها.', en: 'Write one thing in your body that bothers you, and pick one small step for it.' }
      ]
    },
    {
      id: 'deen',
      ar: 'القرب من ربنا',
      en: 'Closeness to God',
      em: '✿',
      tool: { href: '/adhkar/', ar: 'أذكار الصباح والمساء', en: 'Morning and evening adhkar' },
      kw: ['ربنا', 'الله', 'دين', 'ايمان', 'تقوي', 'تقوى', 'صالح', 'التزام', 'طاعه', 'متقرب', 'التقرب', 'اقترب', 'توبه', 'ذنوب', 'ذنب', 'استغفار', 'دعاء', 'ادعي', 'استقامه', 'روحاني', 'هدايه'],
      kwEn: ['god', 'allah', 'faith', 'iman', 'closer', 'closeness', 'dua', 'repent', 'sin', 'spiritual', 'religio', 'righteous'],
      actions: [
        { ar: 'اقعد خمس دقايق بعد الفجر أو قبل النوم، من غير موبايل، وادعي ربنا بكلامك انت.', en: 'Sit for five minutes after Fajr or before sleep, no phone, and talk to God in your own words.' },
        { ar: 'استغفر مية مرة وانت ماشي أو سايق.', en: 'Say istighfar a hundred times while walking or driving.' },
        { ar: 'ادعي لنفسك ولحد بتحبه دعوة واحدة، وانت حاضر بقلبك.', en: 'Make one dua for yourself and one for someone you love, with your heart present.' },
        { ar: 'اقرا آية واحدة بس، وافهم معناها، وردّدها في يومك.', en: 'Read one ayah only, understand it, and repeat it through your day.' },
        { ar: 'بالليل اسأل نفسك سؤال واحد: إيه اللي عملته النهاردة قرّبني؟', en: 'At night ask yourself one question: what did I do today that brought me closer?' },
        { ar: 'سيب ذنب واحد صغير النهاردة، ومتقربلوش خالص.', en: 'Leave one small sin today, and do not go near it.' },
        { ar: 'اشكر ربنا على تلات حاجات حصلت لك النهاردة، ولو صغيرة.', en: 'Thank God for three things that happened today, even small ones.' },
        { ar: 'صلي ركعتين لوحدك في نص اليوم، مش في وقت الفرض.', en: 'Pray two rak‘as on your own in the middle of the day, outside the fard times.' }
      ]
    },
    {
      id: 'money',
      ar: 'الصدقة والمال',
      en: 'Giving and money',
      em: '❖',
      tool: { href: '/qada/', ar: 'قضاء الصيام: خطة تخلص أيام القضاء', en: 'Missed fasts: a plan to make them up' },
      kw: ['فلوس', 'مصاريف', 'صدقه', 'زكاه', 'اسراف', 'ميزانيه', 'قرض', 'دين', 'بخل', 'ادخر', 'توفير', 'مشتريات', 'صرف', 'راتب', 'جنيه'],
      kwEn: ['money', 'spend', 'spending', 'charity', 'sadaqa', 'zakat', 'budget', 'debt', 'saving', 'save', 'buying'],
      actions: [
        { ar: 'صدّق النهاردة بحاجة صغيرة، ولو خمسة جنيه.', en: 'Give something small today, even five pounds.' },
        { ar: 'حط مبلغ في علبة للصدقة، وزوّده كل يوم.', en: 'Put an amount in a charity box, and add to it every day.' },
        { ar: 'ادّي حد محتاج حاجة من غير ما حد يشوف.', en: 'Give something to someone in need with no one watching.' },
        { ar: 'راجع مصاريفك، وامنع اشتراك مش بتستخدمه.', en: 'Go through your spending and cancel one subscription you do not use.' },
        { ar: 'اشتري حاجة ناقصة في البيت بدل حاجة لنفسك.', en: 'Buy something the house needs instead of something for yourself.' },
        { ar: 'صدّق بسر، ومتقولش لحد.', en: 'Give in secret, and tell no one.' },
        { ar: 'وزّع مية أو تمر على الصايمين قبل المغرب.', en: 'Hand out water or dates to people fasting before maghrib.' },
        { ar: 'اكتب تلات بنود بفلوسك بتروح فين، وقرر تقلل واحد.', en: 'Write the three places your money goes, and decide to cut one.' }
      ]
    }
  ];

  var THEME_BY_ID = {};
  THEMES.forEach(function (t) { THEME_BY_ID[t.id] = t; });

  /* ---------- قراءة كلام الزائر ---------- */

  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .toLowerCase();
  }

  // كل كلمة في كلام الزائر بنجربها هي، ومن غير حروف الجر وال التعريف اللي بتتزقّ في أولها.
  function stemsOf(word) {
    var out = [word];
    var w = word;
    if (w.length > 4 && /^(وال|بال|كال|فال|لل)/.test(w)) w = w.slice(3);
    else if (w.length > 3 && /^(ال)/.test(w)) w = w.slice(2);
    out.push(w);
    if (w.length > 3 && /^[وفبلك]/.test(w)) out.push(w.slice(1));
    if (w.length > 4 && /^[وفبلك]ال/.test(w)) out.push(w.slice(3));
    return out;
  }

  // بيرجّع المحاور اللي لقاها في الكلام، الأعلى أول.
  function detect(text, lang) {
    var t = norm(text);
    if (!t.trim()) return [];
    var tokens = t.split(/[^a-z\u0600-\u06FF0-9]+/).filter(Boolean);
    var scored = [];
    THEMES.forEach(function (theme) {
      var words = lang === 'en' ? theme.kwEn : theme.kw;
      var hits = 0;
      words.forEach(function (kw) {
        var k = norm(kw);
        for (var i = 0; i < tokens.length; i++) {
          var stems = stemsOf(tokens[i]);
          for (var j = 0; j < stems.length; j++) {
            if (stems[j].indexOf(k) === 0) { hits++; return; }
          }
        }
      });
      if (hits > 0) scored.push({ id: theme.id, hits: hits });
    });
    scored.sort(function (a, b) { return b.hits - a.hits; });
    return scored;
  }

  /* ---------- الخطة ---------- */

  var KIND_TEXT = {
    start: {
      ar: 'اكتب نيتك بكلامك في ورقة أو في نوتة التليفون، وعلّقها في مكان تشوفه كل يوم. النهاردة مش مطلوب منك غير إنك تبدأ.',
      en: 'Write your intention in your own words on paper or in your phone notes, and put it where you will see it every day. Today you only have to start.'
    },
    review: {
      ar: 'مراجعة الأسبوع: إيه اللي عملته فعلًا؟ إيه اللي فاتك وليه؟ واختار حاجة واحدة تثبت عليها الأسبوع الجاي.',
      en: 'Week review: what did you actually do? What did you miss, and why? Pick one thing to hold on to next week.'
    },
    last29: {
      ar: 'العشر الأواخر: قلل الكلام والشغل الزايد، وزوّد الدعاء والقرآن. ارجع لخطتك واختار أقوى خطوتين فيهم.',
      en: 'The last ten nights: less noise, more dua and Quran. Look back at your plan and keep the two steps that worked best.'
    },
    finishA: {
      ar: 'قربت تخلص: ارجع للي كتبته في الأول، وشوف إيه اللي اتغير فعلًا. اختار حاجة واحدة تكمل عليها بعد الـ٣٠ يوم.',
      en: 'Nearly done: go back to what you wrote on day one and see what actually changed. Pick one thing to carry past the 30 days.'
    },
    finishB: {
      ar: 'آخر يوم في الخطة: اكتب خطوة واحدة بس هتفضل تعملها، وحدد مين هيسألك عنها.',
      en: 'The last day of the plan: write one step you will keep doing, and who will ask you about it.'
    },
    last30: {
      ar: 'آخر يوم في رمضان: اكتب خطوة واحدة بس هتفضل تعملها بعد رمضان، وحدد مين هيسألك عنها.',
      en: 'The last day of Ramadan: write one step you will keep afterwards, and who will ask you about it.'
    }
  };

  var PASS_TEXT = {
    1: { ar: 'المرة دي زوّد المقدار شوية.', en: 'This time, a little more than last time.' },
    2: { ar: 'خليها عادة: نفس الحاجة، من غير ما تفكر.', en: 'Make it a habit: the same thing, without thinking about it.' }
  };

  var PASS_LABEL = {
    1: { ar: 'كمّل اللي بدأته', en: 'Build on it' },
    2: { ar: 'ثبّتها', en: 'Make it a habit' }
  };

  function civil(iso) {
    var p = String(iso).split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2], 12);
  }

  function schedule() {
    var out = [];
    for (var n = 1; n <= 30; n++) {
      var kind = 'action';
      if (n === 1) kind = 'start';
      else if (n === 7 || n === 14 || n === 21 || n === 28) kind = 'review';
      else if (n === 29) kind = 'last29';
      else if (n === 30) kind = 'last30';
      out.push({ n: n, kind: kind });
    }
    return out;
  }

  /* opts = { themeIds: ['salah', ...] } — بيرجّع ٣٠ يوم من ١ رمضان (تقديري). */
  function build(opts) {
    opts = opts || {};
    var ids = (opts.themeIds || []).filter(function (id) { return !!THEME_BY_ID[id]; }).slice(0, 3);
    var mode = opts.mode === 'now' ? 'now' : 'ramadan';
    var startMs = opts.startMs || (mode === 'now' ? todayNoon() : civil(RAMADAN.start));
    var pointer = {};
    ids.forEach(function (id) { pointer[id] = 0; });
    var turn = 0;
    var days = [];

    schedule().forEach(function (slot) {
      var ms = startMs + (slot.n - 1) * DAY;
      var day = {
        n: slot.n,
        kind: slot.kind,
        ms: ms,
        hijri: mode === 'now'
          ? (slot.n === 30 ? { ar: 'آخر يوم', en: 'Last day' } : { ar: 'يوم ' + arNum(slot.n), en: 'Day ' + slot.n })
          : (slot.n === 30 ? { ar: 'آخر يوم في رمضان', en: 'Last day of Ramadan' } : { ar: arNum(slot.n) + ' رمضان', en: arNum(slot.n) + ' Ramadan' })
      };

      if (slot.kind === 'action' && ids.length) {
        var id = ids[turn % ids.length];
        var theme = THEME_BY_ID[id];
        var idx = pointer[id];
        var pass = Math.floor(idx / theme.actions.length);
        var action = theme.actions[idx % theme.actions.length];
        pointer[id] = idx + 1;
        turn++;
        day.themeId = id;
        day.theme = { ar: theme.ar, en: theme.en };
        day.text = action;
        day.pass = pass > 2 ? 2 : pass;
        day.tool = theme.tool;
      } else {
        var key = slot.kind;
        if (mode === 'now' && key === 'last29') key = 'finishA';
        if (mode === 'now' && key === 'last30') key = 'finishB';
        day.text = KIND_TEXT[key];
        if (slot.kind === 'action') day.kind = 'start'; // مفيش محاور مختارة
      }
      days.push(day);
    });

    return {
      mode: mode,
      ramadanYear: RAMADAN.year,
      startMs: startMs,
      estimated: RAMADAN.estimated,
      themeIds: ids,
      actionDays: days.filter(function (d) { return d.kind === 'action'; }).length,
      days: days
    };
  }

  function todayNoon() {
    var n = new Date();
    return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() + 1, 12);
  }

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }

  // كام يوم باقي على ١ رمضان من تاريخ معين (باليوم، مش بالساعة).
  function daysUntil(nowMs, startMs) {
    var a = new Date(nowMs), b = new Date(startMs || civil(RAMADAN.start));
    var aUTC = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var bUTC = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
    return Math.round((bUTC - aUTC) / DAY);
  }

  global.KhottaPlan = {
    DAY: DAY,
    RAMADAN: RAMADAN,
    THEMES: THEMES,
    THEME_BY_ID: THEME_BY_ID,
    PASS_LABEL: PASS_LABEL,
    PASS_TEXT: PASS_TEXT,
    detect: detect,
    build: build,
    civil: civil,
    arNum: arNum,
    daysUntil: daysUntil
  };
})(window);
