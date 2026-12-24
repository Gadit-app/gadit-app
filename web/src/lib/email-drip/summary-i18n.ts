/**
 * The numbers blocks of the "first two weeks" emails in every UI language
 * beyond Hebrew and English (2026-12-25 language sweep): {children} in the
 * Family series (family-summary.ts) and {numbers} in the Individual series
 * (indiv-summary.ts). Hebrew and English keep their own hand-written lines
 * in those files; a language missing here reads the English.
 *
 * Each piece carries its own punctuation, so a language can use "。", "।"
 * or "።". Counts pick their form with Intl.PluralRules (one, few, many,
 * other; `other` is required). Server code only.
 *
 * Family line: **{who}{colon}** {childWords}{week}{end}{gap}{streak}{gap}{recent}
 * Individual:  **{mine}{colon}** {mineWords}{week}{end}\n{streak}\n{recent}
 */

export type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };

export type SummaryCopy = {
  /** Name for a child profile without a name ("Your child"). */
  child: string;
  /** After "**{who}:** " when the notebook is empty. */
  childEmpty: string;
  /** "{n} words in the notebook". */
  childWords: Plural;
  /** The individual's label ("Your notebook"). */
  mine: string;
  /** After "**{mine}:** " when the notebook is empty. */
  mineEmpty: string;
  /** "{n} words". */
  mineWords: Plural;
  /** Right after the word count: ", {n} from the last week". */
  week: Plural;
  /** Closes the count sentence: ".". */
  end: string;
  /** A whole sentence: "A {n}-day streak." (only from 2 days). */
  streak: Plural;
  /** A whole sentence: "Latest words: {list}.". */
  recent: string;
  /** No child connected yet; markdown with a link to /family?tab=members. */
  none: string;
  /** Between the latest words. Default ", ". */
  listSep?: string;
  /** Between sentences on one line. Default " ". */
  gap?: string;
  /** After the bold name. Default ":". */
  colon?: string;
};

export const SUMMARY_COPY: Record<string, SummaryCopy> = {
  af: {
    child: "Jou kind",
    childEmpty: "nog geen woorde in die woordeboekie nie. Vandag is 'n goeie dag vir die eerste een.",
    childWords: { one: "{n} woord in die woordeboekie", other: "{n} woorde in die woordeboekie" },
    mine: "Jou woordeboekie",
    mineEmpty: "nog geen woorde nie. Vandag is 'n goeie dag vir die eerste een.",
    mineWords: { one: "{n} woord", other: "{n} woorde" },
    week: { other: ", {n} daarvan uit die afgelope week" },
    end: ".",
    streak: { one: "'n Reeks van {n} dag.", other: "'n Reeks van {n} dae." },
    recent: "Nuutste woorde: {list}.",
    none: "Jy het nog nie 'n kind aan Gadit gekoppel nie. [Voeg 'n kind by in jou gesinsarea](/family?tab=members), en soek saam die eerste woord op.",
  },
  am: {
    child: "ልጅዎ",
    childEmpty: "በማስታወሻ ደብተሩ ውስጥ እስካሁን ምንም ቃል የለም። ዛሬ ለመጀመሪያው ቃል ጥሩ ቀን ነው።",
    childWords: { one: "በማስታወሻ ደብተሩ ውስጥ {n} ቃል", other: "በማስታወሻ ደብተሩ ውስጥ {n} ቃላት" },
    mine: "የእርስዎ ማስታወሻ ደብተር",
    mineEmpty: "እስካሁን ምንም ቃል የለውም። ዛሬ ለመጀመሪያው ቃል ጥሩ ቀን ነው።",
    mineWords: { one: "{n} ቃል", other: "{n} ቃላት" },
    week: { one: "፣ ከእነሱም {n} ባለፈው ሳምንት የገባ ነው", other: "፣ ከእነሱም {n} ባለፈው ሳምንት የገቡ ናቸው" },
    end: "።",
    streak: { one: "ተከታታይ {n} ቀን።", other: "ተከታታይ {n} ቀናት።" },
    recent: "የቅርብ ጊዜ ቃላት፦ {list}።",
    listSep: "፣ ",
    colon: "፦",
    none: "እስካሁን ምንም ልጅ ከGadit ጋር አላገናኙም። [በቤተሰብ ገጽዎ ላይ ልጅ ያክሉ](/family?tab=members)፣ እና የመጀመሪያውን ቃል አብረው ይፈልጉ።",
  },
  ar: {
    child: "طفلكم",
    childEmpty: "لا توجد كلمات في الدفتر بعد. اليوم يوم مناسب للكلمة الأولى.",
    childWords: { one: "كلمة واحدة في الدفتر", two: "كلمتان في الدفتر", few: "{n} كلمات في الدفتر", many: "{n} كلمة في الدفتر", other: "{n} كلمة في الدفتر" },
    mine: "دفتركم",
    mineEmpty: "لا توجد فيه كلمات بعد. اليوم يوم مناسب للكلمة الأولى.",
    mineWords: { one: "كلمة واحدة", two: "كلمتان", few: "{n} كلمات", many: "{n} كلمة", other: "{n} كلمة" },
    week: { one: "، منها واحدة من الأسبوع الأخير", two: "، منها اثنتان من الأسبوع الأخير", other: "، منها {n} من الأسبوع الأخير" },
    end: ".",
    streak: { two: "يومان على التوالي.", few: "{n} أيام على التوالي.", many: "{n} يومًا على التوالي.", other: "{n} يوم على التوالي." },
    recent: "آخر الكلمات: {list}.",
    listSep: "، ",
    none: "لم تربطوا أي طفل بـ Gadit بعد. [أضيفوا طفلًا في صفحة العائلة](/family?tab=members)، وابحثوا معًا عن الكلمة الأولى.",
  },
  bn: {
    child: "আপনার সন্তান",
    childEmpty: "নোটবুকে এখনো কোনো শব্দ নেই। প্রথম শব্দের জন্য আজকের দিনটাই ভালো।",
    childWords: { other: "নোটবুকে {n}টি শব্দ" },
    mine: "আপনার নোটবুক",
    mineEmpty: "এখনো কোনো শব্দ নেই। প্রথম শব্দের জন্য আজকের দিনটাই ভালো।",
    mineWords: { other: "{n}টি শব্দ" },
    week: { other: ", তার মধ্যে {n}টি গত এক সপ্তাহের" },
    end: "।",
    streak: { other: "টানা {n} দিন।" },
    recent: "সাম্প্রতিক শব্দ: {list}।",
    none: "আপনি এখনো কোনো সন্তানকে Gadit-এর সঙ্গে যুক্ত করেননি। [পরিবারের পাতায় একটি সন্তান যোগ করুন](/family?tab=members), তারপর একসঙ্গে প্রথম শব্দটি খুঁজুন।",
  },
  cs: {
    child: "Vaše dítě",
    childEmpty: "v sešitu zatím nejsou žádná slova. Dnes je dobrý den na první slovo.",
    childWords: { one: "{n} slovo v sešitu", few: "{n} slova v sešitu", many: "{n} slova v sešitu", other: "{n} slov v sešitu" },
    mine: "Váš sešit",
    mineEmpty: "zatím v něm nejsou žádná slova. Dnes je dobrý den na první slovo.",
    mineWords: { one: "{n} slovo", few: "{n} slova", many: "{n} slova", other: "{n} slov" },
    week: { other: ", z toho {n} z posledního týdne" },
    end: ".",
    streak: { one: "{n} den v řadě.", few: "{n} dny v řadě.", many: "{n} dne v řadě.", other: "{n} dní v řadě." },
    recent: "Nejnovější slova: {list}.",
    none: "Zatím jste do Gadit nepřidali žádné dítě. [Přidejte dítě v rodinné sekci](/family?tab=members) a vyhledejte spolu první slovo.",
  },
  da: {
    child: "Dit barn",
    childEmpty: "ingen ord i notesbogen endnu. I dag er en god dag til det første.",
    childWords: { other: "{n} ord i notesbogen" },
    mine: "Din notesbog",
    mineEmpty: "ingen ord endnu. I dag er en god dag til det første.",
    mineWords: { other: "{n} ord" },
    week: { other: ", heraf {n} fra den seneste uge" },
    end: ".",
    streak: { one: "{n} dag i træk.", other: "{n} dage i træk." },
    recent: "Seneste ord: {list}.",
    none: "Du har ikke forbundet et barn til Gadit endnu. [Tilføj et barn i familieområdet](/family?tab=members), og slå det første ord op sammen.",
  },
  de: {
    child: "Dein Kind",
    childEmpty: "noch keine Wörter im Notizbuch. Heute ist ein guter Tag für das erste.",
    childWords: { one: "{n} Wort im Notizbuch", other: "{n} Wörter im Notizbuch" },
    mine: "Dein Notizbuch",
    mineEmpty: "noch keine Wörter. Heute ist ein guter Tag für das erste.",
    mineWords: { one: "{n} Wort", other: "{n} Wörter" },
    week: { other: ", davon {n} aus der letzten Woche" },
    end: ".",
    streak: { one: "{n} Tag in Folge.", other: "{n} Tage in Folge." },
    recent: "Die neuesten Wörter: {list}.",
    none: "Du hast noch kein Kind mit Gadit verbunden. [Füge im Familienbereich ein Kind hinzu](/family?tab=members) und schlagt gemeinsam das erste Wort nach.",
  },
  el: {
    child: "Το παιδί σας",
    childEmpty: "δεν υπάρχουν ακόμη λέξεις στο τετράδιο. Σήμερα είναι καλή μέρα για την πρώτη.",
    childWords: { one: "{n} λέξη στο τετράδιο", other: "{n} λέξεις στο τετράδιο" },
    mine: "Το τετράδιό σας",
    mineEmpty: "δεν έχει ακόμη λέξεις. Σήμερα είναι καλή μέρα για την πρώτη.",
    mineWords: { one: "{n} λέξη", other: "{n} λέξεις" },
    week: { other: ", από τις οποίες {n} της τελευταίας εβδομάδας" },
    end: ".",
    streak: { one: "Σερί {n} ημέρας.", other: "Σερί {n} ημερών." },
    recent: "Οι πιο πρόσφατες λέξεις: {list}.",
    none: "Δεν έχετε συνδέσει ακόμη κανένα παιδί με το Gadit. [Προσθέστε ένα παιδί στη σελίδα της οικογένειας](/family?tab=members) και αναζητήστε μαζί την πρώτη λέξη.",
  },
  es: {
    child: "Tu hijo",
    childEmpty: "aún no hay palabras en el cuaderno. Hoy es un buen día para la primera.",
    childWords: { one: "{n} palabra en el cuaderno", other: "{n} palabras en el cuaderno" },
    mine: "Tu cuaderno",
    mineEmpty: "aún no tiene palabras. Hoy es un buen día para la primera.",
    mineWords: { one: "{n} palabra", other: "{n} palabras" },
    week: { other: ", {n} de la última semana" },
    end: ".",
    streak: { one: "Racha de {n} día.", other: "Racha de {n} días." },
    recent: "Últimas palabras: {list}.",
    none: "Todavía no has conectado a ningún hijo a Gadit. [Añade un hijo en tu área de familia](/family?tab=members) y busca con tu hijo la primera palabra.",
  },
  fa: {
    child: "فرزند شما",
    childEmpty: "هنوز هیچ واژه‌ای در دفترچه نیست. امروز روز خوبی برای اولین واژه است.",
    childWords: { other: "{n} واژه در دفترچه" },
    mine: "دفترچهٔ شما",
    mineEmpty: "هنوز هیچ واژه‌ای در آن نیست. امروز روز خوبی برای اولین واژه است.",
    mineWords: { other: "{n} واژه" },
    week: { one: "، یکی از آن‌ها از هفتهٔ گذشته", other: "، {n} تا از آن‌ها از هفتهٔ گذشته" },
    end: ".",
    streak: { other: "{n} روز پشت سر هم." },
    recent: "تازه‌ترین واژه‌ها: {list}.",
    listSep: "، ",
    none: "هنوز هیچ فرزندی را به Gadit وصل نکرده‌اید. [در بخش خانواده یک فرزند اضافه کنید](/family?tab=members) و اولین واژه را با هم جست‌وجو کنید.",
  },
  fil: {
    child: "Ang anak mo",
    childEmpty: "wala pang salita sa kwaderno. Magandang araw ngayon para sa una.",
    childWords: { other: "{n} salita sa kwaderno" },
    mine: "Ang kwaderno mo",
    mineEmpty: "wala pa itong salita. Magandang araw ngayon para sa una.",
    mineWords: { other: "{n} salita" },
    week: { other: ", {n} dito ay mula sa nakaraang linggo" },
    end: ".",
    streak: { other: "{n} araw na sunod-sunod." },
    recent: "Mga pinakabagong salita: {list}.",
    none: "Wala ka pang anak na naikonekta sa Gadit. [Magdagdag ng anak sa pahina ng pamilya](/family?tab=members), at sabay ninyong hanapin ang unang salita.",
  },
  fr: {
    child: "Votre enfant",
    childEmpty: "pas encore de mots dans le carnet. Aujourd'hui est un bon jour pour le premier.",
    childWords: { one: "{n} mot dans le carnet", other: "{n} mots dans le carnet" },
    mine: "Votre carnet",
    mineEmpty: "pas encore de mots. Aujourd'hui est un bon jour pour le premier.",
    mineWords: { one: "{n} mot", other: "{n} mots" },
    week: { other: ", dont {n} de la dernière semaine" },
    end: ".",
    streak: { one: "Série de {n} jour.", other: "Série de {n} jours." },
    recent: "Derniers mots : {list}.",
    colon: " :",
    none: "Vous n'avez pas encore relié d'enfant à Gadit. [Ajoutez un enfant dans votre espace famille](/family?tab=members), puis cherchez ensemble le premier mot.",
  },
  hi: {
    child: "आपका बच्चा",
    childEmpty: "नोटबुक में अभी कोई शब्द नहीं है। पहले शब्द के लिए आज अच्छा दिन है।",
    childWords: { other: "नोटबुक में {n} शब्द" },
    mine: "आपकी नोटबुक",
    mineEmpty: "इसमें अभी कोई शब्द नहीं है। पहले शब्द के लिए आज अच्छा दिन है।",
    mineWords: { other: "{n} शब्द" },
    week: { one: ", जिनमें से {n} पिछले हफ़्ते का है", other: ", जिनमें से {n} पिछले हफ़्ते के हैं" },
    end: "।",
    streak: { other: "लगातार {n} दिन।" },
    recent: "हाल के शब्द: {list}।",
    none: "आपने अभी तक किसी बच्चे को Gadit से नहीं जोड़ा है। [परिवार वाले हिस्से में बच्चा जोड़ें](/family?tab=members), और साथ मिलकर पहला शब्द खोजें।",
  },
  hu: {
    child: "A gyereked",
    childEmpty: "még nincs szó a füzetben. Ma remek nap az elsőhöz.",
    childWords: { other: "{n} szó a füzetben" },
    mine: "A füzeted",
    mineEmpty: "még nincs benne szó. Ma remek nap az elsőhöz.",
    mineWords: { other: "{n} szó" },
    week: { other: ", ebből {n} az elmúlt hétből" },
    end: ".",
    streak: { other: "{n} napos sorozat." },
    recent: "A legújabb szavak: {list}.",
    none: "Még nem kapcsoltál gyereket a Gadithoz. [Adj hozzá egy gyereket a családi részben](/family?tab=members), és keressétek meg együtt az első szót.",
  },
  id: {
    child: "Anakmu",
    childEmpty: "belum ada kata di buku kata. Hari ini hari yang tepat untuk kata pertama.",
    childWords: { other: "{n} kata di buku kata" },
    mine: "Buku katamu",
    mineEmpty: "belum ada kata. Hari ini hari yang tepat untuk kata pertama.",
    mineWords: { other: "{n} kata" },
    week: { other: ", {n} di antaranya dari seminggu terakhir" },
    end: ".",
    streak: { other: "{n} hari berturut-turut." },
    recent: "Kata terbaru: {list}.",
    none: "Kamu belum menghubungkan anak ke Gadit. [Tambahkan anak di halaman keluarga](/family?tab=members), lalu cari kata pertama bersama-sama.",
  },
  it: {
    child: "Tuo figlio",
    childEmpty: "ancora nessuna parola nel quaderno. Oggi è un buon giorno per la prima.",
    childWords: { one: "{n} parola nel quaderno", other: "{n} parole nel quaderno" },
    mine: "Il tuo quaderno",
    mineEmpty: "ancora nessuna parola. Oggi è un buon giorno per la prima.",
    mineWords: { one: "{n} parola", other: "{n} parole" },
    week: { other: ", di cui {n} dell'ultima settimana" },
    end: ".",
    streak: { one: "{n} giorno di fila.", other: "{n} giorni di fila." },
    recent: "Le ultime parole: {list}.",
    none: "Non hai ancora collegato nessun bambino a Gadit. [Aggiungi un bambino nell'area famiglia](/family?tab=members) e cercate insieme la prima parola.",
  },
  ja: {
    child: "お子さん",
    childEmpty: "ノートにはまだ単語がありません。今日は最初の1語にぴったりの日です。",
    childWords: { other: "ノートに{n}語" },
    mine: "あなたのノート",
    mineEmpty: "まだ単語がありません。今日は最初の1語にぴったりの日です。",
    mineWords: { other: "{n}語" },
    week: { other: "（うち直近1週間で{n}語）" },
    end: "。",
    streak: { other: "{n}日連続です。" },
    recent: "最近の単語：{list}。",
    listSep: "、",
    gap: "",
    colon: "：",
    none: "まだお子さんを Gadit につないでいません。[ファミリーのページでお子さんを追加して](/family?tab=members)、最初の単語をいっしょに調べてみましょう。",
  },
  ko: {
    child: "우리 아이",
    childEmpty: "단어장에 아직 단어가 없어요. 오늘이 첫 단어를 찾기 좋은 날이에요.",
    childWords: { other: "단어장에 단어 {n}개" },
    mine: "내 단어장",
    mineEmpty: "아직 단어가 없어요. 오늘이 첫 단어를 찾기 좋은 날이에요.",
    mineWords: { other: "단어 {n}개" },
    week: { other: " (그중 최근 일주일 동안 {n}개)" },
    end: ".",
    streak: { other: "{n}일 연속." },
    recent: "최근 단어: {list}.",
    none: "아직 Gadit에 연결된 아이가 없어요. [가족 페이지에서 아이를 추가하고](/family?tab=members) 첫 단어를 함께 찾아보세요.",
  },
  nl: {
    child: "Je kind",
    childEmpty: "nog geen woorden in het notitieboek. Vandaag is een goede dag voor het eerste.",
    childWords: { one: "{n} woord in het notitieboek", other: "{n} woorden in het notitieboek" },
    mine: "Je notitieboek",
    mineEmpty: "nog geen woorden. Vandaag is een goede dag voor het eerste.",
    mineWords: { one: "{n} woord", other: "{n} woorden" },
    week: { other: ", waarvan {n} uit de afgelopen week" },
    end: ".",
    streak: { one: "{n} dag op rij.", other: "{n} dagen op rij." },
    recent: "Nieuwste woorden: {list}.",
    none: "Je hebt nog geen kind aan Gadit gekoppeld. [Voeg een kind toe in je gezinsomgeving](/family?tab=members) en zoek samen het eerste woord op.",
  },
  nr: {
    child: "Umntwana wakho",
    childEmpty: "akukabi namezwi ebhukwini lamezwi. Namhlanje lilanga elihle lelizwi lokuthoma.",
    childWords: { one: "ilizwi eli-{n} ebhukwini lamezwi", other: "amezwi ali-{n} ebhukwini lamezwi" },
    mine: "Ibhuku lakho lamezwi",
    mineEmpty: "akukabi namezwi. Namhlanje lilanga elihle lelizwi lokuthoma.",
    mineWords: { one: "ilizwi eli-{n}", other: "amezwi ali-{n}" },
    week: { one: ", eli-{n} kiwo livela evekeni edlulileko", other: ", ali-{n} kiwo avela evekeni edlulileko" },
    end: ".",
    streak: { one: "Ilanga eli-{n} ngokulandelana.", other: "Amalanga ali-{n} ngokulandelana." },
    recent: "Amezwi wakamuva: {list}.",
    none: "Akukabi khona umntwana omhlanganise ne-Gadit. [Engeza umntwana endaweni yomndeni](/family?tab=members), bese nifuna ilizwi lokuthoma ndawonye.",
  },
  nso: {
    child: "Ngwana wa gago",
    childEmpty: "ga go na mantšu pukung ya mantšu ga bjale. Lehono ke letšatši le lebotse la lentšu la mathomo.",
    childWords: { one: "lentšu le {n} pukung ya mantšu", other: "mantšu a {n} pukung ya mantšu" },
    mine: "Puku ya gago ya mantšu",
    mineEmpty: "ga e na mantšu ga bjale. Lehono ke letšatši le lebotse la lentšu la mathomo.",
    mineWords: { one: "lentšu le {n}", other: "mantšu a {n}" },
    week: { one: ", le {n} la ona le tšwa bekeng ye e fetilego", other: ", a {n} a ona a tšwa bekeng ye e fetilego" },
    end: ".",
    streak: { one: "Letšatši le {n} ka go latelana.", other: "Matšatši a {n} ka go latelana." },
    recent: "Mantšu a moragorago: {list}.",
    none: "Ga se o kopanye ngwana le Gadit ga bjale. [Oketša ngwana karolong ya lapa](/family?tab=members), gomme le nyake lentšu la mathomo mmogo.",
  },
  pl: {
    child: "Twoje dziecko",
    childEmpty: "w zeszycie nie ma jeszcze słów. Dziś jest dobry dzień na pierwsze.",
    childWords: { one: "{n} słowo w zeszycie", few: "{n} słowa w zeszycie", many: "{n} słów w zeszycie", other: "{n} słowa w zeszycie" },
    mine: "Twój zeszyt",
    mineEmpty: "nie ma w nim jeszcze słów. Dziś jest dobry dzień na pierwsze.",
    mineWords: { one: "{n} słowo", few: "{n} słowa", many: "{n} słów", other: "{n} słowa" },
    week: { other: ", w tym {n} z ostatniego tygodnia" },
    end: ".",
    streak: { one: "{n} dzień z rzędu.", few: "{n} dni z rzędu.", many: "{n} dni z rzędu.", other: "{n} dnia z rzędu." },
    recent: "Najnowsze słowa: {list}.",
    none: "Nie połączono jeszcze żadnego dziecka z Gadit. [Dodaj dziecko w sekcji rodziny](/family?tab=members) i wyszukajcie razem pierwsze słowo.",
  },
  pt: {
    child: "O teu filho",
    childEmpty: "ainda não há palavras no caderno. Hoje é um bom dia para a primeira.",
    childWords: { one: "{n} palavra no caderno", other: "{n} palavras no caderno" },
    mine: "O teu caderno",
    mineEmpty: "ainda não tem palavras. Hoje é um bom dia para a primeira.",
    mineWords: { one: "{n} palavra", other: "{n} palavras" },
    week: { other: ", {n} da última semana" },
    end: ".",
    streak: { one: "Sequência de {n} dia.", other: "Sequência de {n} dias." },
    recent: "Últimas palavras: {list}.",
    none: "Ainda não ligaste nenhuma criança ao Gadit. [Adiciona uma criança na área da família](/family?tab=members) e procurem juntos a primeira palavra.",
  },
  ru: {
    child: "Ваш ребёнок",
    childEmpty: "в тетради пока нет слов. Сегодня хороший день для первого.",
    childWords: { one: "{n} слово в тетради", few: "{n} слова в тетради", many: "{n} слов в тетради", other: "{n} слова в тетради" },
    mine: "Ваша тетрадь",
    mineEmpty: "пока нет слов. Сегодня хороший день для первого.",
    mineWords: { one: "{n} слово", few: "{n} слова", many: "{n} слов", other: "{n} слова" },
    week: { other: ", из них {n} за последнюю неделю" },
    end: ".",
    streak: { one: "{n} день подряд.", few: "{n} дня подряд.", many: "{n} дней подряд.", other: "{n} дня подряд." },
    recent: "Последние слова: {list}.",
    none: "Вы ещё не подключили ребёнка к Gadit. [Добавьте ребёнка в разделе семьи](/family?tab=members) и найдите вместе первое слово.",
  },
  sk: {
    child: "Vaše dieťa",
    childEmpty: "v zošite zatiaľ nie sú žiadne slová. Dnes je dobrý deň na prvé slovo.",
    childWords: { one: "{n} slovo v zošite", few: "{n} slová v zošite", many: "{n} slova v zošite", other: "{n} slov v zošite" },
    mine: "Váš zošit",
    mineEmpty: "zatiaľ v ňom nie sú žiadne slová. Dnes je dobrý deň na prvé slovo.",
    mineWords: { one: "{n} slovo", few: "{n} slová", many: "{n} slova", other: "{n} slov" },
    week: { other: ", z toho {n} z posledného týždňa" },
    end: ".",
    streak: { one: "{n} deň po sebe.", few: "{n} dni po sebe.", many: "{n} dňa po sebe.", other: "{n} dní po sebe." },
    recent: "Najnovšie slová: {list}.",
    none: "Zatiaľ ste do Gadit nepridali žiadne dieťa. [Pridajte dieťa v sekcii Rodina](/family?tab=members) a vyhľadajte spolu prvé slovo.",
  },
  ss: {
    child: "Umntfwana wakho",
    childEmpty: "kute emagama encwadzini yemagama okwanyalo. Lamuhla lilanga lelihle leligama lekucala.",
    childWords: { one: "ligama lelingu-{n} encwadzini yemagama", other: "emagama langu-{n} encwadzini yemagama" },
    mine: "Incwadzi yakho yemagama",
    mineEmpty: "kute emagama okwanyalo. Lamuhla lilanga lelihle leligama lekucala.",
    mineWords: { one: "ligama lelingu-{n}", other: "emagama langu-{n}" },
    week: { one: ", lelingu-{n} kuwo livela evikini leliphelile", other: ", langu-{n} kuwo avela evikini leliphelile" },
    end: ".",
    streak: { one: "Lilanga lelingu-{n} ngekulandzelana.", other: "Emalanga langu-{n} ngekulandzelana." },
    recent: "Emagama lamuva nje: {list}.",
    none: "Akukabi khona umntfwana lowuxhumile ku-Gadit. [Engeta umntfwana endzaweni yemndeni](/family?tab=members), bese niseshe ndzawonye ligama lekucala.",
  },
  st: {
    child: "Ngwana wa hao",
    childEmpty: "ha ho so be le mantswe bukaneng ya mantswe. Kajeno ke letsatsi le letle bakeng sa lentswe la pele.",
    childWords: { one: "lentswe le {n} bukaneng ya mantswe", other: "mantswe a {n} bukaneng ya mantswe" },
    mine: "Bukana ya hao ya mantswe",
    mineEmpty: "ha e so be le mantswe. Kajeno ke letsatsi le letle bakeng sa lentswe la pele.",
    mineWords: { one: "lentswe le {n}", other: "mantswe a {n}" },
    week: { one: ", le {n} la ona le tswa bekeng e fetileng", other: ", a {n} a ona a tswa bekeng e fetileng" },
    end: ".",
    streak: { one: "Letsatsi le {n} ka tatellano.", other: "Matsatsi a {n} ka tatellano." },
    recent: "Mantswe a morao tjena: {list}.",
    none: "Ha o so hokele ngwana le Gadit. [Eketsa ngwana karolong ya lelapa](/family?tab=members), mme le batle lentswe la pele mmoho.",
  },
  sw: {
    child: "Mtoto wako",
    childEmpty: "bado hakuna maneno kwenye daftari. Leo ni siku nzuri ya kuanza na neno la kwanza.",
    childWords: { one: "neno {n} kwenye daftari", other: "maneno {n} kwenye daftari" },
    mine: "Daftari lako",
    mineEmpty: "bado halina maneno. Leo ni siku nzuri ya kuanza na neno la kwanza.",
    mineWords: { one: "neno {n}", other: "maneno {n}" },
    week: { one: ", {n} kati ya hayo ni la wiki iliyopita", other: ", {n} kati ya hayo ni ya wiki iliyopita" },
    end: ".",
    streak: { other: "Siku {n} mfululizo." },
    recent: "Maneno ya karibuni: {list}.",
    none: "Bado hujaunganisha mtoto na Gadit. [Ongeza mtoto kwenye sehemu ya familia](/family?tab=members), kisha tafuteni pamoja neno la kwanza.",
  },
  th: {
    child: "ลูกของคุณ",
    childEmpty: "ยังไม่มีคำในสมุด วันนี้เป็นวันที่ดีสำหรับคำแรก",
    childWords: { other: "ในสมุดมี {n} คำ" },
    mine: "สมุดของคุณ",
    mineEmpty: "ยังไม่มีคำ วันนี้เป็นวันที่ดีสำหรับคำแรก",
    mineWords: { other: "{n} คำ" },
    week: { other: " ในจำนวนนี้ {n} คำมาจากสัปดาห์ที่ผ่านมา" },
    end: "",
    streak: { other: "ต่อเนื่อง {n} วัน" },
    recent: "คำล่าสุด: {list}",
    none: "คุณยังไม่ได้เชื่อมต่อลูกกับ Gadit [เพิ่มลูกในส่วนครอบครัว](/family?tab=members) แล้วค้นหาคำแรกด้วยกัน",
  },
  tn: {
    child: "Ngwana wa gago",
    childEmpty: "ga go ise go nne le mafoko mo bukaneng ya mafoko. Gompieno ke letsatsi le lentle la lefoko la ntlha.",
    childWords: { one: "lefoko le le {n} mo bukaneng ya mafoko", other: "mafoko a le {n} mo bukaneng ya mafoko" },
    mine: "Bukana ya gago ya mafoko",
    mineEmpty: "ga e ise e nne le mafoko. Gompieno ke letsatsi le lentle la lefoko la ntlha.",
    mineWords: { one: "lefoko le le {n}", other: "mafoko a le {n}" },
    week: { one: ", le le {n} la one le tswa mo bekeng e e fetileng", other: ", a le {n} a one a tswa mo bekeng e e fetileng" },
    end: ".",
    streak: { one: "Tatelano ya letsatsi le le {n}.", other: "Tatelano ya malatsi a le {n}." },
    recent: "Mafoko a bosheng: {list}.",
    none: "Ga o ise o golaganye ngwana le Gadit. [Oketsa ngwana mo karolong ya lelapa](/family?tab=members), mme lo batle lefoko la ntlha mmogo.",
  },
  tr: {
    child: "Çocuğunuz",
    childEmpty: "Defterde henüz kelime yok. Bugün ilk kelime için güzel bir gün.",
    childWords: { other: "Defterde {n} kelime" },
    mine: "Defteriniz",
    mineEmpty: "Henüz kelime yok. Bugün ilk kelime için güzel bir gün.",
    mineWords: { other: "{n} kelime" },
    week: { other: ", bunların {n} tanesi son haftadan" },
    end: ".",
    streak: { other: "{n} günlük seri." },
    recent: "Son kelimeler: {list}.",
    none: "Henüz Gadit'e bir çocuk bağlamadınız. [Aile alanında bir çocuk ekleyin](/family?tab=members) ve ilk kelimeyi birlikte arayın.",
  },
  ts: {
    child: "N'wana wa n'wina",
    childEmpty: "a ku si va na marito ebukwini ya marito. Namuntlha i siku lerinene ra rito ro sungula.",
    childWords: { one: "rito ra {n} ebukwini ya marito", other: "marito ya {n} ebukwini ya marito" },
    mine: "Buku ya n'wina ya marito",
    mineEmpty: "a ku si va na marito. Namuntlha i siku lerinene ra rito ro sungula.",
    mineWords: { one: "rito ra {n}", other: "marito ya {n}" },
    week: { one: ", ra {n} eka wona ri huma evhikini leri hundzeke", other: ", ya {n} eka wona ya huma evhikini leri hundzeke" },
    end: ".",
    streak: { one: "Siku ra {n} hi ku landzelelana.", other: "Masiku ya {n} hi ku landzelelana." },
    recent: "Marito ya sweswinyana: {list}.",
    none: "A mi si hlanganisa n'wana na Gadit. [Engetelani n'wana eka xiyenge xa ndyangu](/family?tab=members), kutani mi lava rito ro sungula swin'we.",
  },
  uk: {
    child: "Ваша дитина",
    childEmpty: "у зошиті ще немає слів. Сьогодні гарний день для першого.",
    childWords: { one: "{n} слово в зошиті", few: "{n} слова в зошиті", many: "{n} слів у зошиті", other: "{n} слова в зошиті" },
    mine: "Ваш зошит",
    mineEmpty: "у ньому ще немає слів. Сьогодні гарний день для першого.",
    mineWords: { one: "{n} слово", few: "{n} слова", many: "{n} слів", other: "{n} слова" },
    week: { other: ", з них {n} за останній тиждень" },
    end: ".",
    streak: { one: "{n} день поспіль.", few: "{n} дні поспіль.", many: "{n} днів поспіль.", other: "{n} дня поспіль." },
    recent: "Останні слова: {list}.",
    none: "Ви ще не підключили дитину до Gadit. [Додайте дитину в розділі родини](/family?tab=members) і знайдіть разом перше слово.",
  },
  ve: {
    child: "Ṅwana waṋu",
    childEmpty: "a hu athu u vha na maipfi kha bugu ya maipfi. Ṋamusi ndi ḓuvha ḽavhuḓi ḽa ipfi ḽa u thoma.",
    childWords: { one: "ipfi ḽa {n} kha bugu ya maipfi", other: "maipfi a {n} kha bugu ya maipfi" },
    mine: "Bugu yaṋu ya maipfi",
    mineEmpty: "a i athu u vha na maipfi. Ṋamusi ndi ḓuvha ḽavhuḓi ḽa ipfi ḽa u thoma.",
    mineWords: { one: "ipfi ḽa {n}", other: "maipfi a {n}" },
    week: { one: ", ḽa {n} kha ao ḽo bva vhegeni yo fhiraho", other: ", a {n} kha ao o bva vhegeni yo fhiraho" },
    end: ".",
    streak: { one: "Ḓuvha ḽa {n} nga u tevhekana.", other: "Maḓuvha a {n} nga u tevhekana." },
    recent: "Maipfi a zwenezwino: {list}.",
    none: "A ni athu u ṱumanya ṅwana na Gadit. [Engedzani ṅwana kha tshipiḓa tsha muṱa](/family?tab=members), ni ṱoḓe ipfi ḽa u thoma nga u ṱanganela.",
  },
  vi: {
    child: "Con bạn",
    childEmpty: "chưa có từ nào trong sổ tay. Hôm nay là ngày đẹp để bắt đầu từ đầu tiên.",
    childWords: { other: "{n} từ trong sổ tay" },
    mine: "Sổ tay của bạn",
    mineEmpty: "chưa có từ nào. Hôm nay là ngày đẹp để bắt đầu từ đầu tiên.",
    mineWords: { other: "{n} từ" },
    week: { other: ", trong đó {n} từ của tuần vừa qua" },
    end: ".",
    streak: { other: "Chuỗi {n} ngày liên tiếp." },
    recent: "Những từ mới nhất: {list}.",
    none: "Bạn chưa kết nối con nào với Gadit. [Thêm con trong khu vực gia đình](/family?tab=members), rồi cùng nhau tra từ đầu tiên.",
  },
  xh: {
    child: "Umntwana wakho",
    childEmpty: "akukabikho magama encwadini yamagama okwangoku. Namhlanje lusuku oluhle lwegama lokuqala.",
    childWords: { one: "igama eli-{n} encwadini yamagama", other: "amagama angama-{n} encwadini yamagama" },
    mine: "Incwadi yakho yamagama",
    mineEmpty: "akukabikho magama okwangoku. Namhlanje lusuku oluhle lwegama lokuqala.",
    mineWords: { one: "igama eli-{n}", other: "amagama angama-{n}" },
    week: { one: ", eli-{n} kuwo livela kwiveki egqithileyo", other: ", angama-{n} kuwo avela kwiveki egqithileyo" },
    end: ".",
    streak: { one: "Uthotho losuku olu-{n}.", other: "Uthotho lweentsuku ezi-{n}." },
    recent: "Amagama akutshanje: {list}.",
    none: "Akukabikho mntwana umdibanisileyo kwi-Gadit. [Yongeza umntwana kwicandelo losapho](/family?tab=members), uze nikhangele igama lokuqala kunye.",
  },
  "zh-CN": {
    child: "你的孩子",
    childEmpty: "生词本里还没有词。今天正适合查第一个词。",
    childWords: { other: "生词本里有 {n} 个词" },
    mine: "你的生词本",
    mineEmpty: "还没有词。今天正适合查第一个词。",
    mineWords: { other: "{n} 个词" },
    week: { other: "，其中 {n} 个是最近一周加的" },
    end: "。",
    streak: { other: "连续 {n} 天。" },
    recent: "最近的词：{list}。",
    listSep: "、",
    gap: "",
    colon: "：",
    none: "你还没有把孩子连接到 Gadit。[在家庭页面添加孩子](/family?tab=members)，然后一起查第一个词。",
  },
  "zh-TW": {
    child: "你的孩子",
    childEmpty: "生詞本裡還沒有詞。今天正適合查第一個詞。",
    childWords: { other: "生詞本裡有 {n} 個詞" },
    mine: "你的生詞本",
    mineEmpty: "還沒有詞。今天正適合查第一個詞。",
    mineWords: { other: "{n} 個詞" },
    week: { other: "，其中 {n} 個是最近一週加的" },
    end: "。",
    streak: { other: "連續 {n} 天。" },
    recent: "最近的詞：{list}。",
    listSep: "、",
    gap: "",
    colon: "：",
    none: "你還沒有把孩子連結到 Gadit。[在家庭頁面新增孩子](/family?tab=members)，然後一起查第一個詞。",
  },
  zu: {
    child: "Ingane yakho",
    childEmpty: "awekho amagama encwadini yamagama okwamanje. Namuhla wusuku oluhle lwegama lokuqala.",
    childWords: { one: "igama elingu-{n} encwadini yamagama", other: "amagama angu-{n} encwadini yamagama" },
    mine: "Incwadi yakho yamagama",
    mineEmpty: "awekho amagama okwamanje. Namuhla wusuku oluhle lwegama lokuqala.",
    mineWords: { one: "igama elingu-{n}", other: "amagama angu-{n}" },
    week: { one: ", elingu-{n} kuwo livela esontweni eledlule", other: ", angu-{n} kuwo avela esontweni eledlule" },
    end: ".",
    streak: { one: "Usuku olungu-{n} ngokulandelana.", other: "Izinsuku ezingu-{n} ngokulandelana." },
    recent: "Amagama akamuva: {list}.",
    none: "Ayikho ingane osuyixhumile ku-Gadit okwamanje. [Engeza ingane endaweni yomndeni](/family?tab=members), bese nisesha ndawonye igama lokuqala.",
  },
};

function pick(lang: string, p: Plural, n: number): string {
  let form: string = "other";
  try {
    form = new Intl.PluralRules(lang).select(n);
  } catch {
    /* unknown locale: other */
  }
  const t = (p as Record<string, string | undefined>)[form] ?? p.other;
  return t.replaceAll("{n}", String(n));
}

type Nums = { total: number; week: number; streak: number; recent: string[] };

/** One child's line in the Family email, or null when the language has no copy. */
export function childLineIntl(lang: string, name: string, n: Nums): string | null {
  const c = SUMMARY_COPY[lang];
  if (!c) return null;
  const who = name || c.child;
  const colon = c.colon ?? ":";
  const gap = c.gap ?? " ";
  if (!n.total) return `**${who}${colon}** ${c.childEmpty}`;
  const week = n.week ? pick(lang, c.week, n.week) : "";
  const streak = n.streak > 1 ? gap + pick(lang, c.streak, n.streak) : "";
  const recent = n.recent.length ? gap + c.recent.replace("{list}", n.recent.join(c.listSep ?? ", ")) : "";
  return `**${who}${colon}** ${pick(lang, c.childWords, n.total)}${week}${c.end}${streak}${recent}`;
}

/** The "no child connected" block, or null when the language has no copy. */
export function noChildIntl(lang: string): string | null {
  return SUMMARY_COPY[lang]?.none ?? null;
}

/** The individual's block, or null when the language has no copy. */
export function mineIntl(lang: string, n: Nums): string | null {
  const c = SUMMARY_COPY[lang];
  if (!c) return null;
  const colon = c.colon ?? ":";
  if (!n.total) return `**${c.mine}${colon}** ${c.mineEmpty}`;
  const week = n.week ? pick(lang, c.week, n.week) : "";
  const streak = n.streak > 1 ? `\n${pick(lang, c.streak, n.streak)}` : "";
  const recent = n.recent.length ? `\n${c.recent.replace("{list}", n.recent.join(c.listSep ?? ", "))}` : "";
  return `**${c.mine}${colon}** ${pick(lang, c.mineWords, n.total)}${week}${c.end}${streak}${recent}`;
}
