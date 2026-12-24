/**
 * What's new in Gadit (Gadi 2026-12-15): "how do subscribers know? they won't
 * get an email about everything". One list of news, read in four quiet places:
 *   - a bell in the top bar with a dot while something is unseen
 *     (components/design/NewsBell.tsx), opening a short list;
 *   - one card on a child's home for the newest unseen item, closed with one
 *     tap (components/NewsCard.tsx);
 *   - a "חדש" tag on the card of a new game for 21 days (app/play);
 *   - a "new this week" part in the Sunday parent report (email-drip/weekly-report).
 * No pop-ups and no push for news. Personal items ("your idea became a game")
 * come from users/{uid}/notices through /api/notices and sit in the same list.
 *
 * An item shows only in a language it has text for (the platform language
 * rule): most new games are Hebrew, so they have he only. Items open in every
 * language carry all 41 (2026-12-25).
 */

export type NewsWho = "all" | "kids" | "parents";
export type NewsText = { title: string; body: string };
export type NewsItem = {
  id: string;
  /** The day it opened, YYYY-MM-DD (Israel). */
  date: string;
  who: NewsWho;
  href: string;
  image?: string;
  /** Game ids that carry the "new" tag on their cards. */
  games?: string[];
  text: Partial<Record<string, NewsText>>;
};

/** Testers only until Gadi approves the wording of the items and the bell. */
export const NEWS_OPEN = true; // Gadi approved the wording 2026-12-15 ("מאשר לך את הכל")

/** Newest first. */
export const NEWS: NewsItem[] = [
  {
    id: "2026-12-15-jump",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=jump",
    image: "/play/jump.webp?v=3",
    games: ["jump"],
    text: {
      he: { title: "משחק חדש: קופצים למילה", body: "רצים, קופצים ופוגעים בקובייה עם המילה הנכונה. רעיון: הודיה." },
      en: { title: "New game: Word Jump", body: "Run, jump and hit the block with the right word. An idea by Hodaya." },
      af: { title: "Nuwe speletjie: Woordsprong", body: "Hardloop, spring en slaan die blok met die regte woord. Idee: Hodaya." },
      am: { title: "አዲስ ጨዋታ፦ ቃል ዝላይ", body: "ሩጥ፣ ዝለል እና ትክክለኛው ቃል ያለበትን ሳጥን ምታ። ሀሳብ: Hodaya።" },
      ar: { title: "لعبة جديدة: قفزة الكلمات", body: "اركضوا واقفزوا واضربوا المربّع الذي عليه الكلمة الصحيحة. فكرة Hodaya." },
      bn: { title: "নতুন খেলা: শব্দ লাফ", body: "দৌড়াও, লাফাও আর ঠিক শব্দের ব্লকটায় আঘাত করো। ভাবনা: Hodaya।" },
      cs: { title: "Nová hra: Slovní skok", body: "Běž, skákej a tref blok se správným slovem. Nápad: Hodaya." },
      da: { title: "Nyt spil: Ordhop", body: "Løb, hop og ram blokken med det rigtige ord. Idé: Hodaya." },
      de: { title: "Neues Spiel: Wortsprung", body: "Lauf, spring und triff den Block mit dem richtigen Wort. Idee: Hodaya." },
      el: { title: "Νέο παιχνίδι: Άλμα λέξεων", body: "Τρέξε, πήδα και χτύπα το τουβλάκι με τη σωστή λέξη. Ιδέα: Hodaya." },
      es: { title: "Juego nuevo: Salto de palabras", body: "Corre, salta y golpea el bloque con la palabra correcta. Idea de Hodaya." },
      fa: { title: "بازی تازه: پرش کلمه‌ها", body: "بدو، بپر و بلوکِ کلمه درست را بزن. ایده: Hodaya." },
      fil: { title: "Bagong laro: Talon sa Salita", body: "Tumakbo, tumalon at tamaan ang bloke na may tamang salita. Ideya: Hodaya." },
      fr: { title: "Nouveau jeu : Le saut des mots", body: "Cours, saute et touche le bloc du bon mot. Idée : Hodaya." },
      hi: { title: "नया खेल: शब्द छलांग", body: "दौड़ें, कूदें और सही शब्द वाले ब्लॉक को मारें। विचार: Hodaya।" },
      hu: { title: "Új játék: Szóugrás", body: "Fuss, ugorj, és találd el a jó szót. Ötlet: Hodaya." },
      id: { title: "Permainan baru: Lompat Kata", body: "Lari, lompat, dan pukul balok dengan kata yang benar. Ide: Hodaya." },
      it: { title: "Nuovo gioco: Salto di parole", body: "Corri, salta e colpisci il blocco con la parola giusta. Idea di Hodaya." },
      ja: { title: "新しいゲーム：単語ジャンプ", body: "走ってジャンプ、正しい単語のブロックに当てよう。考えた人: Hodaya" },
      ko: { title: "새 게임: 단어 점프", body: "달리고 점프해서 맞는 단어 블록을 쳐요. 아이디어: Hodaya" },
      nl: { title: "Nieuw spel: Woordsprong", body: "Ren, spring en raak het blok met het goede woord. Een idee van Hodaya." },
      nr: { title: "Umdlalo omutjha: Gxuma Nelizwi", body: "Gijima, ugxume bese ubetha ibhloko ngelizwi elilungileko. Umbono: Hodaya." },
      nso: { title: "Papadi ye mpsha: Tlola Lentšu", body: "Kitima, tlola gomme o itie boloko ye e nago le lentšu la maleba. Kgopolo: Hodaya." },
      pl: { title: "Nowa gra: Skok po słowo", body: "Biegnij, skacz i uderz w klocek z właściwym słowem. Pomysł: Hodaya." },
      pt: { title: "Novo jogo: Salto das Palavras", body: "Corra, pule e acerte o bloco com a palavra certa. Ideia: Hodaya." },
      ru: { title: "Новая игра: Прыжок к слову", body: "Бегите, прыгайте и бейте снизу по блоку с нужным словом. Идея: Hodaya." },
      sk: { title: "Nová hra: Slovný skok", body: "Bež, skáč a traf blok so správnym slovom. Nápad: Hodaya." },
      ss: { title: "Umdlalo lomusha: Kweca Emagama", body: "Gijima, wece bese ushaya ibhloko leneligama lelifanele. Umbono wa Hodaya." },
      st: { title: "Papadi e ntjha: Qhomo ya Lentswe", body: "Matha, o qhome mme o otle lebokose la lentswe le nepahetseng. Mohopolo: Hodaya." },
      sw: { title: "Mchezo mpya: Rukia Neno", body: "Kimbia, ruka na gonga kizuizi chenye neno sahihi. Wazo: Hodaya." },
      th: { title: "เกมใหม่: กระโดดหาคำ", body: "วิ่ง กระโดด แล้วชนบล็อกที่มีคำที่ถูกต้อง ไอเดีย: Hodaya" },
      tn: { title: "Motshameko o mosha: Tlola ka Lefoko", body: "Siana, tlola o bo o itaye boloko jo bo nang le lefoko le le nepagetseng. Kakanyo: Hodaya." },
      tr: { title: "Yeni oyun: Kelime Zıplama", body: "Koş, zıpla, doğru kelimenin olduğu bloğa vur. Fikir: Hodaya." },
      ts: { title: "Ntlangu lowuntshwa: Ku Tlula ka Marito", body: "Tsutsuma, tlula u ba buloko leri nga ni rito leri faneleke. Mianakanyo: Hodaya." },
      uk: { title: "Нова гра: Стрибок за словом", body: "Біжіть, стрибайте і влучайте в блок із правильним словом. Ідея: Hodaya." },
      ve: { title: "Mutambo muswa: Fhufha nga Maipfi", body: "Gidimani, ni fhufhe ni rwe buloko i re na ipfi ḽone. Muhumbulo: Hodaya." },
      vi: { title: "Trò chơi mới: Nhảy đúng từ", body: "Chạy, nhảy và đập vào khối có từ đúng. Ý tưởng: Hodaya." },
      xh: { title: "Umdlalo omtsha: Tsiba Ngegama", body: "Baleka, utsibe ubethe ibhloko enegama elichanekileyo. Umbono: Hodaya." },
      "zh-CN": { title: "新游戏：单词跳跳", body: "一边跑一边跳，顶中写着正确单词的方块。点子：Hodaya" },
      "zh-TW": { title: "新遊戲：單字跳跳樂", body: "跑跑跳跳，頂到正確單字的方塊。點子：Hodaya" },
      zu: { title: "Umdlalo omusha: Gxuma Ngegama", body: "Gijima, ugxume ushaye ibhulokhi enegama elifanele. Umbono: Hodaya." },
    },
  },
  {
    id: "2026-12-15-antonyms-synonyms",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=antonyms",
    image: "/play/antonyms.webp?v=3",
    games: ["antonyms", "synonyms"],
    text: {
      he: { title: "שני משחקים חדשים: מילים מנוגדות ומילים נרדפות", body: "משחק אחד רק להפכים, ומשחק אחד רק למילים שאומרות כמעט אותו דבר." },
    },
  },
  {
    id: "2026-12-15-light-skins",
    date: "2026-12-15",
    who: "kids",
    href: "/",
    image: "/skins/clouds.webp",
    text: {
      he: { title: "שלושה רקעים בהירים חדשים", body: "עננים, גינה ועפרונות. בוחרים אותם בכפתור הרקע שבראש המסך." },
      en: { title: "Three new light backgrounds", body: "Clouds, Garden and Crayons. Pick one with the background button at the top of the screen." },
      af: { title: "Drie nuwe ligte agtergronde", body: "Wolke, Tuin en Kryte. Kies een met die agtergrondknoppie bo-aan die skerm." },
      am: { title: "ሦስት አዲስ ብሩህ ዳራዎች", body: "ደመና፣ አትክልት ስፍራ እና ክሬዮኖች። ከማያ ገጹ ላይኛው ክፍል ባለው የዳራ ቁልፍ አንዱን ምረጡ።" },
      ar: { title: "ثلاث خلفيات فاتحة جديدة", body: "سحب وحديقة وأقلام تلوين. اختاروا واحدة من زر الخلفية في أعلى الشاشة." },
      bn: { title: "তিনটি নতুন হালকা ব্যাকগ্রাউন্ড", body: "মেঘ, বাগান আর রঙ পেন্সিল। স্ক্রিনের ওপরের ব্যাকগ্রাউন্ড বোতাম থেকে একটি বেছে নাও।" },
      cs: { title: "Tři nová světlá pozadí", body: "Mraky, Zahrada a Pastelky. Vyber si jedno tlačítkem pozadí nahoře na obrazovce." },
      da: { title: "Tre nye lyse baggrunde", body: "Skyer, Have og Farvekridt. Vælg en med baggrundsknappen øverst på skærmen." },
      de: { title: "Drei neue helle Hintergründe", body: "Wolken, Garten und Wachsmalstifte. Wähle einen mit dem Knopf für den Hintergrund oben auf dem Bildschirm." },
      el: { title: "Τρία νέα φωτεινά φόντα", body: "Σύννεφα, Κήπος και Κραγιόνια. Διάλεξε ένα με το κουμπί του φόντου στο πάνω μέρος της οθόνης." },
      es: { title: "Tres fondos claros nuevos", body: "Nubes, Jardín y Crayones. Elige uno con el botón de fondo en la parte de arriba de la pantalla." },
      fa: { title: "سه پس‌زمینهٔ روشن تازه", body: "ابرها، باغ و مداد شمعی. یکی را با دکمهٔ پس‌زمینه در بالای صفحه انتخاب کن." },
      fil: { title: "Tatlong bagong maliwanag na background", body: "Ulap, Hardin at Krayola. Pumili ng isa gamit ang button ng background sa itaas ng screen." },
      fr: { title: "Trois nouveaux fonds clairs", body: "Nuages, Jardin et Crayons. Choisis-en un avec le bouton des fonds en haut de l'écran." },
      hi: { title: "तीन नए हल्के बैकग्राउंड", body: "बादल, बगीचा और क्रेयॉन। स्क्रीन के ऊपर बैकग्राउंड वाले बटन से एक चुनें।" },
      hu: { title: "Három új világos háttér", body: "Felhők, Kert és Zsírkréta. Válassz egyet a képernyő tetején lévő háttér gombbal." },
      id: { title: "Tiga latar terang baru", body: "Awan, Taman, dan Krayon. Pilih salah satu dengan tombol latar di bagian atas layar." },
      it: { title: "Tre nuovi sfondi chiari", body: "Nuvole, Giardino e Pastelli. Scegline uno con il pulsante degli sfondi in alto sullo schermo." },
      ja: { title: "明るい背景が3つ新しく登場", body: "くも、にわ、クレヨン。画面の上にある背景のボタンから選べます。" },
      ko: { title: "새로운 밝은 배경 세 가지", body: "구름, 정원, 크레용. 화면 위쪽의 배경 버튼에서 골라요." },
      nl: { title: "Drie nieuwe lichte achtergronden", body: "Wolken, Tuin en Krijtjes. Kies er een met de achtergrondknop bovenaan het scherm." },
      nr: { title: "Iingemuva ezintathu ezitjha ezikhanyako", body: "Amafu, Isivande, Amakhrayoni. Khetha yinye phezulu esikrinini, ku-Ingemuva." },
      nso: { title: "Bokamorago bjo bararo bjo bofsa bjo bo taga", body: "Maru, Serapa le Dikhrayone. Kgetha bjo bongwe godimo ga sekirini, go Bokamorago." },
      pl: { title: "Trzy nowe jasne tła", body: "Chmury, Ogród i Kredki. Wybierz jedno przyciskiem tła u góry ekranu." },
      pt: { title: "Três novos fundos claros", body: "Nuvens, Jardim e Giz de Cera. Escolha um no botão de fundo no alto da tela." },
      ru: { title: "Три новых светлых фона", body: "Облака, Сад и Мелки. Выберите один кнопкой фона вверху экрана." },
      sk: { title: "Tri nové svetlé pozadia", body: "Oblaky, Záhrada a Pastelky. Vyber si jedno tlačidlom pozadia hore na obrazovke." },
      ss: { title: "Tindzawo tangemuva letintsatfu letinsha letikhanyako", body: "Emafu, Ingadze ne-Emakhrayoni. Khetsa yinye phezulu esikrinini, ku-Tindzawo tangemuva." },
      st: { title: "Bokamorao bo boraro bo botjha bo kganyang", body: "Maru, Serapa le Likhrayone. Kgetha bo bong hodimo ho skrine, ho Bokamorao." },
      sw: { title: "Mandhari matatu mapya angavu", body: "Mawingu, Bustani na Kalamu za Rangi. Chagua moja kwa kitufe cha mandhari juu ya skrini." },
      th: { title: "พื้นหลังสีอ่อนใหม่ 3 แบบ", body: "เมฆ สวน และสีเทียน เลือกได้จากปุ่มพื้นหลังที่ด้านบนของหน้าจอ" },
      tn: { title: "Bokamorago jo bo meraro jo bosha jo bo phatsimang", body: "Maru, Tshingwana le Dikhrayone. Tlhopha bongwe kwa godimo ga sekirini, mo go Bokamorago." },
      tr: { title: "Üç yeni açık arka plan", body: "Bulutlar, Bahçe ve Boya Kalemleri. Ekranın üstündeki arka plan düğmesinden birini seç." },
      ts: { title: "Tindzhaku tinharhu letintshwa leti vonakalaka", body: "Mapapa, Xirhapa na Tikhrayoni. Hlawula xin'we ehenhla ka xikirini, eka Tindzhaku." },
      uk: { title: "Три нові світлі фони", body: "Хмари, Сад і Воскові Олівці. Виберіть один кнопкою фону вгорі екрана." },
      ve: { title: "Zwa murahu zwiraru zwiswa zwi penyaho", body: "Maru, Gadeni na Dzikhrayoni. Nangani tshithihi nṱha kha skrini, kha Zwa murahu." },
      vi: { title: "Ba hình nền sáng mới", body: "Mây, Vườn và Bút Sáp. Chọn một hình nền bằng nút hình nền ở phía trên màn hình." },
      xh: { title: "Imvelaphi ezintathu ezintsha ezikhanyayo", body: "Amafu, Igadi, Iikhrayoni. Khetha enye phezulu kwisikrini, kwi-Imvelaphi." },
      "zh-CN": { title: "三款新的浅色背景", body: "云朵、花园和蜡笔。点屏幕上方的背景按钮就能选。" },
      "zh-TW": { title: "三款新的淺色背景", body: "雲朵、花園和蠟筆。點螢幕上方的背景按鈕就能選。" },
      zu: { title: "Izizinda ezintathu ezintsha ezikhanyayo", body: "Amafu, Ingadi, Amakhrayoni. Khetha esisodwa phezulu esikrinini, ku-Izizinda." },
    },
  },
  {
    id: "2026-12-15-hidden-saying",
    date: "2026-12-15",
    who: "all",
    href: "/play?game=arrowword",
    image: "/play/arrowword.webp?v=3",
    text: {
      he: { title: "חדש בתשחצים: הפתגם הנסתר", body: "בתשחץ הבינוני והקשה מסתתר פתגם. פותרים ומגלים אותו." },
    },
  },
  {
    id: "2026-12-14-five-games",
    date: "2026-12-14",
    who: "all",
    href: "/play",
    image: "/play/storyorder.webp?v=3",
    games: ["fullspell", "storyorder", "groups", "chain", "transsearch"],
    text: {
      he: { title: "חמישה משחקים חדשים", body: "מניקוד לכתיב מלא, סיפור ברצף, מיון לקבוצות, שרשרת מילים ותפזורת תרגום." },
    },
  },
  {
    id: "2026-12-13-echo",
    date: "2026-12-13",
    who: "all",
    href: "/play?game=echo",
    image: "/play/echo.webp?v=3",
    games: ["echo"],
    text: {
      he: { title: "זוכרים את הרצף", body: "צלילים ואורות נדלקים אחד אחרי השני, וחוזרים על הרצף. כל פעם הוא מתארך." },
    },
  },
  {
    id: "2026-12-13-abc-guide-dagesh",
    date: "2026-12-13",
    who: "all",
    href: "/play?game=abc",
    image: "/play/abc.webp?v=3",
    games: ["abc", "guide", "dagesh"],
    text: {
      he: { title: "שלושה משחקים לאותיות ולמילון", body: "סדר האלף-בית, מילים מנחות, ודגושה או רפויה?" },
    },
  },
];

/** How long a game card says "new". */
export const NEW_GAME_DAYS = 21;
/** How far back the list goes. */
export const NEWS_LIST_DAYS = 45;

const dayMs = (d: string) => Date.parse(`${d}T06:00:00Z`);

/** The items for this interface language and this reader, newest first. */
export function newsFor(lang: string, kid: boolean, now = Date.now()): Array<NewsItem & { t: NewsText }> {
  return NEWS.filter((n) => n.text[lang] && (kid ? n.who !== "parents" : n.who !== "kids") && now - dayMs(n.date) < NEWS_LIST_DAYS * 86_400_000 && dayMs(n.date) <= now)
    .map((n) => ({ ...n, t: n.text[lang]! }));
}

/** Does a game's card carry the "new" tag today? */
export function isNewGame(id: string, now = Date.now()): boolean {
  return NEWS.some((n) => n.games?.includes(id) && now - dayMs(n.date) < NEW_GAME_DAYS * 86_400_000 && dayMs(n.date) <= now);
}

/** Items of the last `days` days in a language, for the parent report. */
export function newsSince(lang: string, days: number, now = Date.now()): Array<NewsItem & { t: NewsText }> {
  return NEWS.filter((n) => n.text[lang] && now - dayMs(n.date) < days * 86_400_000 && dayMs(n.date) <= now).map((n) => ({ ...n, t: n.text[lang]! }));
}
