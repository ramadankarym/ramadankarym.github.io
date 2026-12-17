/* الابتهالات — قايمة مختارة من أرشيف إذاعة القرآن الكريم (misrquran.gov.eg).
   الصوت بيتشغّل من عندهم مباشرة (HLS)، مفيش أي ملف صوتي مستضاف عندنا.
   القايمة محفوظة في الملف نفسه (مختارة يدويًا)، وبنطلب لينك البث وقت التشغيل بس.
   تلات أقسام: ابتهالات / رمضان / تواشيح ومدائح. كل عنصر متأكد إنه بصوت المبتهل
   المكتوب جنبه في الأرشيف نفسه، مش من عنوان شبهه. */
(function () {
  'use strict';

  var DATA = [
  {
    "id": "83224ad1-9e47-4d87-9b4e-f8fc0ed75a21",
    "ref": "8745894",
    "title": "يارب وحد شملنا",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 164
  },
  {
    "id": "6f08064d-f800-4e7f-b981-c33149596b84",
    "ref": "8745897",
    "title": "مجيب السائلين حملت ذنبي",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 169
  },
  {
    "id": "4313aafe-cc03-40cb-a8ea-c86bee88855d",
    "ref": "8745901",
    "title": "أنت الحمى والأمان",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 160
  },
  {
    "id": "00538ae1-f426-4040-b34b-75be69bc9617",
    "ref": "8745902",
    "title": "مجيري أنت يارب",
    "reciter": "المبتهل سيد النقشبندي",
    "dur": 177
  },
  {
    "id": "89373355-8791-442c-b0c5-081667d32912",
    "ref": "8975413",
    "title": "ابتهال قطرة من نداك",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 163
  },
  {
    "id": "116b96a2-36b2-4580-b2d9-efab7366f634",
    "ref": "8975412",
    "title": "ابتهال يا بارئ الكون في عز وتمكين",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 170
  },
  {
    "id": "0646a412-6365-416e-9340-dc9f79d0c0e6",
    "ref": "8975407",
    "title": "ابتهال في هدأة الليل",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 174
  },
  {
    "id": "ad684bf3-7235-4d96-8834-9c7b9e527358",
    "ref": "8975405",
    "title": "ابتهال لك اللهم يا رحمن يا منان أسلمنا",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 175
  },
  {
    "id": "68a4bd38-9119-4a25-885c-5ff6b9ba48ab",
    "ref": "8975528",
    "title": "ولي في موقف العشاق سر",
    "reciter": "طه الفشني",
    "dur": 167
  },
  {
    "id": "ef9c83c1-1dda-47aa-b95f-bbd12f75cfe7",
    "ref": "8216365",
    "title": "في وداع رمضان",
    "reciter": "طه الفشني",
    "dur": 163
  },
  {
    "id": "ff366567-f495-4221-af8b-8ebec91eb97c",
    "ref": "8216367",
    "title": "يا رسول الله",
    "reciter": "طه الفشني",
    "dur": 178
  },
  {
    "id": "85bcbeb3-a18c-483a-95de-863fcca78732",
    "ref": "8216366",
    "title": "القول فيك معطر الكلمات",
    "reciter": "طه الفشني",
    "dur": 139
  },
  {
    "id": "522b20b3-be9a-4eaa-9bc3-66dafa4f3762",
    "ref": "9068438",
    "title": "تسابيح",
    "reciter": "المبتهل محمد عمران",
    "dur": 146
  },
  {
    "id": "fe1b5a0e-82a8-4255-b06a-1ce8889649e8",
    "ref": "9068436",
    "title": "طه صلاة الله مني سرمدا",
    "reciter": "المبتهل محمد عمران",
    "dur": 141
  },
  {
    "id": "905ed584-f3ca-4a1f-84d2-7a1c487d25e5",
    "ref": "9068441",
    "title": "سبحان من عنت الوجوه لوجهه",
    "reciter": "المبتهل محمد عمران",
    "dur": 191
  },
  {
    "id": "bdcd07c6-d76a-44fa-8ce1-f81d23b1430b",
    "ref": "9068439",
    "title": "أسلمت وجهي للذي أحياني",
    "reciter": "المبتهل محمد عمران",
    "dur": 191
  },
  {"id": "14b57cdf-3e37-4355-9ddd-044763a3ef9a", "ref": "8975453", "title": "أكرمنا في المعاش والمعاد", "reciter": "المبتهل نصر الدين طوبار", "dur": 832},
  {"id": "1c006068-9050-49f7-aa20-0ce71752088a", "ref": "8975450", "title": "جل المنادي", "reciter": "المبتهل نصر الدين طوبار", "dur": 754},
  {"id": "db9c6f58-45e3-43f6-9326-0f26747e8243", "ref": "8975449", "title": "يا رسول الله ياسندي", "reciter": "المبتهل نصر الدين طوبار", "dur": 578},
  {"id": "851c04c0-2955-48dd-941c-a40dd8f1a092", "ref": "8975446", "title": "يامن يراني في علاه", "reciter": "المبتهل نصر الدين طوبار", "dur": 463},
  {"id": "9481e3e7-3d78-48fb-b719-ab4cd0724071", "ref": "8975435", "title": "هو الله رب الوجود", "reciter": "المبتهل نصر الدين طوبار", "dur": 285},
  {"id": "a8c5529a-ee62-4d6e-abb9-ef3572b4d833", "ref": "8975426", "title": "بك نستعين ونحتمي", "reciter": "المبتهل نصر الدين طوبار", "dur": 284},
  {"id": "607c72e7-db8b-4762-8235-3a5a808b67d2", "ref": "8975414", "title": "إلهي دموع العين جارية", "reciter": "المبتهل نصر الدين طوبار", "dur": 202},
  {"id": "ce2147ed-0f0b-4467-b447-a0c1a03fec96", "ref": "8745938", "title": "اللهم خذ بيدنا في الأمور كلها", "reciter": "المبتهل سيد النقشبندي", "dur": 688},
  {"id": "90bf9eb5-3cd1-4ee6-892a-a81a82f9113c", "ref": "8745936", "title": "النفس تشكو ومن يدرى بما فيها سواك", "reciter": "المبتهل سيد النقشبندي", "dur": 244},
  {"id": "071008bd-8f18-442f-9c18-b22a42397cc9", "ref": "8745930", "title": "يا إله العالمين نجني مما أخاف", "reciter": "المبتهل سيد النقشبندي", "dur": 230},
  {"id": "d8c883d6-d7ac-46b5-ac78-df800ca87861", "ref": "8745931", "title": "إلهي دموع العين جارية", "reciter": "المبتهل سيد النقشبندي", "dur": 223},
  {"id": "922006ba-427b-4f4c-b5ed-7763ac07e5f7", "ref": "8745906", "title": "يا رسول الله", "reciter": "المبتهل سيد النقشبندي", "dur": 222},
  {"id": "9380fa6e-3d1d-474c-8e3d-9f673fb5e07f", "ref": "8745927", "title": "يا راحم الأكوان يا رحمانها", "reciter": "المبتهل سيد النقشبندي", "dur": 215},
  {"id": "df27fd8f-e0d1-4532-834b-088827821ed7", "ref": "8745925", "title": "يا إلهي لبيك", "reciter": "المبتهل سيد النقشبندي", "dur": 202},
  {"id": "bec534c2-ccba-450e-bf60-80c52056c89f", "ref": "8745900", "title": "الجيش حول رسول الله (عن فتح مكة)", "reciter": "المبتهل سيد النقشبندي", "dur": 189},
  {"id": "d76a8ca6-071f-4253-a3b4-d6be50404740", "ref": "9581961", "title": "يارب مالى فى الوجود سواك", "reciter": "المبتهل محمد الهلباوي", "dur": 347},
  {"id": "0dc00270-5fba-41ce-99f6-27b84a3ebb70", "ref": "9581957", "title": "هو الله الذى لا اله الا هو", "reciter": "المبتهل محمد الهلباوي", "dur": 284},
  {"id": "23756fb3-6dcd-4d96-9f37-b3e2aa50f763", "ref": "9581958", "title": "وجهت وجهى إلى الرحمن", "reciter": "المبتهل محمد الهلباوي", "dur": 273},
  {"id": "bd0148de-3969-42e8-9283-3033bb2424c8", "ref": "9581952", "title": "يا مالك الملك", "reciter": "المبتهل محمد الهلباوي", "dur": 256},
  {"id": "853f6308-f0e1-48d9-9f77-b5d9c601ead9", "ref": "9581959", "title": "تبارك الله ربى شأنه الكرم", "reciter": "المبتهل محمد الهلباوي", "dur": 287},
  {"id": "e5ca28de-be20-4c32-b176-8cf3d374ff3a", "ref": "9560113", "title": "رسول الله ما ضل عن وحي الإله وما غوى", "reciter": "المبتهل إسماعيل السمكري", "dur": 302},
  {"id": "cbd5fcc1-cbb3-436c-8d04-13a9e91074fe", "ref": "9560110", "title": "إلهي كن لي على طول المدى", "reciter": "المبتهل إسماعيل السمكري", "dur": 262},
  {"id": "db78d9df-476f-4264-a045-9661d2072f25", "ref": "9560107", "title": "سبحانك لا نعصى ثناء عليك", "reciter": "المبتهل إسماعيل السمكري", "dur": 191},
  {"id": "002bd22f-8509-4f0e-b380-f570485d254a", "ref": "9560104", "title": "بشرى لنا نلنا المنى", "reciter": "المبتهل إسماعيل السمكري", "dur": 189},
  {"id": "c6537f8b-ac5a-42db-998d-f26f00ebda59", "ref": "9866624", "title": "عفوك ورضاك يارب", "reciter": "المبتهل حسن قاسم", "dur": 763},
  {"id": "ee261e28-a5a3-4577-a599-f0ab2b52ba6c", "ref": "9866622", "title": "يا رب يا حي يا معبود يا صمد", "reciter": "المبتهل حسن قاسم", "dur": 489},
  {"id": "fceee624-37b5-4b82-a300-fffad428b0d2", "ref": "9866620", "title": "دعا الداعي جموع المسلمينا", "reciter": "المبتهل حسن قاسم", "dur": 384},
  {"id": "0e5d121a-dbd4-4e92-a254-3c67d2686e2c", "ref": "9866612", "title": "يا طالبا عفو الإله", "reciter": "المبتهل حسن قاسم", "dur": 271},
  {"id": "47a71209-2a94-4a91-b403-5b0c14a49c45", "ref": "9866610", "title": "إلى الرحمن تبتهل القلوب", "reciter": "المبتهل حسن قاسم", "dur": 269},
  {"id": "8b302886-fd74-4601-bb71-7fa3952cb590", "ref": "8975537", "title": "إلى نوره سبحانه أتوسل", "reciter": "طه الفشني", "dur": 476},
  {"id": "086a87f3-7b88-4d36-8048-de4458bf98b6", "ref": "8216376", "title": "حب الحسين وسيلة السعداء", "reciter": "طه الفشني", "dur": 446},
  {"id": "14646a16-8d56-45de-adb1-fb9f712713ba", "ref": "8216372", "title": "أرفع إلى الذات الإلهية أطيب الحمد", "reciter": "طه الفشني", "dur": 407},
  {"id": "334c76df-8857-49bc-8913-48c42b183a78", "ref": "8216370", "title": "وصف الرسول الكريم", "reciter": "طه الفشني", "dur": 308},
  {"id": "22004fcf-e50b-40a0-8c8b-3600f42ccfcf", "ref": "8216369", "title": "تعالى الله أولاك المعالي", "reciter": "طه الفشني", "dur": 232},
  {"id": "7b4b10e2-db4d-4cf0-b2f1-f7e1427074eb", "ref": "9068463", "title": "إلهي إن يكن ذنبي عظيما", "reciter": "المبتهل محمد عمران", "dur": 795},
  {"id": "1d5a4647-4bc8-4010-913e-5f387169a07f", "ref": "9068457", "title": "قصدت باب الرجا", "reciter": "المبتهل محمد عمران", "dur": 379},
  {"id": "3eac9c9c-32ce-43a5-abc6-7492edc1d174", "ref": "9068456", "title": "داع من الله نادى باسمه فينا", "reciter": "المبتهل محمد عمران", "dur": 324},
  {"id": "7afc3fe9-0494-4341-a947-6b993ad09baa", "ref": "9068453", "title": "من ذا الذي يحيـي العباد سواه", "reciter": "المبتهل محمد عمران", "dur": 309},
  {"id": "383f0736-75a5-40e4-9ee2-ad6a9537b396", "ref": "9068447", "title": "يا أيها المختار", "reciter": "المبتهل محمد عمران", "dur": 288},
  {"id": "10f4a5b6-9c79-4552-a2b8-8804a1368a41", "ref": "9068443", "title": "فكم لله من لطف خفي", "reciter": "المبتهل محمد عمران", "dur": 262},
  {"id": "806cbc40-247e-4080-9f30-cee4bd3b8cf1", "ref": "9866649", "title": "اللهم اغفر ذنوبنا", "reciter": "المبتهل عبد الرحيم دويدار", "dur": 594},
  {"id": "fcc25387-8ef1-491f-933d-2f6f0149193d", "ref": "9866648", "title": "أناجى إلهى وحده", "reciter": "المبتهل عبد الرحيم دويدار", "dur": 272},
  {"id": "425fcf9f-df35-40f0-bc93-bfa2a95ab698", "ref": "9866644", "title": "قالوا تحب محمداً فأجبتهم إنى بحب محمداً اتعبد", "reciter": "المبتهل عبد الرحيم دويدار", "dur": 242},
  {"id": "9ab070bb-1564-4b25-94ee-c41b545fbdea", "ref": "9415651", "title": "اللهم يا واسع الفضل والعطاء", "reciter": "المبتهل محمد الطوخي", "dur": 337},
  {"id": "3626b107-e58d-42e4-bd87-1d134b1675ae", "ref": "9415627", "title": "يا واهب النعم يا واسع الكرم", "reciter": "المبتهل محمد الطوخي", "dur": 311},
  {"id": "6afce7e5-d9ae-4d6b-a2bf-22402e96ab39", "ref": "9415635", "title": "أستعين بك يا الله على بلائي", "reciter": "المبتهل محمد الطوخي", "dur": 283},
  {"id": "a9544b10-a87c-45b7-a9a4-9324ba499f0e", "ref": "9908795", "title": "يا سيد الكونين", "reciter": "المبتهل علي الحسيني", "dur": 452},
  {"id": "a853f38d-7345-4c6c-bea8-c2b37e280d75", "ref": "9908790", "title": "يا نفس صبرا حسبي الله", "reciter": "المبتهل علي الحسيني", "dur": 353},
  {"id": "45ae5ebf-0cf2-4790-924c-9a3e25d76a92", "ref": "9908788", "title": "سبحان من خلق العباد وصور", "reciter": "المبتهل علي الحسيني", "dur": 268},
  {"id": "206cc91b-5533-4b00-918d-b40fca5d90fa", "ref": "9559879", "title": "أصبحت ضيف الله", "reciter": "المبتهل إبراهيم السيد راشد", "dur": 280},
  {"id": "0b042019-ae01-4eec-81c1-7ce2f72f2fb0", "ref": "9559878", "title": "بذكر الله تنشرح الصدور", "reciter": "المبتهل إبراهيم السيد راشد", "dur": 256},
  {"id": "12481821-b8e5-4cd5-b316-1d33805464af", "ref": "11505910", "title": "سبحت في الآصال والأسحار", "reciter": "المبتهل محمد علي جابين", "dur": 241},
  {"id": "5a186415-8e96-4be4-a73c-378d592af0f1", "ref": "11505902", "title": "سيدي يا رسول الله", "reciter": "المبتهل محمد علي جابين", "dur": 229},
  {"id": "f309e5aa-6bad-4744-9a16-3d80fa2e48e0", "ref": "8216459", "title": "نور على الدنيا أضاء", "reciter": "المبتهل عبد السميع بيومي", "dur": 895},
  {"id": "039831e1-55f3-41c0-968d-7233d11e0505", "ref": "8216458", "title": "تبارك الله فى علياء عزته", "reciter": "المبتهل عبد السميع بيومي", "dur": 818},
  {"id": "8eaba78c-b6d0-40e6-ae01-eee9102dba91", "ref": "8216457", "title": "رب السماوات العلا", "reciter": "المبتهل عبد السميع بيومي", "dur": 693},
  {"id": "27b15485-6329-47af-9cd5-0ece105a463a", "ref": "8221065", "title": "حبيبى رسول الله", "reciter": "المبتهل إبراهيم الإسكندراني", "dur": 835},
  {"id": "6df28bb1-f904-4202-82b0-0305bf0135d2", "ref": "8221053", "title": "تركت الناس كلهم ورائى وجئت إليك", "reciter": "المبتهل إبراهيم الإسكندراني", "dur": 275},
  {"id": "3667b2f7-596b-4905-bc54-c4f5cc317499", "ref": "9908857", "title": "من وحد العرب من بعد فرقتهم", "reciter": "المبتهل أحمد عبد الفتاح البشتيلي", "dur": 531},
  {"id": "5bf04865-eec2-4f82-b11b-996b7bbf741c", "ref": "9908855", "title": "وجهت وجهي في زيارة مكة", "reciter": "المبتهل أحمد عبد الفتاح البشتيلي", "dur": 257},
  {"id": "d4938835-7e31-4b17-8804-626cfc4fc5e4", "ref": "9523946", "title": "يا من تسامعت القلوب نداه", "reciter": "المبتهل عبد التواب البساتيني", "dur": 753},
  {"id": "a7a38eb5-e5ea-4e91-9ad9-6ab36366ab24", "ref": "9523934", "title": "هو الذى خلق الأشياء من عدم", "reciter": "المبتهل عبد التواب البساتيني", "dur": 288},
  {"id": "ea2e8d0f-cb46-4bc3-9a0e-ee372cb40c92", "ref": "9619013", "title": "يا من عليه مدى الأيام مُعتمَدي", "reciter": "المبتهل أحمد أبو زيد", "dur": 458},
  {"id": "c4bca6d0-482a-43f7-a792-86abad263bdc", "ref": "9619010", "title": "كلُّ القُلوب إلى الحبيبِ تَمِيلُ", "reciter": "المبتهل أحمد أبو زيد", "dur": 211},
  {"id": "e5a5093f-83fe-4c8e-9143-7ddff7838fe4", "ref": "9866684", "title": "قصدتك يا إله العرش", "reciter": "المبتهل علي الزاوي", "dur": 361},
  {"id": "9745f91d-7e55-4575-aad8-1a97a42e3f50", "ref": "9866683", "title": "يا خالق الخلق", "reciter": "المبتهل علي الزاوي", "dur": 248},
  {"id": "dd22e8d8-81bf-444b-815d-8fa18e9df90b", "ref": "9581906", "title": "يا نبياً سمت بك العلياء وأضاءت بنورك الظلماء", "reciter": "كامل يوسف البهتيمي", "dur": 481},
  {"id": "a9897bbb-32ff-4dbf-90a1-1e81e331cfaa", "ref": "9581905", "title": "يا راحلينَ إلى منىً بقيادي", "reciter": "كامل يوسف البهتيمي", "dur": 461},
  {"id": "df3d2891-918c-4988-a3b9-cb615afe1dd8", "ref": "9581903", "title": "أهواك يا كعبة الأنوار", "reciter": "كامل يوسف البهتيمي", "dur": 403},
  {"id": "c41a1dd3-d7fc-41b4-b28a-11104da34cbf", "ref": "9559963", "title": "يا من يراني في علاه ولا أراه", "reciter": "المبتهل سيد محمد حسن", "dur": 207},
  {"id": "4f496438-b18d-48f6-9296-7682cc3b7038", "ref": "9908745", "title": "طاب الرجاء بهجرة المختار", "reciter": "المبتهل فوزي عبد الغفار", "dur": 511},
  {"id": "7b1ef8b0-cf41-4e99-9aa5-51342ec1f367", "ref": "9908742", "title": "ادعوك ربى الصفح عن اخطائى", "reciter": "المبتهل فوزي عبد الغفار", "dur": 262},
  {"id": "f682ac7b-d4ec-4aec-838e-92a87071dcca", "ref": "9971099", "title": "نور الإله أتى مع العدنان", "reciter": "المبتهل سعيد هزاع", "dur": 653},
  {"id": "118beb7c-a223-48d6-a28b-0c2194eadc34", "ref": "9971100", "title": "عبد أتاك يريد منك هداية", "reciter": "المبتهل سعيد هزاع", "dur": 608},
  {"id": "bec38e5f-642f-482a-998d-d6f8b349c3f2", "ref": "9908888", "title": "عطرٌ يفوح بسيرة العدنان", "reciter": "المبتهل أحمد عطية بري", "dur": 752},
  {"id": "82a1e7dd-628e-4b74-820e-f00f65024150", "ref": "9908886", "title": "غنت طيور النور للعدنان", "reciter": "المبتهل أحمد عطية بري", "dur": 208},
  {"id": "f8a10e9a-c167-4c21-a156-5cd62928aa85", "ref": "9581936", "title": "يا رب صن نفسي عن الزلات", "reciter": "المبتهل أحمد الطنطاوي", "dur": 280},
  {"id": "3a4026bf-e73a-4c2d-9449-a1d767e87bf5", "ref": "9581937", "title": "الليل جاء وأسدل الأستار", "reciter": "المبتهل أحمد الطنطاوي", "dur": 218},
  {"id": "701334db-1b72-454d-9bfe-40f66b3f9506", "ref": "9559842", "title": "كلام الله أنزله سلاما", "reciter": "المبتهل ضياء الناظر", "dur": 251},
  {"id": "d9bb369f-bb3d-4d98-806c-09f7826e8a45", "ref": "9908760", "title": "إليك الأمر يرجع ياإلهى", "reciter": "المبتهل محمد المهدي شرف الدين", "dur": 294},
  {"id": "484acfb5-1ad0-485f-9b2e-429d9eefe267", "ref": "8221331", "title": "يارب كل الكون قد ناداكا", "reciter": "المبتهل محمد الحملي", "dur": 224},
  {"id": "e9a05865-567b-4cf9-861e-45b1a8ddca69", "ref": "8120058", "title": "عم أيها الساري لأشرف بقعة", "reciter": "المبتهل عبد الرازق الجندالي", "dur": 401},
  {"id": "67f203ea-7340-4707-8bbe-300428a03ca7", "ref": "9523952", "title": "يامن تراه على الولاء مشاعري", "reciter": "المبتهل كامل نوار", "dur": 640},
  {"id": "ca4f0e31-2532-45bd-afd0-046fe460f700", "ref": "9618941", "title": "يا زائر العرش إعزازاً وتمكيناً", "reciter": "المبتهل سلامة الريدي", "dur": 325},
  {"id": "65447789-c7e3-4b26-9c62-60b334df6d96", "ref": "9909231", "title": "كل القلوب إلى الحبيب تميل", "reciter": "القارئ صلاح شمس الدين", "dur": 244},
  {"id": "feb97790-b780-4b5b-ac54-3cd5fc4c4e6f", "ref": "9909221", "title": "من خالق الكون", "reciter": "المبتهل عبد اللطيف العزب وهدان", "dur": 222},
  {"id": "f078e6ab-e043-4927-a19e-a6081773bf61", "ref": "9908878", "title": "يا خير من شرُفَ الثرى بجبينه", "reciter": "المبتهل وحيد الشرقاوي", "dur": 283},
  {"id": "1b42491b-1031-48bd-bb1f-3fcaf15f9e07", "ref": "9909209", "title": "الإسراء والمعراج", "reciter": "المبتهل محمد عبد الرؤوف السوهاجي", "dur": 204},
  {"id": "9803b15a-3e8b-48e4-8344-18c1930e0e58", "ref": "9779242", "title": "سبحانك الله ربا لا شريك له", "reciter": "القارئ فؤاد العروسي", "dur": 317},
  {"id": "9fed8c36-d4e4-4690-8734-4b081d2b182b", "ref": "9866663", "title": "يارب نشهد أنك الله الذى خلق الوجود", "reciter": "المبتهل عبد الفتاح الزهيري", "dur": 558},
  {"id": "621faadb-edeb-4605-be20-56234ac787f6", "ref": "9779169", "title": "بقربك تزدهي مني الرغاب", "reciter": "المبتهل محمد عبد الهادي", "dur": 170},
  {"id": "70aacd1d-30f9-4e8a-8252-eb333b85a41d", "ref": "9779214", "title": "إلى مبدع الأكوان", "reciter": "المبتهل صلاح عمار", "dur": 338},
  {"id": "4fd95cd7-8446-482b-a9dc-8686f0696c31", "ref": "9971083", "title": "ربي دعوتك فاستجب لدعائي", "reciter": "المبتهل شعبان عبد الجيد", "dur": 239},
  {"id": "e20decd0-cf2c-4332-91e0-d37aa85a8480", "ref": "9618962", "title": "توكلت فى رزقى على الله خالقى", "reciter": "المبتهل أحمد عبد القادر", "dur": 187},
  {"id": "c99ee6c5-8850-48fa-8c3e-0f6f5a5c8a5e", "ref": "9779262", "title": "يارب هب لي المتاب حتى أتوب", "reciter": "المبتهل محمد الدعلوب", "dur": 339},
  {"id": "bc620ef5-acdb-4777-877d-3c4b45e694a4", "ref": "12359474", "title": "يا خالق الأكوان أنت إلهنا", "reciter": "المبتهل محمد عبد السلام صابر", "dur": 812},
  {"id": "e1de26a7-b628-4974-b6f7-9dbcf2b01714", "ref": "8216630", "title": "زان الوجود بمولده", "reciter": "المبتهل إبراهيم عبد الصالحين", "dur": 682},
  {"id": "209f4b83-0fa1-4046-9577-582a845bbcb2", "ref": "8216631", "title": "إلهي يا ربا عبدتك طاعة", "reciter": "المبتهل إبراهيم عبد الصالحين", "dur": 676},
  {"id": "e10575ff-9428-4a52-8327-8c641fa498b6", "ref": "9908723", "title": "هجرة المختار رمز السلام", "reciter": "المبتهل محمد عبد القادر أبو سريع", "dur": 498},
  {"id": "fe8043b0-8e56-49c2-946a-b7432ccadd9e", "ref": "9908834", "title": "مجيب السائلين", "reciter": "المبتهل ممدوح عبد الجليل", "dur": 299},
  {"id": "ad24b395-807d-4a8f-bbf8-72111400f84b", "ref": "9779194", "title": "أنت المذل لكل من عاداك", "reciter": "المبتهل حمزة الحلواني", "dur": 240},
  {"id": "5404f7c7-9660-4665-a258-23eb3b1fa5df", "ref": "9779227", "title": "الثناء على الله", "reciter": "المبتهل طلعت هواش", "dur": 284}
];

  var RAMADAN_START = DATA.length;
  DATA = DATA.concat([
  {
    "id": "6ce29417-6865-44cd-a36a-91be84bc68e5",
    "ref": "9908734",
    "title": "ابتهال رمضان أهلاً",
    "reciter": "المبتهل فوزي عبد الغفار",
    "dur": 97
  },
  {
    "id": "e9f107e1-0649-4316-9a22-52a889896d7e",
    "ref": "9908735",
    "title": "ابتهال شهر الصيام",
    "reciter": "المبتهل فوزي عبد الغفار",
    "dur": 96
  },
  {
    "id": "ac542398-cea6-4d52-8a10-7ecc334a02fa",
    "ref": "8975398",
    "title": "ابتهال أهلاً بنورك يا كريم الملتقى",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 112
  },
  {
    "id": "3091bd0e-7fcb-4adb-9e0b-9654a960fa33",
    "ref": "8975408",
    "title": "ابتهال أهلاً ومرحى بالصيام",
    "reciter": "المبتهل نصر الدين طوبار",
    "dur": 176
  },
  {
    "id": "8f9f439b-d5e8-4d88-9fab-a613fad3638b",
    "ref": "9908783",
    "title": "رمضان جئت فمرحبا رمضان",
    "reciter": "المبتهل علي الحسيني",
    "dur": 158
  },
  {
    "id": "7816e7b8-ebe3-40c7-90f6-3c726602c07b",
    "ref": "9908786",
    "title": "رمضان عاد بموكب الرحمات",
    "reciter": "المبتهل علي الحسيني",
    "dur": 217
  },
  {
    "id": "ee8865c3-1d2a-4e62-b091-4b535cb803d4",
    "ref": "9908884",
    "title": "أشرِق هلالَ النور",
    "reciter": "المبتهل أحمد عطية بري",
    "dur": 188
  },
  {
    "id": "5629402e-7a4a-45f8-ad9c-9ea7d8e1a431",
    "ref": "9909216",
    "title": "رمضان أقبلَ بالنعيم",
    "reciter": "المبتهل عبد اللطيف العزب وهدان",
    "dur": 173
  },
  {
    "id": "9c62c468-5e59-4603-957f-d63c82ff6fd7",
    "ref": "11503747",
    "title": "ابتهال رمضان أقبل",
    "reciter": "المبتهل حسام الأجاوي",
    "dur": 150
  },
  {
    "id": "149adbbf-f626-45bc-8a98-7fc5da10b979",
    "ref": "11503772",
    "title": "رمضان يومك آية",
    "reciter": "المبتهل حسام الأجاوي",
    "dur": 130
  },
  {
    "id": "12bb6b74-fbf4-4fdd-ae3c-199ad8a3ed43",
    "ref": "9971095",
    "title": "يا صائمي رمضان",
    "reciter": "المبتهل سعيد هزاع",
    "dur": 156
  },
  {
    "id": "a96dfcc4-b155-43c9-b8ea-36fc176bc5cb",
    "ref": "9909204",
    "title": "ابتهال أيها الشهر الكريم - رمضان",
    "reciter": "المبتهل محمد عبد الرؤوف السوهاجي",
    "dur": 139
  },
  {
    "id": "e6201907-bdaf-4837-8bff-136a1d00e02b",
    "ref": "8216448",
    "title": "شهر الصيام",
    "reciter": "المبتهل عبد السميع بيومي",
    "dur": 207
  },
  {
    "id": "d574d7e1-d1c9-4e49-95e9-f092fec49c3c",
    "ref": "9779223",
    "title": "الله أكبر عاد الأنس (رمضان)",
    "reciter": "المبتهل طلعت هواش",
    "dur": 209
  },
  {
    "id": "cbbdec5d-5f3c-4b7e-b835-b460cb3391b8",
    "ref": "9581939",
    "title": "رمضان",
    "reciter": "المبتهل محمد الهلباوي",
    "dur": 147
  },
  {
    "id": "3f83f323-95f1-4e68-a79f-fcf54b4a5661",
    "ref": "8975526",
    "title": "دعاء رمضان",
    "reciter": "طه الفشني",
    "dur": 66
  },
  {"id": "4f2d19c9-c93f-49ea-a085-bfa611d05670", "ref": "8745912", "title": "ختام الصوم وإخراج الزكاة", "reciter": "المبتهل سيد النقشبندي", "dur": 253},
  {"id": "2353b2db-39e7-4bc6-a2a1-e69c001b5d7a", "ref": "9068459", "title": "يا عين جودي بالدموع وودعي شهر الصيام", "reciter": "المبتهل محمد عمران", "dur": 438},
  {"id": "3e4e6300-85c7-437b-bf48-e0a5da4121de", "ref": "8745904", "title": "حيوا أناسًا زكاة الفطر تشغلهم", "reciter": "المبتهل سيد النقشبندي", "dur": 196},
  {"id": "27017a40-713d-42af-a440-44520d5d66ef", "ref": "9654233", "title": "دعاء ختم القرآن الكريم", "reciter": "الشيخ عبد الباسط عبد الصمد", "dur": 294},
  {"id": "65718782-6b90-4302-abab-8fd99526b97f", "ref": "9908774", "title": "ما أروع الشهر الفضيل بليلة", "reciter": "المبتهل علي الحسيني", "dur": 113},
  {"id": "b0ce7230-ca69-45f4-8a6e-9b38ec6f4b0c", "ref": "11503719", "title": "شعبان يمضي", "reciter": "المبتهل حسام الأجاوي", "dur": 125},
  {"id": "d231de91-1e33-4f09-981b-affd8ef7ccab", "ref": "11503739", "title": "نصر العاشر من رمضان", "reciter": "المبتهل حسام الأجاوي", "dur": 145},
  {"id": "437ffead-4acf-44bc-a7ca-142b9bde1b38", "ref": "11503796", "title": "رمضان غاب النور حين تركتنا", "reciter": "المبتهل حسام الأجاوي", "dur": 158},
  {"id": "ae699df8-ea4e-45ed-8924-872542bbb5a8", "ref": "11503753", "title": "رمضان وداع الشهر", "reciter": "المبتهل حسام الأجاوي", "dur": 243},
  {"id": "45918b60-1243-46ad-b4af-4de8396e176c", "ref": "9908853", "title": "رمضان نجم بالهداية سارٍ", "reciter": "المبتهل أحمد عبد الفتاح البشتيلي", "dur": 212},
  {"id": "b39a63cb-ef95-454f-ba55-fc9684c610bf", "ref": "9908856", "title": "يا ليلة القدر طوفي ملء دنيانا", "reciter": "المبتهل أحمد عبد الفتاح البشتيلي", "dur": 256},
  {"id": "e4b6093e-3909-4a16-8e32-f211dc7b04a6", "ref": "9909211", "title": "ليلة القدر", "reciter": "المبتهل محمد عبد الرؤوف السوهاجي", "dur": 184},
  {"id": "adfa1667-b58b-4d1d-91d1-61ce679eac68", "ref": "8216625", "title": "رمضان أقبل والنفوس تبشرت", "reciter": "المبتهل إبراهيم عبد الصالحين", "dur": 284},
  {"id": "fabf33e0-1ebb-4c37-a48a-ed53ee6f3ae9", "ref": "9523941", "title": "الشهر عاد بموكب الأنوار (رمضان)", "reciter": "المبتهل عبد التواب البساتيني", "dur": 576},
  {"id": "2e462dd0-067b-4b98-87e0-9c4ada447b1e", "ref": "9559966", "title": "رمضان شهر عليه من الهداية نور", "reciter": "المبتهل سيد محمد حسن", "dur": 469},
  {"id": "70bd7019-c184-45a3-a74c-5bc1504be5b5", "ref": "9908889", "title": "رمضان مهلا إنني أهواك", "reciter": "المبتهل أحمد عطية بري", "dur": 747},
  {"id": "acc87279-9e8e-4bc9-8d01-3e62d9d7fa0b", "ref": "9866609", "title": "أقبلت بالبشر يا ليلة القرآن", "reciter": "المبتهل حسن قاسم", "dur": 220},
  {"id": "ebf698ec-c032-4bd0-b53b-6afad89ae58d", "ref": "8216446", "title": "شهر يفوق على الشهور", "reciter": "المبتهل عبد السميع بيومي", "dur": 179},
  {"id": "78fcbdea-ad1e-44a5-b954-9329a2f4634f", "ref": "9908736", "title": "شهر عليه من الإجلال", "reciter": "المبتهل فوزي عبد الغفار", "dur": 107},
  {"id": "e7398b44-6c01-4af4-a77e-a43ab1a86049", "ref": "9866625", "title": "ليلة القدر أنت كل التمنى", "reciter": "المبتهل حسن قاسم", "dur": 766},
  {"id": "b9355202-3664-451a-b986-18fda9869f95", "ref": "11503794", "title": "الله أكبر في السما تتعالى (العيد)", "reciter": "المبتهل حسام الأجاوي", "dur": 168},
  {"id": "c71f6ca1-b322-4afb-9042-38dccb1203bf", "ref": "11503780", "title": "ياعيد ياعيد الوئام", "reciter": "المبتهل حسام الأجاوي", "dur": 170},
  {"id": "8aac75c5-1802-455c-9255-d005de09a09d", "ref": "9581956", "title": "يا عيد أهلاً", "reciter": "المبتهل محمد الهلباوي", "dur": 222},
  {"id": "913180e8-2058-443d-8738-e054c5983852", "ref": "8975448", "title": "يا عيد أشرق", "reciter": "المبتهل نصر الدين طوبار", "dur": 542},
  {"id": "80a8b5c2-cef8-4541-9e00-3414e3ec93cf", "ref": "9559843", "title": "أشرقت شمس التهاني", "reciter": "المبتهل ضياء الناظر", "dur": 222}
]);

  var TAWASHIH_START = DATA.length;
  DATA = DATA.concat([
  {"id": "17632b62-3c1c-43be-802f-1a0d0c9b74f2", "ref": "8975454", "title": "يا من له فى يثرب روضات", "reciter": "المبتهل نصر الدين طوبار", "dur": 825},
  {"id": "c786ee10-c786-4173-8826-34c9e5200b5b", "ref": "8975452", "title": "يا أيها المختار", "reciter": "المبتهل نصر الدين طوبار", "dur": 822},
  {"id": "8daabb5c-da17-4d8d-acad-8b54fe670b72", "ref": "8975418", "title": "يا صاحب الأمر", "reciter": "المبتهل نصر الدين طوبار", "dur": 194},
  {"id": "5c1cfa84-d575-4373-8c76-556c3303b720", "ref": "8216383", "title": "ترنم يا شجي الطير", "reciter": "طه الفشني", "dur": 699},
  {"id": "724abb58-d2bf-4aa9-86d6-b40eec859cee", "ref": "8975543", "title": "الله زاد محمدا تعظيما", "reciter": "طه الفشني", "dur": 1099},
  {"id": "b54561cf-01f8-4de6-b0fc-07ee4b8a9e7c", "ref": "8975541", "title": "واهتز العرش طربا ومال الكرسي عجبا", "reciter": "طه الفشني", "dur": 722},
  {"id": "859e121b-cf73-4045-ab8a-a1d22c07485b", "ref": "8975539", "title": "يوم أغر وليلة غراء", "reciter": "طه الفشني", "dur": 490},
  {"id": "633d852c-4904-4ef7-92f8-e1f3cc1972cf", "ref": "8975540", "title": "ياصاح حب الحما", "reciter": "طه الفشني", "dur": 442},
  {"id": "2b913eb3-96b4-420c-9011-ba6eeee1e2c1", "ref": "8975536", "title": "يا سنا الكعبة ناداني اشتياقي", "reciter": "طه الفشني", "dur": 321},
  {"id": "1704b975-2e40-4889-be44-886fe4c43f00", "ref": "8975534", "title": "يا من يرجى حيث لا أم و لا أب", "reciter": "طه الفشني", "dur": 302},
  {"id": "26096064-6761-4522-b9e8-5e719d032875", "ref": "8975533", "title": "لي فيك يا أرض الحجاز حبيب", "reciter": "طه الفشني", "dur": 287},
  {"id": "5af6d419-ada6-4c64-a4c7-74fb0448f3d4", "ref": "8975531", "title": "إلهي إن يكن ذنبي عظيما", "reciter": "طه الفشني", "dur": 260},
  {"id": "4bcde5c5-7221-4ff0-91bc-36c999c471e8", "ref": "8975532", "title": "غردي يا أيك فالقمري صدح", "reciter": "طه الفشني", "dur": 255},
  {"id": "9b43861c-e4cd-4619-80bd-cbe11f5dbb64", "ref": "8975530", "title": "إمام المرسلين", "reciter": "طه الفشني", "dur": 218},
  {"id": "e3aeef42-6792-4e0a-9ee4-58f9cb283358", "ref": "8975529", "title": "يا يوم نصرة أحمد المختار", "reciter": "طه الفشني", "dur": 164},
  {"id": "66c1899f-c815-42b4-8971-7c4bcb0302a2", "ref": "8216423", "title": "وتركتَ مكة للمدينة رافعا علم الهداية", "reciter": "طه الفشني", "dur": 150},
  {"id": "f0d366d6-8168-4e4f-8c1e-7f4cf0af30ed", "ref": "8975527", "title": "يا شفيع الخلق", "reciter": "طه الفشني", "dur": 117},
  {"id": "ebba7ea8-9e83-4f83-a827-e0cc37060ea2", "ref": "8216371", "title": "ميلاد طه أكرم الأعياد", "reciter": "طه الفشني", "dur": 284},
  {"id": "f405f29f-7d2b-4733-8198-59df3756b602", "ref": "8975545", "title": "مالك الملك في يديك قيادي", "reciter": "طه الفشني", "dur": 1580},
  {"id": "8291049f-f84a-407d-8126-1d1098aac2b0", "ref": "8221061", "title": "فى حب المصطفى", "reciter": "المبتهل إبراهيم الإسكندراني", "dur": 874},
  {"id": "8e00928d-dc14-47a3-8e76-a41f69471f16", "ref": "8221044", "title": "لمولد أحمد في كل عام سرور", "reciter": "المبتهل إبراهيم الإسكندراني", "dur": 172},
  {"id": "10ef7156-8d02-49d9-ad06-6440ea79d604", "ref": "8221245", "title": "ميلاد طه أكرم الأعياد", "reciter": "القارئ سيد عطية ندا", "dur": 840},
  {"id": "5c96357c-f1a5-4f2b-9d07-9feb2108fbe8", "ref": "8221246", "title": "يا فرحة البيد من للخير ناداها", "reciter": "القارئ سيد عطية ندا", "dur": 780},
  {"id": "3c8312e7-f1ec-4843-9790-a572ce839144", "ref": "8221244", "title": "نسب شريف", "reciter": "القارئ سيد عطية ندا", "dur": 729},
  {"id": "d2806d6f-814d-4d1b-b352-b1f9cbb8c94f", "ref": "8221243", "title": "إلهى رجوت العون فى الازمات", "reciter": "القارئ سيد عطية ندا", "dur": 722},
  {"id": "69b7d913-0109-4b26-bdec-6678f1de71ed", "ref": "8216456", "title": "جئت بالآيات والبشرى لنا", "reciter": "المبتهل عبد السميع بيومي", "dur": 730},
  {"id": "13dd6f12-6633-4d67-a27a-908c3e0bb759", "ref": "9581908", "title": "بذكر محمد تحيا القلوب", "reciter": "كامل يوسف البهتيمي", "dur": 766},
  {"id": "5b799285-b108-4c3a-b0a4-ecf0b8b0dd1b", "ref": "9581907", "title": "شهدت على الربا زهرا نديا", "reciter": "كامل يوسف البهتيمي", "dur": 554},
  {"id": "ab2f4988-cc3f-43f0-8698-42cd06ee8ad9", "ref": "9581902", "title": "يا مليحا حوى الجمال جميعا", "reciter": "كامل يوسف البهتيمي", "dur": 390}
]);
  var API = 'https://api.misrquran.gov.eg/api/MediaService/GetVideoHlsUrl?videoRefno=';
  var PAGE = 'https://misrquran.gov.eg/audio-details/';
  var HLS_SRC = '/vendor/hls.min.js'; // hls.js 1.5.17, self-hosted (Apache-2.0, see CREDITS.md)
  var API_TIMEOUT = 8000;


  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

  var L = (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0;
  var T = L ? {
    digits: null,
    sections: { ibtihalat: 'Ibtihalat', ramadan: 'Ramadan', tawashih: 'Tawashih & Madaih' },
    play: 'Play: ', pause: 'Pause: ',
    src: 'Official page ↗', srcAria: 'Official recording page: ',
    album: 'Ibtihalat — Egyptian Quran Radio',
    radioTitle: 'Quran Radio of Egypt',
    msg: {
      offline: 'You are offline right now. Reconnect and try again.',
      api: 'Cannot reach the radio archive right now. Try again in a moment.',
      stream: 'The stream stopped at the source. Try again.',
      unsupported: 'This browser cannot play this audio.',
      tap: 'The browser blocked playback. Tap play again.',
      list: 'Cannot show the ibtihalat list right now.'
    }
  } : {
    digits: AR,
    sections: { ibtihalat: 'ابتهالات', ramadan: 'رمضان', tawashih: 'تواشيح ومدائح' },
    play: 'تشغيل: ', pause: 'إيقاف: ',
    src: 'الموقع الرسمي ↗', srcAria: 'صفحة التسجيل الرسمية: ',
    album: 'ابتهالات — إذاعة القرآن الكريم',
    radioTitle: 'إذاعة القرآن الكريم من القاهرة',
    msg: {
      offline: 'النت واقف عندك دلوقتي. رجّع النت وجرّب تاني.',
      api: 'مش قادر أوصل لأرشيف الإذاعة دلوقتي. جرّب تاني بعد لحظة.',
      stream: 'البث وقف من عند المصدر. جرّب تاني.',
      unsupported: 'المتصفح ده مش بيدعم تشغيل الصوت ده.',
      tap: 'المتصفح منع التشغيل لوحده. دوس على الزرار تاني.',
      list: 'مش قادر أعرض قايمة الابتهالات دلوقتي.'
    }
  };

  var MSG = T.msg;

  var SEC_LABEL = {};
  SEC_LABEL[0] = T.sections.ibtihalat;
  SEC_LABEL[RAMADAN_START] = T.sections.ramadan;
  SEC_LABEL[TAWASHIH_START] = T.sections.tawashih;
  


  function fmt(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    var out = m + ':' + (s < 10 ? '0' + s : s);
    return T.digits ? out.replace(/\d/g, function (d) { return T.digits[+d]; }) : out;
  }

  var sheet = document.getElementById('ibt-sheet');
  var scrim = document.getElementById('ibt-scrim');
  var btn = document.getElementById('ibt-button');
  var closeBtn = document.getElementById('ibt-close');
  var list = document.getElementById('ibt-list');
  var now = document.getElementById('ibt-now');
  var nowTitle = document.getElementById('ibt-now-title');
  var nowTime = document.getElementById('ibt-now-time');
  var track = document.getElementById('ibt-track');
  var fill = document.getElementById('ibt-fill');
  var errBox = document.getElementById('ibt-error');
  if (!sheet || !btn || !list) return;

  var audio = new Audio();
  audio.preload = 'none';
  try { audio.style.display = 'none'; document.body.appendChild(audio); } catch (e) {}

  var hls = null, hlsLoading = false, hlsWaiters = [];
  var cur = -1, state = 'idle', isOpen = false, lastFocus = null, built = false;

  function ensureHls() {
    return new Promise(function (res) {
      if (window.Hls) return res();
      hlsWaiters.push(res);
      if (hlsLoading) return;
      hlsLoading = true;
      var sc = document.createElement('script');
      sc.src = HLS_SRC;
      var done = function () {
        var q = hlsWaiters; hlsWaiters = []; hlsLoading = false;
        q.forEach(function (fn) { fn(); });
      };
      sc.onload = done; sc.onerror = done;
      document.head.appendChild(sc);
    });
  }

  function destroyHls() {
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
  }

  function showError(msg) {
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.hidden = false;
  }
  function clearError() { if (errBox) { errBox.hidden = true; errBox.textContent = ''; } }

  function setFill(pct) {
    if (fill) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    if (track) track.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, pct)))));
  }

  function rowOf(i) { return list.querySelector('[data-i="' + i + '"]'); }

  function paint() {
    for (var i = 0; i < DATA.length; i++) {
      var row = rowOf(i);
      if (!row) continue;
      row.classList.toggle('is-current', i === cur);
      row.classList.toggle('is-playing', i === cur && state === 'playing');
      row.classList.toggle('is-loading', i === cur && state === 'loading');
      var b = row.querySelector('.ibt-play');
      if (b) {
        b.setAttribute('aria-pressed', (i === cur && state === 'playing') ? 'true' : 'false');
        b.setAttribute('aria-label', ((i === cur && state === 'playing') ? T.pause : T.play) + DATA[i].title);
      }
    }
    if (btn) btn.classList.toggle('is-playing', state === 'playing');
    if (now) now.hidden = (cur < 0);
    if (now) now.classList.toggle('is-loading', state === 'loading');
  }

  function buildList() {
    if (built) return;
    built = true;
    list.textContent = '';
    DATA.forEach(function (item, i) {
      var secLabel = SEC_LABEL[i];
      if (secLabel) {
        var sec = document.createElement('li');
        sec.className = 'ibt-sec';
        sec.textContent = secLabel;
        list.appendChild(sec);
      }
      var li = document.createElement('li');
      li.className = 'ibt-item';
      li.setAttribute('data-i', String(i));

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ibt-play';
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', T.play + item.title);
      b.innerHTML = '<svg class="ibt-play-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L19 12 8 5.4Z" fill="currentColor"/></svg>' +
        '<svg class="ibt-pause-glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/></svg>';
      b.addEventListener('click', function () { onRow(i); });

      var txt = document.createElement('div');
      txt.className = 'ibt-txt';
      var h = document.createElement('p');
      h.className = 'ibt-title';
      h.textContent = item.title;
      var meta = document.createElement('p');
      meta.className = 'ibt-meta';
      meta.textContent = item.reciter + ' · ' + fmt(item.dur);
      txt.appendChild(h); txt.appendChild(meta);

      var src = document.createElement('a');
      src.className = 'ibt-src';
      src.href = PAGE + item.id;
      src.target = '_blank';
      src.rel = 'noopener noreferrer';
      src.textContent = T.src;
      src.setAttribute('aria-label', T.srcAria + item.title);

      li.appendChild(b); li.appendChild(txt); li.appendChild(src);
      list.appendChild(li);
    });
  }

  function stopRadio() {
    try {
      var q = window.__qr;
      if (q && q.state && (q.state() === 'playing' || q.state() === 'loading')) q.stop();
    } catch (e) {}
  }

  function restoreRadioMeta() {
    if (!('mediaSession' in navigator)) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: T.radioTitle, artist: 'رمضان كريم', album: 'بث مباشر',
          artwork: [{ src: './icon-logo-192.png', sizes: '192x192', type: 'image/png' },
                    { src: './icon-logo-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function setMeta(item) {
    if (!('mediaSession' in navigator)) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: item.title, artist: item.reciter, album: T.album,
          artwork: [{ src: './icon-logo-192.png', sizes: '192x192', type: 'image/png' },
                    { src: './icon-logo-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function syncPlayback() {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.playbackState = (state === 'playing') ? 'playing' : 'paused'; } catch (e) {}
  }

  function reset(keepError) {
    try { audio.pause(); } catch (e) {}
    destroyHls();
    try { audio.removeAttribute('src'); } catch (e) {}
    cur = -1; state = 'idle';
    setFill(0);
    if (!keepError) clearError();
    paint(); syncPlayback();
    restoreRadioMeta();
  }

  function fail(msg) {
    destroyHls();
    try { audio.pause(); } catch (e) {}
    state = 'idle';
    if (now) now.classList.remove('is-loading');
    showError(msg);
    paint(); syncPlayback();
  }

  function fetchUrl(ref) {
    return new Promise(function (res, rej) {
      if (!window.fetch) return rej(new Error('unsupported'));
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); rej(new Error('timeout')); }, API_TIMEOUT);
      fetch(API + encodeURIComponent(ref), ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (j) {
          clearTimeout(timer);
          var u = j && j.response && j.response.video_url;
          if (!u) throw new Error('nourl');
          res(u);
        })
        .catch(function (e) { clearTimeout(timer); rej(e); });
    });
  }

  function onRow(i) {
    if (cur === i && state === 'playing') { audio.pause(); state = 'idle'; paint(); syncPlayback(); return; }
    if (cur === i && state === 'loading') { return; }
    play(i);
  }

  function play(i) {
    var item = DATA[i];
    if (!item) return;
    stopRadio();
    if (cur !== i) { destroyHls(); try { audio.pause(); } catch (e) {} }
    cur = i; state = 'loading';
    clearError();
    if (nowTitle) nowTitle.textContent = item.title;
    if (nowTime) nowTime.textContent = fmt(0) + ' / ' + fmt(item.dur);
    setFill(0);
    paint();

    if (navigator.onLine === false) { fail(MSG.offline); return; }

    var url = null, halted = false;
    var nativeHls = !!audio.canPlayType('application/vnd.apple.mpegurl');
    ensureHls()
      .then(function () {
        if (!window.Hls && !nativeHls) {
          halted = true;
          fail(MSG.unsupported);
          return Promise.reject(new Error('halt'));
        }
        return fetchUrl(item.ref);
      })
      .then(function (u) {
        if (cur !== i) return;
        url = u;
        if (window.Hls && Hls.isSupported()) {
          destroyHls();
          hls = new Hls({ enableWorker: true });
          hls.on(Hls.Events.ERROR, function (ev, d) { if (d && d.fatal && cur === i) fail(MSG.stream); });
          hls.loadSource(url);
          hls.attachMedia(audio);
        } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
          audio.src = url;
        } else {
          fail(MSG.unsupported);
          return;
        }
        var p = audio.play();
        if (p && p.then) {
          return p.then(function () {
            if (cur !== i) return;
            state = 'playing'; setMeta(item); paint(); syncPlayback();
          });
        }
        state = 'playing'; setMeta(item); paint(); syncPlayback();
      })
      .catch(function (e) {
        if (halted || cur !== i) return;
        if (e && e.name === 'NotAllowedError') { fail(MSG.tap); return; }
        fail(url ? MSG.stream : MSG.api);
      });
  }

  /* ---- progress + errors ---- */
  audio.addEventListener('timeupdate', function () {
    if (cur < 0) return;
    var d = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (DATA[cur] ? DATA[cur].dur : 0);
    if (d) setFill((audio.currentTime / d) * 100);
    if (nowTime) nowTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
  });
  audio.addEventListener('ended', function () { state = 'idle'; setFill(0); paint(); syncPlayback(); restoreRadioMeta(); });
  audio.addEventListener('error', function () { if (cur >= 0) fail(MSG.stream); });

  if (track) {
    var seek = function (ev) {
      if (cur < 0) return;
      var r = track.getBoundingClientRect();
      var x = (ev.clientX - r.left) / (r.width || 1);
      if (document.documentElement.dir === 'rtl') x = 1 - x;
      var d = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : DATA[cur].dur;
      try { audio.currentTime = Math.max(0, Math.min(1, x)) * d; } catch (e) {}
    };
    track.addEventListener('click', seek);
    track.addEventListener('keydown', function (ev) {
      if (cur < 0) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        var step = ev.key === 'ArrowRight' ? 5 : -5;
        try { audio.currentTime = Math.max(0, audio.currentTime + step); } catch (e) {}
      }
    });
  }

  /* ---- panel ---- */
  function open() {
    if (isOpen) return;
    isOpen = true;
    lastFocus = document.activeElement;
    buildList();
    paint();
    if (scrim) { scrim.hidden = false; }
    requestAnimationFrame(function () {
      if (scrim) scrim.classList.add('is-open');
      sheet.classList.add('is-open');
    });
    sheet.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('ibt-locked');
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { try { closeBtn.focus(); } catch (e2) {} }
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    sheet.classList.remove('is-open');
    if (scrim) scrim.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('ibt-locked');
    setTimeout(function () { if (!isOpen && scrim) scrim.hidden = true; }, 260);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  btn.addEventListener('click', function () { isOpen ? close() : open(); });
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (scrim) scrim.addEventListener('click', close);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && isOpen) close(); });

  /* radio and ibtihal never play together */
  var radioBtn = document.getElementById('quran-radio');
  if (radioBtn) {
    radioBtn.addEventListener('click', function () {
      if (state === 'playing' || state === 'loading') { try { audio.pause(); } catch (e) {} state = 'idle'; paint(); syncPlayback(); }
    }, true);
  }

  /* lock-screen controls follow whichever is playing */
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', function () {
        if (cur >= 0 && state !== 'playing') { play(cur); return; }
        if (window.__qr && window.__qr.start) window.__qr.start();
      });
      navigator.mediaSession.setActionHandler('pause', function () {
        if (state === 'playing' || state === 'loading') { try { audio.pause(); } catch (e) {} state = 'idle'; paint(); syncPlayback(); return; }
        if (window.__qr && window.__qr.stop) window.__qr.stop();
      });
      navigator.mediaSession.setActionHandler('stop', function () {
        reset();
        if (window.__qr && window.__qr.stop) window.__qr.stop();
      });
    } catch (e) {}
  }

  window.__ibt = {
    data: DATA,
    state: function () { return state; },
    current: function () { return cur; },
    open: open, close: close
  };
})();
