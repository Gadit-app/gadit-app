"use client";

import { WaitText } from "@/components/WaitText";
import { useEffect, useState } from "react";
import Link from "next/link";
import { EarningsCalculator } from "./EarningsCalculator";
import { fillOffer, offerCopy, offerValues } from "@/lib/partner-offer-copy";
import { useLang } from "@/lib/lang-context";
import { LangSwitcher } from "@/components/design/LangSwitcher";
import { useHref } from "@/lib/href";
import { BackLink } from "@/components/BackLink";
import { LANGUAGES, langNameIn, type Lang } from "@/lib/i18n";

// Commission rate line labels ("25% year one · 10% for life").
const RATE_YEAR_ONE_COPY: Record<Lang, string> = {
  en: "year one",
  he: "שנה ראשונה",
  ar: "السنة الأولى",
  ru: "первый год",
  es: "primer año",
  pt: "primeiro ano",
  fr: "la première année",
  de: "im ersten Jahr",
  cs: "první rok",
  sk: "prvý rok",
  it: "primo anno",
  ja: "初年度",
  hi: "पहला साल",
  am: "የመጀመሪያ ዓመት",
  uk: "перший рік",
  tr: "ilk yıl",
  pl: "pierwszy rok",
  fa: "سال اول",
  id: "tahun pertama",
  nl: "eerste jaar",
  el: "πρώτο έτος",
  zu: "unyaka wokuqala",
  vi: "năm đầu",
  fil: "unang taon",
  af: "eerste jaar",
  sw: "mwaka wa kwanza",
  "zh-CN": "首年",
  "zh-TW": "首年",
  ko: "첫해",
  th: "ปีแรก",
  bn: "প্রথম বছর",
  da: "første år",
  hu: "első év",
  xh: "unyaka wokuqala",
  nso: "ngwaga wa mathomo",
  tn: "ngwaga wa ntlha",
  st: "selemo sa pele",
  ts: "lembe ro sungula",
  ss: "umnyaka wekucala",
  ve: "ṅwaha wa u thoma",
  nr: "umnyaka wokuthoma",
};

// Lifetime commission label.
const RATE_LIFETIME_COPY: Record<Lang, string> = {
  en: "for life",
  he: "לכל החיים",
  ar: "مدى الحياة",
  ru: "пожизненно",
  es: "de por vida",
  pt: "vitalício",
  fr: "à vie",
  de: "lebenslang",
  cs: "doživotně",
  sk: "doživotne",
  it: "a vita",
  ja: "永続",
  hi: "हमेशा के लिए",
  am: "ለዘለቄታው",
  uk: "довічно",
  tr: "ömür boyu",
  pl: "dożywotnio",
  fa: "مادام‌العمر",
  id: "seumur hidup",
  nl: "levenslang",
  el: "εφ' όρου ζωής",
  zu: "impilo yonke",
  vi: "trọn đời",
  fil: "habambuhay",
  af: "lewenslank",
  sw: "maisha yote",
  "zh-CN": "终身",
  "zh-TW": "終身",
  ko: "평생",
  th: "ตลอดชีพ",
  bn: "আজীবন",
  da: "livstid",
  hu: "élethosszig",
  xh: "ubomi bonke",
  nso: "bophelo ka moka",
  tn: "botshelo jotlhe",
  st: "bophelo bohle",
  ts: "vutomi hinkwabyo",
  ss: "imphilo yonkhe",
  ve: "vhutshilo hoṱhe",
  nr: "ipilo yoke",
};

/**
 * Native partner dashboard. Reads the `t` token from the URL (set in the
 * welcome email), fetches /api/partner/stats, and shows the referral
 * link, live counters, and an earnings breakdown by currency.
 *
 * Self-contained inline styling (no shared shell) so a partner who isn't
 * a Gadit user still gets a clean, on-brand page.
 */

type Bucket = { pending: number; released: number; paid: number };
type Referral = { maskedId: string; joinedAt: string; totalMinor: number; currency: string; status: "pending" | "available" | "paid"; availableAt: string | null };
type Payout = { nextPayoutDate: string };
type Stats = {
  name: string;
  code: string;
  tier: "standard" | "founder";
  rateYearOne: number;
  rateLifetime: number;
  status: string;
  payoutEmail?: string | null;
  link: string;
  clicks: number;
  signups: number;
  payingCustomers: number;
  commissionCount: number;
  earnings: Record<string, Bucket>;
  referrals?: Referral[];
  payout?: Payout;
  earnedTier?: { threshold: number; rate: number; reached: boolean };
  firstSaleBonus?: { active: boolean; until: string; earned: boolean };
};

// Section-10 additions (account status, conversion, payout, referrals
// table). Kept in a small side-dict with an EN fallback so we don't have to
// re-translate them into all 14 COPY blocks tonight — the long-tail EN
// fallback pattern used elsewhere in the app.
const MORE: Record<string, {
  statusActive: string; statusPending: string; statusSuspended: string;
  ofClicks: string; ofSignups: string;
  payoutTitle: string; nextPayout: string; payoutNote: string;
  refTitle: string; refCustomer: string; refJoined: string; refCommission: string;
  stPending: string; stAvailable: string; stPaid: string; refEmpty: string;
  greetMorning: string; greetNoon: string; greetEvening: string; greetNight: string;
  linkIndividuals: string;
  tabHome: string; tabMarketing: string; tabPayments: string;
  howEarnTitle: string;
  mktMsgTitle: string; mktMsgHint: string; tmpl1: string; tmpl2: string; tmpl3: string;
  copyMsg: string; copiedMsg: string;
  creativesTitle: string; creativesHint: string; download: string;
  payoutEmailTitle: string; payoutEmailHint: string; payoutEmailPh: string;
  saveBtn: string; savedBtn: string; emailInvalid: string;
}> = {
  en: {
    statusActive: "Active", statusPending: "Pending", statusSuspended: "Paused",
    ofClicks: "of clicks", ofSignups: "of signups",
    payoutTitle: "Payout", nextPayout: "Next payout", payoutNote: "Everything available by then is sent to your PayPal account, with no minimum.",
    refTitle: "Who signed up through you", refCustomer: "Customer", refJoined: "Joined", refCommission: "Commission",
    stPending: "Pending", stAvailable: "Available", stPaid: "Paid", refEmpty: "No paying referrals yet. Share your link to get your first.",
    greetMorning: "Good morning", greetNoon: "Good afternoon", greetEvening: "Good evening", greetNight: "Good night",
    linkIndividuals: "Individuals",
    tabHome: "Home", tabMarketing: "Marketing", tabPayments: "Payouts",
    howEarnTitle: "How you earn",
    mktMsgTitle: "Ready-to-send messages", mktMsgHint: "Copy, paste and share. Your personal link is already inside.",
    tmpl1: "I found a tool that explains every word to kids in a language they understand and helps them keep up with schoolwork. Worth a look: {link}",
    tmpl2: "For a child who struggles to understand words while reading: Gadit explains every word all the way through, with examples and a picture. Link: {link}",
    tmpl3: "Gadit is a dictionary that explains every word in a child's own language and builds their vocabulary. 14 days free: {link}",
    copyMsg: "Copy message", copiedMsg: "Copied ✓",
    creativesTitle: "Images to share", creativesHint: "Download and post on social, or send to your group.",
    download: "Download",
    payoutEmailTitle: "PayPal for payouts", payoutEmailHint: "Where we send your commission. You can change it anytime.",
    payoutEmailPh: "you@example.com", saveBtn: "Save", savedBtn: "Saved ✓", emailInvalid: "That doesn't look like a valid email.",
  },
  he: {
    statusActive: "פעיל", statusPending: "ממתין", statusSuspended: "מושהה",
    ofClicks: "מהקליקים", ofSignups: "מההרשמות",
    payoutTitle: "תשלום", nextPayout: "תשלום הבא", payoutNote: "כל מה שזמין עד אז נשלח לחשבון ה-PayPal שלכם, בלי סכום מינימום.",
    refTitle: "מי נרשם דרככם", refCustomer: "לקוח", refJoined: "הצטרף", refCommission: "עמלה",
    stPending: "בהמתנה", stAvailable: "זמין", stPaid: "שולם", refEmpty: "עדיין אין הפניות משלמות. אפשר לשתף את הקישור כדי לקבל את הראשונה.",
    greetMorning: "בוקר טוב", greetNoon: "צהריים טובים", greetEvening: "ערב טוב", greetNight: "לילה טוב",
    linkIndividuals: "ליחידים",
    tabHome: "לוח בית", tabMarketing: "חומרים שיווקיים", tabPayments: "תשלומים",
    howEarnTitle: "איך מרוויחים",
    mktMsgTitle: "הודעות מוכנות לשליחה", mktMsgHint: "להעתיק, להדביק ולשתף. הקישור האישי שלכם כבר בפנים.",
    tmpl1: "מצאתי כלי שמסביר כל מילה לילדים בשפה שהם מבינים ועוזר להם עם הלימודים. שווה להיכנס: {link}",
    tmpl2: "לילד שמתקשה להבין מילים בקריאה: Gadit מסביר כל מילה עד הסוף, עם דוגמאות ותמונה. קישור: {link}",
    tmpl3: "Gadit הוא מילון שמסביר כל מילה בשפה של הילד ובונה אוצר מילים. יש 14 ימי ניסיון חינם: {link}",
    copyMsg: "העתקת ההודעה", copiedMsg: "הועתק ✓",
    creativesTitle: "תמונות לשיתוף", creativesHint: "אפשר להוריד ולפרסם ברשתות, או לשלוח לקבוצה.",
    download: "הורדה",
    payoutEmailTitle: "PayPal לתשלום", payoutEmailHint: "לכאן נשלח את העמלה שלכם. אפשר לשנות בכל רגע.",
    payoutEmailPh: "you@example.com", saveBtn: "שמירה", savedBtn: "נשמר ✓", emailInvalid: "זה לא נראה כמו אימייל תקין.",
  },
  ar: { statusActive: "نشط", statusPending: "قيد الانتظار", statusSuspended: "متوقف مؤقتاً", ofClicks: "من النقرات", ofSignups: "من التسجيلات", payoutTitle: "الدفعة", nextPayout: "الدفعة القادمة", payoutNote: "كل ما يكون متاحًا بحلول ذلك الوقت يُرسل إلى حساب PayPal الخاص بك، من دون حد أدنى.", refTitle: "من سجّل عن طريقك", refCustomer: "العميل", refJoined: "انضم", refCommission: "العمولة", stPending: "قيد الانتظار", stAvailable: "متاح", stPaid: "مدفوع", refEmpty: "لا توجد إحالات مدفوعة بعد. شارك رابطك لتحصل على أول إحالة.", greetMorning: "صباح الخير", greetNoon: "طاب يومك", greetEvening: "مساء الخير", greetNight: "طابت ليلتك", linkIndividuals: "الأفراد", tabHome: "الرئيسية", tabMarketing: "التسويق", tabPayments: "الدفعات", howEarnTitle: "كيف تربح", mktMsgTitle: "رسائل جاهزة للإرسال", mktMsgHint: "انسخ، الصق، وشارك. رابطك الشخصي موجود بالفعل بداخلها.", tmpl1: "وجدت أداة تشرح كل كلمة للأطفال بلغة يفهمونها وتساعدهم على مواكبة دروسهم. تستحق النظر: {link}", tmpl2: "لطفل يجد صعوبة في فهم الكلمات أثناء القراءة: Gadit يشرح كل كلمة حتى النهاية، مع أمثلة وصورة. الرابط: {link}", tmpl3: "Gadit قاموس يشرح كل كلمة بلغة الطفل نفسها ويبني حصيلته اللغوية. 14 يوماً مجاناً: {link}", copyMsg: "نسخ الرسالة", copiedMsg: "تم النسخ ✓", creativesTitle: "صور للمشاركة", creativesHint: "نزّلها وانشرها على وسائل التواصل، أو أرسلها إلى مجموعتك.", download: "تنزيل", payoutEmailTitle: "PayPal للدفعات", payoutEmailHint: "المكان الذي نرسل إليه عمولتك. يمكنك تغييره في أي وقت.", payoutEmailPh: "you@example.com", saveBtn: "حفظ", savedBtn: "تم الحفظ ✓", emailInvalid: "هذا لا يبدو بريداً إلكترونياً صالحاً." },
  ru: { statusActive: "Активен", statusPending: "В ожидании", statusSuspended: "Приостановлено", ofClicks: "от кликов", ofSignups: "от регистраций", payoutTitle: "Выплата", nextPayout: "Следующая выплата", payoutNote: "Все, что будет доступно к тому времени, мы отправим на ваш счет PayPal без минимальной суммы.", refTitle: "Кто зарегистрировался по вашей ссылке", refCustomer: "Клиент", refJoined: "Присоединился", refCommission: "Комиссия", stPending: "В ожидании", stAvailable: "Доступно", stPaid: "Выплачено", refEmpty: "Пока нет платных рефералов. Поделитесь ссылкой, чтобы получить первого.", greetMorning: "Доброе утро", greetNoon: "Добрый день", greetEvening: "Добрый вечер", greetNight: "Доброй ночи", linkIndividuals: "Частные лица", tabHome: "Главная", tabMarketing: "Маркетинг", tabPayments: "Выплаты", howEarnTitle: "Как вы зарабатываете", mktMsgTitle: "Готовые сообщения", mktMsgHint: "Скопируйте, вставьте и поделитесь. Ваша личная ссылка уже внутри.", tmpl1: "Я нашёл инструмент, который объясняет детям каждое слово на понятном им языке и помогает не отставать в учёбе. Стоит взглянуть: {link}", tmpl2: "Для ребёнка, которому трудно понимать слова при чтении: Gadit объясняет каждое слово до конца, с примерами и картинкой. Ссылка: {link}", tmpl3: "Gadit это словарь, который объясняет каждое слово на родном языке ребёнка и расширяет его словарный запас. 14 дней бесплатно: {link}", copyMsg: "Копировать сообщение", copiedMsg: "Скопировано ✓", creativesTitle: "Изображения для публикации", creativesHint: "Скачайте и опубликуйте в соцсетях или отправьте в свою группу.", download: "Скачать", payoutEmailTitle: "PayPal для выплат", payoutEmailHint: "Куда мы отправляем вашу комиссию. Вы можете изменить это в любое время.", payoutEmailPh: "you@example.com", saveBtn: "Сохранить", savedBtn: "Сохранено ✓", emailInvalid: "Это не похоже на действующий адрес электронной почты." },
  es: { statusActive: "Activo", statusPending: "Pendiente", statusSuspended: "Pausado", ofClicks: "de los clics", ofSignups: "de los registros", payoutTitle: "Pago", nextPayout: "Próximo pago", payoutNote: "Todo lo que esté disponible para entonces se envía a tu cuenta de PayPal, sin mínimo.", refTitle: "Quién se registró a través de ti", refCustomer: "Cliente", refJoined: "Se unió", refCommission: "Comisión", stPending: "Pendiente", stAvailable: "Disponible", stPaid: "Pagado", refEmpty: "Aún no tienes referidos de pago. Comparte tu enlace para conseguir el primero.", greetMorning: "Buenos días", greetNoon: "Buenas tardes", greetEvening: "Buenas noches", greetNight: "Buenas noches", linkIndividuals: "Particulares", tabHome: "Inicio", tabMarketing: "Marketing", tabPayments: "Pagos", howEarnTitle: "Cómo ganas", mktMsgTitle: "Mensajes listos para enviar", mktMsgHint: "Copia, pega y comparte. Tu enlace personal ya está dentro.", tmpl1: "Encontré una herramienta que explica cada palabra a los niños en un idioma que entienden y les ayuda a seguir el ritmo del colegio. Vale la pena echarle un vistazo: {link}", tmpl2: "Para un niño al que le cuesta entender las palabras mientras lee: Gadit explica cada palabra hasta el final, con ejemplos y una imagen. Enlace: {link}", tmpl3: "Gadit es un diccionario que explica cada palabra en el idioma del propio niño y amplía su vocabulario. 14 días gratis: {link}", copyMsg: "Copiar mensaje", copiedMsg: "Copiado ✓", creativesTitle: "Imágenes para compartir", creativesHint: "Descárgalas y publícalas en redes, o envíalas a tu grupo.", download: "Descargar", payoutEmailTitle: "PayPal para los pagos", payoutEmailHint: "Adónde enviamos tu comisión. Puedes cambiarlo cuando quieras.", payoutEmailPh: "you@example.com", saveBtn: "Guardar", savedBtn: "Guardado ✓", emailInvalid: "Esto no parece un correo electrónico válido." },
  pt: { statusActive: "Ativo", statusPending: "Pendente", statusSuspended: "Pausado", ofClicks: "dos cliques", ofSignups: "das inscrições", payoutTitle: "Pagamento", nextPayout: "Próximo pagamento", payoutNote: "Tudo o que estiver disponível até lá será enviado para sua conta do PayPal, sem valor mínimo.", refTitle: "Quem se inscreveu pelo seu link", refCustomer: "Cliente", refJoined: "Entrou", refCommission: "Comissão", stPending: "Pendente", stAvailable: "Disponível", stPaid: "Pago", refEmpty: "Ainda não há indicações pagas. Compartilhe seu link para conseguir a primeira.", greetMorning: "Bom dia", greetNoon: "Boa tarde", greetEvening: "Boa noite", greetNight: "Boa noite", linkIndividuals: "Individuais", tabHome: "Início", tabMarketing: "Marketing", tabPayments: "Pagamentos", howEarnTitle: "Como você ganha", mktMsgTitle: "Mensagens prontas para enviar", mktMsgHint: "Copie, cole e compartilhe. Seu link pessoal já está incluído.", tmpl1: "Encontrei uma ferramenta que explica cada palavra para as crianças numa linguagem que elas entendem e ajuda a acompanhar as aulas. Vale a pena conferir: {link}", tmpl2: "Para uma criança que tem dificuldade em entender as palavras ao ler: o Gadit explica cada palavra até o fim, com exemplos e uma imagem. Link: {link}", tmpl3: "O Gadit é um dicionário que explica cada palavra na língua da própria criança e amplia seu vocabulário. 14 dias grátis: {link}", copyMsg: "Copiar mensagem", copiedMsg: "Copiado ✓", creativesTitle: "Imagens para compartilhar", creativesHint: "Baixe e publique nas redes sociais, ou envie para o seu grupo.", download: "Baixar", payoutEmailTitle: "PayPal para pagamentos", payoutEmailHint: "Para onde enviamos sua comissão. Você pode alterar quando quiser.", payoutEmailPh: "you@example.com", saveBtn: "Salvar", savedBtn: "Salvo ✓", emailInvalid: "Isso não parece um e-mail válido." },
  fr: { statusActive: "Actif", statusPending: "En attente", statusSuspended: "En pause", ofClicks: "des clics", ofSignups: "des inscriptions", payoutTitle: "Paiement", nextPayout: "Prochain paiement", payoutNote: "Tout ce qui sera disponible d’ici là sera envoyé sur votre compte PayPal, sans minimum.", refTitle: "Qui s'est inscrit grâce à vous", refCustomer: "Client", refJoined: "Inscription", refCommission: "Commission", stPending: "En attente", stAvailable: "Disponible", stPaid: "Payé", refEmpty: "Aucun filleul payant pour l'instant. Partagez votre lien pour obtenir le premier.", greetMorning: "Bonjour", greetNoon: "Bon après-midi", greetEvening: "Bonsoir", greetNight: "Bonne nuit", linkIndividuals: "Particuliers", tabHome: "Accueil", tabMarketing: "Marketing", tabPayments: "Paiements", howEarnTitle: "Comment vous gagnez", mktMsgTitle: "Messages prêts à envoyer", mktMsgHint: "Copiez, collez et partagez. Votre lien personnel est déjà à l'intérieur.", tmpl1: "J'ai trouvé un outil qui explique chaque mot aux enfants dans une langue qu'ils comprennent et les aide à suivre à l'école. Ça vaut le coup d'œil : {link}", tmpl2: "Pour un enfant qui a du mal à comprendre les mots en lisant : Gadit explique chaque mot jusqu'au bout, avec des exemples et une image. Lien : {link}", tmpl3: "Gadit est un dictionnaire qui explique chaque mot dans la langue de l'enfant et enrichit son vocabulaire. 14 jours gratuits : {link}", copyMsg: "Copier le message", copiedMsg: "Copié ✓", creativesTitle: "Images à partager", creativesHint: "Téléchargez-les et publiez-les sur les réseaux, ou envoyez-les à votre groupe.", download: "Télécharger", payoutEmailTitle: "PayPal pour les paiements", payoutEmailHint: "Où nous envoyons votre commission. Vous pouvez le modifier à tout moment.", payoutEmailPh: "you@example.com", saveBtn: "Enregistrer", savedBtn: "Enregistré ✓", emailInvalid: "Cela ne ressemble pas à une adresse e-mail valide." },
  de: { statusActive: "Aktiv", statusPending: "Ausstehend", statusSuspended: "Pausiert", ofClicks: "der Klicks", ofSignups: "der Anmeldungen", payoutTitle: "Auszahlung", nextPayout: "Nächste Auszahlung", payoutNote: "Alles, was bis dahin verfügbar ist, wird ohne Mindestbetrag an dein PayPal-Konto gesendet.", refTitle: "Wer sich über dich angemeldet hat", refCustomer: "Kunde", refJoined: "Beigetreten", refCommission: "Provision", stPending: "Ausstehend", stAvailable: "Verfügbar", stPaid: "Ausgezahlt", refEmpty: "Noch keine zahlenden Empfehlungen. Teile deinen Link, um die erste zu bekommen.", greetMorning: "Guten Morgen", greetNoon: "Guten Tag", greetEvening: "Guten Abend", greetNight: "Gute Nacht", linkIndividuals: "Einzelpersonen", tabHome: "Start", tabMarketing: "Marketing", tabPayments: "Auszahlungen", howEarnTitle: "So verdienst du", mktMsgTitle: "Fertige Nachrichten zum Senden", mktMsgHint: "Kopieren, einfügen und teilen. Dein persönlicher Link ist schon enthalten.", tmpl1: "Ich habe ein Tool gefunden, das Kindern jedes Wort in einer Sprache erklärt, die sie verstehen, und ihnen hilft, in der Schule mitzuhalten. Einen Blick wert: {link}", tmpl2: "Für ein Kind, das beim Lesen Mühe hat, Wörter zu verstehen: Gadit erklärt jedes Wort bis zum Ende, mit Beispielen und einem Bild. Link: {link}", tmpl3: "Gadit ist ein Wörterbuch, das jedes Wort in der eigenen Sprache des Kindes erklärt und seinen Wortschatz aufbaut. 14 Tage kostenlos: {link}", copyMsg: "Nachricht kopieren", copiedMsg: "Kopiert ✓", creativesTitle: "Bilder zum Teilen", creativesHint: "Lade sie herunter und poste sie in sozialen Netzwerken, oder sende sie an deine Gruppe.", download: "Herunterladen", payoutEmailTitle: "PayPal für Auszahlungen", payoutEmailHint: "Wohin wir deine Provision senden. Du kannst es jederzeit ändern.", payoutEmailPh: "you@example.com", saveBtn: "Speichern", savedBtn: "Gespeichert ✓", emailInvalid: "Das sieht nicht nach einer gültigen E-Mail-Adresse aus." },
  cs: { statusActive: "Aktivní", statusPending: "Čeká se", statusSuspended: "Pozastaveno", ofClicks: "z kliknutí", ofSignups: "z registrací", payoutTitle: "Výplata", nextPayout: "Další výplata", payoutNote: "Vše, co bude do té doby k dispozici, odešleme na váš účet PayPal bez minimální částky.", refTitle: "Kdo se zaregistroval přes vás", refCustomer: "Zákazník", refJoined: "Připojil se", refCommission: "Provize", stPending: "Čeká se", stAvailable: "K dispozici", stPaid: "Vyplaceno", refEmpty: "Zatím žádná placená doporučení. Sdílejte svůj odkaz a získejte první.", greetMorning: "Dobré ráno", greetNoon: "Dobré odpoledne", greetEvening: "Dobrý večer", greetNight: "Dobrou noc", linkIndividuals: "Jednotlivci", tabHome: "Domů", tabMarketing: "Marketing", tabPayments: "Výplaty", howEarnTitle: "Jak vyděláváte", mktMsgTitle: "Připravené zprávy k odeslání", mktMsgHint: "Zkopírujte, vložte a sdílejte. Váš osobní odkaz už je uvnitř.", tmpl1: "Našel jsem nástroj, který dětem vysvětlí každé slovo v jazyce, kterému rozumí, a pomůže jim stíhat školu. Stojí za podívání: {link}", tmpl2: "Pro dítě, které má potíže s porozuměním slovům při čtení: Gadit vysvětlí každé slovo až do konce, s příklady a obrázkem. Odkaz: {link}", tmpl3: "Gadit je slovník, který vysvětlí každé slovo ve vlastním jazyce dítěte a rozšiřuje jeho slovní zásobu. 14 dní zdarma: {link}", copyMsg: "Kopírovat zprávu", copiedMsg: "Zkopírováno ✓", creativesTitle: "Obrázky ke sdílení", creativesHint: "Stáhněte je a zveřejněte na sociálních sítích, nebo pošlete do své skupiny.", download: "Stáhnout", payoutEmailTitle: "PayPal pro výplaty", payoutEmailHint: "Kam posíláme vaši provizi. Můžete to kdykoli změnit.", payoutEmailPh: "you@example.com", saveBtn: "Uložit", savedBtn: "Uloženo ✓", emailInvalid: "Tohle nevypadá jako platný e-mail." },
  sk: { statusActive: "Aktívny", statusPending: "Čaká sa", statusSuspended: "Pozastavené", ofClicks: "z kliknutí", ofSignups: "z registrácií", payoutTitle: "Výplata", nextPayout: "Ďalšia výplata", payoutNote: "Všetko, čo bude dovtedy k dispozícii, pošleme na váš účet PayPal bez minimálnej sumy.", refTitle: "Kto sa zaregistroval cez vás", refCustomer: "Zákazník", refJoined: "Pripojil sa", refCommission: "Provízia", stPending: "Čaká sa", stAvailable: "K dispozícii", stPaid: "Vyplatené", refEmpty: "Zatiaľ žiadne platené odporúčania. Zdieľajte svoj odkaz a získajte prvé.", greetMorning: "Dobré ráno", greetNoon: "Dobré popoludnie", greetEvening: "Dobrý večer", greetNight: "Dobrú noc", linkIndividuals: "Jednotlivci", tabHome: "Domov", tabMarketing: "Marketing", tabPayments: "Výplaty", howEarnTitle: "Ako zarábate", mktMsgTitle: "Pripravené správy na odoslanie", mktMsgHint: "Skopírujte, vložte a zdieľajte. Váš osobný odkaz je už vnútri.", tmpl1: "Našiel som nástroj, ktorý deťom vysvetlí každé slovo v jazyku, ktorému rozumejú, a pomôže im stíhať školu. Stojí za pozretie: {link}", tmpl2: "Pre dieťa, ktoré má problém porozumieť slovám pri čítaní: Gadit vysvetlí každé slovo až do konca, s príkladmi a obrázkom. Odkaz: {link}", tmpl3: "Gadit je slovník, ktorý vysvetlí každé slovo vo vlastnom jazyku dieťaťa a rozširuje jeho slovnú zásobu. 14 dní zadarmo: {link}", copyMsg: "Kopírovať správu", copiedMsg: "Skopírované ✓", creativesTitle: "Obrázky na zdieľanie", creativesHint: "Stiahnite ich a zverejnite na sociálnych sieťach, alebo pošlite do svojej skupiny.", download: "Stiahnuť", payoutEmailTitle: "PayPal pre výplaty", payoutEmailHint: "Kam posielame vašu províziu. Môžete to kedykoľvek zmeniť.", payoutEmailPh: "you@example.com", saveBtn: "Uložiť", savedBtn: "Uložené ✓", emailInvalid: "Toto nevyzerá ako platný e-mail." },
  it: { statusActive: "Attivo", statusPending: "In attesa", statusSuspended: "In pausa", ofClicks: "di clic", ofSignups: "di iscrizioni", payoutTitle: "Pagamento", nextPayout: "Prossimo pagamento", payoutNote: "Tutto ciò che sarà disponibile entro allora verrà inviato al tuo account PayPal, senza importo minimo.", refTitle: "Chi si è iscritto tramite te", refCustomer: "Cliente", refJoined: "Iscritto il", refCommission: "Commissione", stPending: "In attesa", stAvailable: "Disponibile", stPaid: "Pagato", refEmpty: "Ancora nessun referral a pagamento. Condividi il tuo link per ottenere il primo.", greetMorning: "Buongiorno", greetNoon: "Buon pomeriggio", greetEvening: "Buonasera", greetNight: "Buonanotte", linkIndividuals: "Privati", tabHome: "Home", tabMarketing: "Marketing", tabPayments: "Pagamenti", howEarnTitle: "Come guadagni", mktMsgTitle: "Messaggi pronti da inviare", mktMsgHint: "Copia, incolla e condividi. Il tuo link personale è già incluso.", tmpl1: "Ho trovato uno strumento che spiega ogni parola ai bambini in una lingua che capiscono e li aiuta a stare al passo con i compiti. Vale la pena dare un'occhiata: {link}", tmpl2: "Per un bambino che fatica a capire le parole mentre legge: Gadit spiega ogni parola fino in fondo, con esempi e un'immagine. Link: {link}", tmpl3: "Gadit è un dizionario che spiega ogni parola nella lingua del bambino e ne arricchisce il vocabolario. 14 giorni gratis: {link}", copyMsg: "Copia messaggio", copiedMsg: "Copiato ✓", creativesTitle: "Immagini da condividere", creativesHint: "Scaricale e pubblicale sui social, oppure inviale al tuo gruppo.", download: "Scarica", payoutEmailTitle: "PayPal per i pagamenti", payoutEmailHint: "Dove inviamo la tua commissione. Puoi cambiarlo in qualsiasi momento.", payoutEmailPh: "you@example.com", saveBtn: "Salva", savedBtn: "Salvato ✓", emailInvalid: "Questo non sembra un indirizzo email valido." },
  ja: { statusActive: "有効", statusPending: "保留中", statusSuspended: "一時停止中", ofClicks: "クリック中", ofSignups: "登録中", payoutTitle: "支払い", nextPayout: "次回の支払い", payoutNote: "その時点で利用可能な金額は、最低支払額なしでPayPalアカウントに送金されます。", refTitle: "あなた経由で登録した人", refCustomer: "顧客", refJoined: "登録日", refCommission: "報酬", stPending: "保留中", stAvailable: "利用可能", stPaid: "支払い済み", refEmpty: "まだ有料の紹介はありません。リンクを共有して最初の紹介を獲得しましょう。", greetMorning: "おはようございます", greetNoon: "こんにちは", greetEvening: "こんばんは", greetNight: "おやすみなさい", linkIndividuals: "個人向け", tabHome: "ホーム", tabMarketing: "マーケティング", tabPayments: "支払い", howEarnTitle: "報酬の仕組み", mktMsgTitle: "そのまま送れるメッセージ", mktMsgHint: "コピーして貼り付けて共有するだけ。あなた専用のリンクはすでに含まれています。", tmpl1: "子どもがわかる言葉であらゆる単語を説明してくれて、学校の勉強にもついていけるようにしてくれるツールを見つけました。一見の価値ありです：{link}", tmpl2: "読んでいて言葉の意味がわかりにくいお子さんへ。Gadit はあらゆる単語を、例文と画像つきで最後までしっかり説明します。リンク：{link}", tmpl3: "Gadit は、あらゆる単語を子ども自身の言葉で説明し、語彙を育てる辞書です。14日間無料：{link}", copyMsg: "メッセージをコピー", copiedMsg: "コピーしました ✓", creativesTitle: "共有できる画像", creativesHint: "ダウンロードして SNS に投稿したり、グループに送ったりできます。", download: "ダウンロード", payoutEmailTitle: "支払い用の PayPal", payoutEmailHint: "報酬の送金先です。いつでも変更できます。", payoutEmailPh: "you@example.com", saveBtn: "保存", savedBtn: "保存しました ✓", emailInvalid: "有効なメールアドレスではないようです。" },
  hi: { statusActive: "सक्रिय", statusPending: "लंबित", statusSuspended: "रुका हुआ", ofClicks: "क्लिक में से", ofSignups: "साइन-अप में से", payoutTitle: "भुगतान", nextPayout: "अगला भुगतान", payoutNote: "तब तक उपलब्ध पूरी राशि आपके PayPal खाते में भेज दी जाती है, बिना किसी न्यूनतम राशि के।", refTitle: "आपके ज़रिए किसने साइन अप किया", refCustomer: "ग्राहक", refJoined: "शामिल हुए", refCommission: "कमीशन", stPending: "लंबित", stAvailable: "उपलब्ध", stPaid: "भुगतान किया गया", refEmpty: "अभी तक कोई भुगतान करने वाला रेफ़रल नहीं। अपना पहला पाने के लिए अपनी लिंक शेयर करें।", greetMorning: "सुप्रभात", greetNoon: "नमस्कार", greetEvening: "शुभ संध्या", greetNight: "शुभ रात्रि", linkIndividuals: "व्यक्तिगत", tabHome: "होम", tabMarketing: "मार्केटिंग", tabPayments: "भुगतान", howEarnTitle: "आप कैसे कमाते हैं", mktMsgTitle: "भेजने के लिए तैयार संदेश", mktMsgHint: "कॉपी करें, पेस्ट करें और शेयर करें। आपकी निजी लिंक पहले से ही अंदर है।", tmpl1: "मुझे एक टूल मिला जो बच्चों को हर शब्द उनकी समझ की भाषा में समझाता है और उन्हें स्कूल के काम में साथ बनाए रखने में मदद करता है। एक बार देखने लायक है: {link}", tmpl2: "उस बच्चे के लिए जिसे पढ़ते समय शब्द समझने में मुश्किल होती है: Gadit हर शब्द को उदाहरणों और एक तस्वीर के साथ पूरी तरह समझाता है। लिंक: {link}", tmpl3: "Gadit एक ऐसा शब्दकोश है जो हर शब्द को बच्चे की अपनी भाषा में समझाता है और उसकी शब्दावली बढ़ाता है। 14 दिन मुफ़्त: {link}", copyMsg: "संदेश कॉपी करें", copiedMsg: "कॉपी हो गया ✓", creativesTitle: "शेयर करने के लिए तस्वीरें", creativesHint: "डाउनलोड करें और सोशल पर पोस्ट करें, या अपने ग्रुप में भेजें।", download: "डाउनलोड करें", payoutEmailTitle: "भुगतान के लिए PayPal", payoutEmailHint: "जहाँ हम आपका कमीशन भेजते हैं। आप इसे कभी भी बदल सकते हैं।", payoutEmailPh: "you@example.com", saveBtn: "सहेजें", savedBtn: "सहेज लिया ✓", emailInvalid: "यह एक मान्य ईमेल पता नहीं लगता।" },
  am: { statusActive: "ንቁ", statusPending: "በመጠባበቅ ላይ", statusSuspended: "ተቆሟል", ofClicks: "ከጠቅታዎች", ofSignups: "ከምዝገባዎች", payoutTitle: "ክፍያ", nextPayout: "ቀጣይ ክፍያ", payoutNote: "እስከዚያ ጊዜ ድረስ ያለው ሁሉ ወደ PayPal መለያዎ ይላካል፣ ዝቅተኛ መጠን ሳይኖር።", refTitle: "በእርስዎ በኩል የተመዘገቡ", refCustomer: "ደንበኛ", refJoined: "የተቀላቀለበት", refCommission: "ኮሚሽን", stPending: "በመጠባበቅ ላይ", stAvailable: "ይገኛል", stPaid: "ተከፍሏል", refEmpty: "እስካሁን የከፈለ ሪፈራል የለም። የመጀመሪያዎን ለማግኘት አገናኝዎን ያጋሩ።", greetMorning: "እንደምን አደሩ", greetNoon: "እንደምን ዋሉ", greetEvening: "እንደምን አመሹ", greetNight: "መልካም ሌሊት", linkIndividuals: "ግለሰቦች", tabHome: "መነሻ", tabMarketing: "ግብይት", tabPayments: "ክፍያዎች", howEarnTitle: "እንዴት እንደሚያገኙ", mktMsgTitle: "ለመላክ ዝግጁ የሆኑ መልዕክቶች", mktMsgHint: "ይቅዱ፣ ይለጥፉ እና ያጋሩ። የግል አገናኝዎ አስቀድሞ ውስጡ አለ።", tmpl1: "ልጆች ለሚረዱት ቋንቋ እያንዳንዱን ቃል የሚያብራራ እና በትምህርት ቤት ስራ ወደኋላ እንዳይቀሩ የሚረዳ መሳሪያ አገኘሁ። ማየት ተገቢ ነው፦ {link}", tmpl2: "እያነበበ ቃላትን ለመረዳት ለሚቸገር ልጅ፦ Gadit እያንዳንዱን ቃል በምሳሌዎችና በስዕል እስከ መጨረሻው ያብራራል። አገናኝ፦ {link}", tmpl3: "Gadit እያንዳንዱን ቃል በልጁ ራሱ ቋንቋ የሚያብራራ እና የቃላት ክምችቱን የሚያሳድግ መዝገበ ቃላት ነው። 14 ቀናት ነጻ፦ {link}", copyMsg: "መልዕክት ቅዳ", copiedMsg: "ተቀድቷል ✓", creativesTitle: "ለማጋራት ስዕሎች", creativesHint: "ያውርዱ እና በማህበራዊ ሚዲያ ይለጥፉ፣ ወይም ወደ ቡድንዎ ይላኩ።", download: "አውርድ", payoutEmailTitle: "ለክፍያ PayPal", payoutEmailHint: "ኮሚሽንዎን የምንልክበት። በማንኛውም ጊዜ መቀየር ይችላሉ።", payoutEmailPh: "you@example.com", saveBtn: "አስቀምጥ", savedBtn: "ተቀምጧል ✓", emailInvalid: "ይህ ትክክለኛ የኢሜይል አድራሻ አይመስልም።" },
  uk: { statusActive: "Активний", statusPending: "Очікує", statusSuspended: "Призупинено", ofClicks: "з кліків", ofSignups: "з реєстрацій", payoutTitle: "Виплата", nextPayout: "Наступна виплата", payoutNote: "Усе, що буде доступне до того часу, ми надішлемо на ваш рахунок PayPal без мінімальної суми.", refTitle: "Хто зареєструвався через вас", refCustomer: "Клієнт", refJoined: "Приєднався", refCommission: "Комісія", stPending: "Очікує", stAvailable: "Доступно", stPaid: "Виплачено", refEmpty: "Поки що немає платних рефералів. Поділіться своїм посиланням, щоб отримати перший.", greetMorning: "Доброго ранку", greetNoon: "Доброго дня", greetEvening: "Доброго вечора", greetNight: "На добраніч", linkIndividuals: "Приватні особи", tabHome: "Головна", tabMarketing: "Маркетинг", tabPayments: "Виплати", howEarnTitle: "Як ви заробляєте", mktMsgTitle: "Готові повідомлення для надсилання", mktMsgHint: "Скопіюйте, вставте та поділіться. Ваше особисте посилання вже всередині.", tmpl1: "Я знайшов інструмент, який пояснює дітям кожне слово зрозумілою їм мовою й допомагає встигати зі шкільними завданнями. Варто глянути: {link}", tmpl2: "Для дитини, якій важко розуміти слова під час читання: Gadit пояснює кожне слово до кінця, з прикладами та зображенням. Посилання: {link}", tmpl3: "Gadit це словник, який пояснює кожне слово рідною мовою дитини й розширює її словниковий запас. 14 днів безкоштовно: {link}", copyMsg: "Копіювати повідомлення", copiedMsg: "Скопійовано ✓", creativesTitle: "Зображення для поширення", creativesHint: "Завантажте й опублікуйте в соцмережах або надішліть у свою групу.", download: "Завантажити", payoutEmailTitle: "PayPal для виплат", payoutEmailHint: "Куди ми надсилаємо вашу комісію. Ви можете змінити це будь-коли.", payoutEmailPh: "you@example.com", saveBtn: "Зберегти", savedBtn: "Збережено ✓", emailInvalid: "Це не схоже на дійсну електронну адресу." },
  tr: { statusActive: "Etkin", statusPending: "Beklemede", statusSuspended: "Duraklatıldı", ofClicks: "tıklamadan", ofSignups: "kayıttan", payoutTitle: "Ödeme", nextPayout: "Sonraki ödeme", payoutNote: "O zamana kadar kullanılabilir olan her şey, minimum tutar olmadan PayPal hesabına gönderilir.", refTitle: "Senin aracılığınla kim kaydoldu", refCustomer: "Müşteri", refJoined: "Katıldı", refCommission: "Komisyon", stPending: "Beklemede", stAvailable: "Kullanılabilir", stPaid: "Ödendi", refEmpty: "Henüz ücretli bir yönlendirme yok. İlkini almak için bağlantını paylaş.", greetMorning: "Günaydın", greetNoon: "İyi günler", greetEvening: "İyi akşamlar", greetNight: "İyi geceler", linkIndividuals: "Bireyler", tabHome: "Ana sayfa", tabMarketing: "Pazarlama", tabPayments: "Ödemeler", howEarnTitle: "Nasıl kazanırsın", mktMsgTitle: "Göndermeye hazır mesajlar", mktMsgHint: "Kopyala, yapıştır ve paylaş. Sana özel bağlantı zaten içinde.", tmpl1: "Çocuklara her kelimeyi anladıkları bir dilde açıklayan ve okul ödevlerine ayak uydurmalarına yardımcı olan bir araç buldum. Bakmaya değer: {link}", tmpl2: "Okurken kelimeleri anlamakta zorlanan bir çocuk için: Gadit her kelimeyi örneklerle ve bir görselle sonuna kadar açıklıyor. Bağlantı: {link}", tmpl3: "Gadit, her kelimeyi çocuğun kendi dilinde açıklayan ve kelime dağarcığını geliştiren bir sözlüktür. 14 gün ücretsiz: {link}", copyMsg: "Mesajı kopyala", copiedMsg: "Kopyalandı ✓", creativesTitle: "Paylaşılacak görseller", creativesHint: "İndir ve sosyal medyada paylaş ya da grubuna gönder.", download: "İndir", payoutEmailTitle: "Ödemeler için PayPal", payoutEmailHint: "Komisyonunu gönderdiğimiz yer. Bunu istediğin zaman değiştirebilirsin.", payoutEmailPh: "you@example.com", saveBtn: "Kaydet", savedBtn: "Kaydedildi ✓", emailInvalid: "Bu geçerli bir e-posta adresi gibi görünmüyor." },
  pl: { statusActive: "Aktywny", statusPending: "Oczekujące", statusSuspended: "Wstrzymane", ofClicks: "z kliknięć", ofSignups: "z rejestracji", payoutTitle: "Wypłata", nextPayout: "Następna wypłata", payoutNote: "Wszystko, co będzie wtedy dostępne, wyślemy na twoje konto PayPal bez minimalnej kwoty.", refTitle: "Kto zarejestrował się dzięki tobie", refCustomer: "Klient", refJoined: "Dołączył", refCommission: "Prowizja", stPending: "Oczekująca", stAvailable: "Dostępna", stPaid: "Wypłacona", refEmpty: "Brak płatnych poleceń. Udostępnij swój link, aby zdobyć pierwsze.", greetMorning: "Dzień dobry", greetNoon: "Dzień dobry", greetEvening: "Dobry wieczór", greetNight: "Dobranoc", linkIndividuals: "Osoby prywatne", tabHome: "Start", tabMarketing: "Marketing", tabPayments: "Wypłaty", howEarnTitle: "Jak zarabiasz", mktMsgTitle: "Gotowe wiadomości do wysłania", mktMsgHint: "Skopiuj, wklej i udostępnij. Twój osobisty link jest już w środku.", tmpl1: "Znalazłem narzędzie, które tłumaczy dzieciom każde słowo w zrozumiałym dla nich języku i pomaga nadążać za nauką w szkole. Warto zobaczyć: {link}", tmpl2: "Dla dziecka, które ma trudności ze zrozumieniem słów podczas czytania: Gadit wyjaśnia każde słowo do końca, z przykładami i obrazkiem. Link: {link}", tmpl3: "Gadit to słownik, który tłumaczy każde słowo w języku dziecka i rozwija jego słownictwo. 14 dni za darmo: {link}", copyMsg: "Kopiuj wiadomość", copiedMsg: "Skopiowano ✓", creativesTitle: "Obrazy do udostępnienia", creativesHint: "Pobierz i opublikuj w mediach społecznościowych lub wyślij do swojej grupy.", download: "Pobierz", payoutEmailTitle: "PayPal do wypłat", payoutEmailHint: "Tam wysyłamy twoją prowizję. Możesz to zmienić w każdej chwili.", payoutEmailPh: "you@example.com", saveBtn: "Zapisz", savedBtn: "Zapisano ✓", emailInvalid: "To nie wygląda na prawidłowy adres e-mail." },
  fa: { statusActive: "فعال", statusPending: "در انتظار", statusSuspended: "متوقف‌شده", ofClicks: "از کلیک‌ها", ofSignups: "از ثبت‌نام‌ها", payoutTitle: "پرداخت", nextPayout: "پرداخت بعدی", payoutNote: "هر مبلغی که تا آن زمان در دسترس باشد، بدون حداقل مبلغ به حساب PayPal شما فرستاده می‌شود.", refTitle: "چه کسانی از طریق شما ثبت‌نام کردند", refCustomer: "مشتری", refJoined: "پیوست", refCommission: "کمیسیون", stPending: "در انتظار", stAvailable: "در دسترس", stPaid: "پرداخت‌شده", refEmpty: "هنوز هیچ معرفی پولی ندارید. برای گرفتن اولین مورد، لینک خود را به اشتراک بگذارید.", greetMorning: "صبح بخیر", greetNoon: "ظهر بخیر", greetEvening: "عصر بخیر", greetNight: "شب بخیر", linkIndividuals: "افراد", tabHome: "خانه", tabMarketing: "بازاریابی", tabPayments: "پرداخت‌ها", howEarnTitle: "چگونه درآمد کسب می‌کنید", mktMsgTitle: "پیام‌های آماده ارسال", mktMsgHint: "کپی کنید، بچسبانید و به اشتراک بگذارید. لینک شخصی شما همین حالا داخل آن است.", tmpl1: "ابزاری پیدا کردم که هر واژه را به زبانی که کودکان می‌فهمند برایشان توضیح می‌دهد و کمک می‌کند از درس‌های مدرسه عقب نمانند. ارزش دیدن دارد: {link}", tmpl2: "برای کودکی که هنگام خواندن در فهم واژه‌ها دشواری دارد: Gadit هر واژه را تا انتها، همراه با مثال و یک تصویر توضیح می‌دهد. لینک: {link}", tmpl3: "Gadit فرهنگ لغتی است که هر واژه را به زبان خودِ کودک توضیح می‌دهد و دایره واژگان او را می‌سازد. ۱۴ روز رایگان: {link}", copyMsg: "کپی پیام", copiedMsg: "کپی شد ✓", creativesTitle: "تصاویر برای اشتراک‌گذاری", creativesHint: "دانلود کنید و در شبکه‌های اجتماعی منتشر کنید، یا به گروه خود بفرستید.", download: "دانلود", payoutEmailTitle: "PayPal برای پرداخت‌ها", payoutEmailHint: "جایی که کمیسیون شما را می‌فرستیم. هر زمان می‌توانید آن را تغییر دهید.", payoutEmailPh: "you@example.com", saveBtn: "ذخیره", savedBtn: "ذخیره شد ✓", emailInvalid: "این یک نشانی ایمیل معتبر به نظر نمی‌رسد." },
  id: { statusActive: "Aktif", statusPending: "Menunggu", statusSuspended: "Dijeda", ofClicks: "dari klik", ofSignups: "dari pendaftaran", payoutTitle: "Pembayaran", nextPayout: "Pembayaran berikutnya", payoutNote: "Semua yang tersedia saat itu akan dikirim ke akun PayPal kamu, tanpa jumlah minimum.", refTitle: "Siapa yang mendaftar lewat kamu", refCustomer: "Pelanggan", refJoined: "Bergabung", refCommission: "Komisi", stPending: "Menunggu", stAvailable: "Tersedia", stPaid: "Dibayar", refEmpty: "Belum ada referral berbayar. Bagikan tautanmu untuk mendapatkan yang pertama.", greetMorning: "Selamat pagi", greetNoon: "Selamat siang", greetEvening: "Selamat sore", greetNight: "Selamat malam", linkIndividuals: "Perorangan", tabHome: "Beranda", tabMarketing: "Pemasaran", tabPayments: "Pembayaran", howEarnTitle: "Cara kamu mendapatkan penghasilan", mktMsgTitle: "Pesan siap kirim", mktMsgHint: "Salin, tempel, dan bagikan. Tautan pribadimu sudah ada di dalamnya.", tmpl1: "Saya menemukan alat yang menjelaskan setiap kata kepada anak dalam bahasa yang mereka pahami dan membantu mereka mengikuti pelajaran sekolah. Layak dilihat: {link}", tmpl2: "Untuk anak yang kesulitan memahami kata saat membaca: Gadit menjelaskan setiap kata sampai tuntas, dengan contoh dan gambar. Tautan: {link}", tmpl3: "Gadit adalah kamus yang menjelaskan setiap kata dalam bahasa anak sendiri dan membangun kosakata mereka. Gratis 14 hari: {link}", copyMsg: "Salin pesan", copiedMsg: "Tersalin ✓", creativesTitle: "Gambar untuk dibagikan", creativesHint: "Unduh dan posting di media sosial, atau kirim ke grupmu.", download: "Unduh", payoutEmailTitle: "PayPal untuk pembayaran", payoutEmailHint: "Ke mana kami mengirim komisimu. Kamu bisa mengubahnya kapan saja.", payoutEmailPh: "you@example.com", saveBtn: "Simpan", savedBtn: "Tersimpan ✓", emailInvalid: "Itu sepertinya bukan email yang valid." },
  nl: { statusActive: "Actief", statusPending: "In behandeling", statusSuspended: "Gepauzeerd", ofClicks: "van kliks", ofSignups: "van aanmeldingen", payoutTitle: "Uitbetaling", nextPayout: "Volgende uitbetaling", payoutNote: "Alles wat tegen die tijd beschikbaar is, wordt zonder minimumbedrag naar je PayPal-account gestuurd.", refTitle: "Wie zich via jou heeft aangemeld", refCustomer: "Klant", refJoined: "Aangesloten", refCommission: "Commissie", stPending: "In behandeling", stAvailable: "Beschikbaar", stPaid: "Betaald", refEmpty: "Nog geen betalende verwijzingen. Deel je link om je eerste te krijgen.", greetMorning: "Goedemorgen", greetNoon: "Goedemiddag", greetEvening: "Goedenavond", greetNight: "Goedenacht", linkIndividuals: "Particulieren", tabHome: "Home", tabMarketing: "Marketing", tabPayments: "Uitbetalingen", howEarnTitle: "Hoe je verdient", mktMsgTitle: "Kant-en-klare berichten", mktMsgHint: "Kopiëren, plakken en delen. Je persoonlijke link zit er al in.", tmpl1: "Ik vond een hulpmiddel dat elk woord aan kinderen uitlegt in een taal die ze begrijpen en dat hen helpt om bij te blijven op school. De moeite waard: {link}", tmpl2: "Voor een kind dat moeite heeft om woorden te begrijpen tijdens het lezen: Gadit legt elk woord volledig uit, met voorbeelden en een afbeelding. Link: {link}", tmpl3: "Gadit is een woordenboek dat elk woord in de eigen taal van een kind uitlegt en hun woordenschat opbouwt. 14 dagen gratis: {link}", copyMsg: "Bericht kopiëren", copiedMsg: "Gekopieerd ✓", creativesTitle: "Afbeeldingen om te delen", creativesHint: "Download en plaats op social media, of stuur naar je groep.", download: "Downloaden", payoutEmailTitle: "PayPal voor uitbetalingen", payoutEmailHint: "Waar we je commissie naartoe sturen. Je kunt dit altijd wijzigen.", payoutEmailPh: "you@example.com", saveBtn: "Opslaan", savedBtn: "Opgeslagen ✓", emailInvalid: "Dat lijkt geen geldig e-mailadres." },
  el: { statusActive: "Ενεργό", statusPending: "Σε εκκρεμότητα", statusSuspended: "Σε παύση", ofClicks: "από κλικ", ofSignups: "από εγγραφές", payoutTitle: "Πληρωμή", nextPayout: "Επόμενη πληρωμή", payoutNote: "Ό,τι είναι διαθέσιμο μέχρι τότε αποστέλλεται στον λογαριασμό σου στο PayPal, χωρίς ελάχιστο ποσό.", refTitle: "Ποιοι εγγράφηκαν μέσω εσένα", refCustomer: "Πελάτης", refJoined: "Εγγράφηκε", refCommission: "Προμήθεια", stPending: "Σε εκκρεμότητα", stAvailable: "Διαθέσιμο", stPaid: "Πληρώθηκε", refEmpty: "Δεν υπάρχουν ακόμη πληρωμένες συστάσεις. Μοιράσου τον σύνδεσμό σου για να αποκτήσεις την πρώτη.", greetMorning: "Καλημέρα", greetNoon: "Καλό απόγευμα", greetEvening: "Καλησπέρα", greetNight: "Καληνύχτα", linkIndividuals: "Ιδιώτες", tabHome: "Αρχική", tabMarketing: "Μάρκετινγκ", tabPayments: "Πληρωμές", howEarnTitle: "Πώς κερδίζεις", mktMsgTitle: "Έτοιμα μηνύματα για αποστολή", mktMsgHint: "Αντίγραψε, επικόλλησε και μοιράσου. Ο προσωπικός σου σύνδεσμος είναι ήδη μέσα.", tmpl1: "Βρήκα ένα εργαλείο που εξηγεί κάθε λέξη στα παιδιά σε μια γλώσσα που καταλαβαίνουν και τα βοηθά να συμβαδίζουν με τα μαθήματα. Αξίζει μια ματιά: {link}", tmpl2: "Για ένα παιδί που δυσκολεύεται να καταλάβει λέξεις όταν διαβάζει: το Gadit εξηγεί κάθε λέξη μέχρι το τέλος, με παραδείγματα και μια εικόνα. Σύνδεσμος: {link}", tmpl3: "Το Gadit είναι ένα λεξικό που εξηγεί κάθε λέξη στη γλώσσα του ίδιου του παιδιού και χτίζει το λεξιλόγιό του. 14 ημέρες δωρεάν: {link}", copyMsg: "Αντιγραφή μηνύματος", copiedMsg: "Αντιγράφηκε ✓", creativesTitle: "Εικόνες για κοινοποίηση", creativesHint: "Κατέβασέ τες και δημοσίευσέ τες στα κοινωνικά δίκτυα, ή στείλ' τες στην ομάδα σου.", download: "Λήψη", payoutEmailTitle: "PayPal για πληρωμές", payoutEmailHint: "Πού στέλνουμε την προμήθειά σου. Μπορείς να το αλλάξεις όποτε θέλεις.", payoutEmailPh: "you@example.com", saveBtn: "Αποθήκευση", savedBtn: "Αποθηκεύτηκε ✓", emailInvalid: "Αυτό δεν μοιάζει με έγκυρο email." },
  zu: { statusActive: "Iyasebenza", statusPending: "Ilindile", statusSuspended: "Imisiwe", ofClicks: "kokuchofoza", ofSignups: "kokubhalisa", payoutTitle: "Inkokhelo", nextPayout: "Inkokhelo elandelayo", payoutNote: "Konke okutholakalayo ngaleso sikhathi kuthunyelwa ku-akhawunti yakho ye-PayPal, ngaphandle kwenani elincane.", refTitle: "Obhalise ngawe", refCustomer: "Ikhasimende", refJoined: "Ujoyine", refCommission: "Ikhomishani", stPending: "Ilindile", stAvailable: "Iyatholakala", stPaid: "Ikhokhiwe", refEmpty: "Ayikho imibhaliso ekhokhelwayo okwamanje. Yabelana ngesixhumanisi sakho ukuze uthole owokuqala.", greetMorning: "Sawubona ekuseni", greetNoon: "Sawubona emini", greetEvening: "Sawubona kusihlwa", greetNight: "Ulale kahle", linkIndividuals: "Abantu ngabanye", tabHome: "Ikhaya", tabMarketing: "Ukumaketha", tabPayments: "Izinkokhelo", howEarnTitle: "Indlela ohola ngayo", mktMsgTitle: "Imilayezo esilungele ukuthunyelwa", mktMsgHint: "Kopisha, unamathisele, wabelane. Isixhumanisi sakho somuntu siphakathi kakade.", tmpl1: "Ngithole ithuluzi elichaza wonke amagama ezinganeni ngolimi eziluqondayo futhi elizisiza zihambisane nomsebenzi wesikole. Kufanele ukubukwe: {link}", tmpl2: "Enganeni ehluleka ukuqonda amagama ngenkathi ifunda: iGadit ichaza wonke amagama kuze kuphele, ngezibonelo nesithombe. Isixhumanisi: {link}", tmpl3: "IGadit yisichazamazwi esichaza wonke amagama ngolimi lwengane futhi esakha isamba samagama ayaziyo. Amahhala izinsuku ezingu-14: {link}", copyMsg: "Kopisha umlayezo", copiedMsg: "Kukopishiwe ✓", creativesTitle: "Izithombe zokwabelana", creativesHint: "Landa bese uthumela kwimidiya yezokuxhumana, noma uthumele eqenjini lakho.", download: "Landa", payoutEmailTitle: "I-PayPal yezinkokhelo", payoutEmailHint: "Lapho sithumela khona ikhomishani yakho. Ungakushintsha noma nini.", payoutEmailPh: "you@example.com", saveBtn: "Londoloza", savedBtn: "Kulondoloziwe ✓", emailInvalid: "Lokho akubukeki njenge-imeyili evumelekile." },
  xh: {
    statusActive: "Iyasebenza", statusPending: "Ilindile", statusSuspended: "Imisiwe",
    ofClicks: "kwabacofileyo", ofSignups: "kwababhalisileyo",
    payoutTitle: "Intlawulo", nextPayout: "Intlawulo elandelayo", payoutNote: "Yonke into ekhoyo ngelo xesha ithunyelwa kwiakhawunti yakho ye-PayPal, ngaphandle komyinge omncinane.",
    refTitle: "Abo babhalise ngawe", refCustomer: "Umthengi", refJoined: "Ujoyine", refCommission: "Ikhomishini",
    stPending: "Ilindile", stAvailable: "Iyafumaneka", stPaid: "Ihlawulwe", refEmpty: "Akukabikho bantu bahlawulayo abeze ngawe. Yabelana ngelinki yakho ukuze ufumane owokuqala.",
    greetMorning: "Molo, kusasa", greetNoon: "Molo, emva kwemini", greetEvening: "Molo, ngokuhlwa", greetNight: "Ubusuku obuhle",
    linkIndividuals: "Abantu ngabanye",
    tabHome: "Ekhaya", tabMarketing: "Intengiso", tabPayments: "Iintlawulo",
    howEarnTitle: "Indlela ozuza ngayo",
    mktMsgTitle: "Imiyalezo elungele ukuthunyelwa", mktMsgHint: "Khuphela, ncamathisela uze wabelane. Ilinki yakho yobuqu sele ingaphakathi.",
    tmpl1: "Ndifumene isixhobo esicacisela abantwana lonke igama ngolwimi abaluqondayo, kwaye sibanceda bahambisane nomsebenzi wesikolo. Kufanelekile ukusijonga: {link}",
    tmpl2: "Kumntwana osokolayo ukuqonda amagama xa efunda: i-Gadit icacisa lonke igama ukuya kuthi ga ekupheleni, ngemizekelo nomfanekiso. Ilinki: {link}",
    tmpl3: "I-Gadit sisichazi-magama esicacisa lonke igama ngolwimi lomntwana, kwaye sikhulisa isigama sakhe. Iintsuku ezili-14 simahla: {link}",
    copyMsg: "Khuphela umyalezo", copiedMsg: "Ikhutshelwe ✓",
    creativesTitle: "Imifanekiso yokwabelana", creativesHint: "Yikhuphele uze uyipapashe kumajelo onxibelelwano, okanye uyithumele kwiqela lakho.",
    download: "Khuphela",
    payoutEmailTitle: "I-PayPal yeentlawulo", payoutEmailHint: "Apho sithumela khona ikhomishini yakho. Ungayitshintsha nanini na.",
    payoutEmailPh: "you@example.com", saveBtn: "Gcina", savedBtn: "Igciniwe ✓", emailInvalid: "Le ayibonakali njenge-imeyile esebenzayo.",
  },
  nso: {
    statusActive: "E a šoma", statusPending: "E sa letile", statusSuspended: "E emišitšwe",
    ofClicks: "ya dikgotlo", ofSignups: "ya bao ba ingwadišitšego",
    payoutTitle: "Tefo", nextPayout: "Tefo ye e latelago", payoutNote: "Tšohle tšeo di lego gona ka nako yeo di romelwa akhaonteng ya gago ya PayPal, ntle le tekanyo ya fase.",
    refTitle: "Bao ba ingwadišitšego ka wena", refCustomer: "Moreki", refJoined: "O tsene ka", refCommission: "Khomišene",
    stPending: "E sa letile", stAvailable: "E a hwetšagala", stPaid: "E lefilwe", refEmpty: "Ga go eso be le bareki bao ba lefago ka wena. Abelana linki ya gago gore o hwetše wa mathomo.",
    greetMorning: "Mesong ye mebotse", greetNoon: "Mosegare wo mobotse", greetEvening: "Mantšiboa a mabotse", greetNight: "Bošego bjo bobotse",
    linkIndividuals: "Batho ka noši",
    tabHome: "Gae", tabMarketing: "Papatšo", tabPayments: "Ditefo",
    howEarnTitle: "Ka moo o hwetšago ka gona",
    mktMsgTitle: "Melaetša ye e loketšego go romelwa", mktMsgHint: "Kopiša, kgomaretša gomme o abelane. Linki ya gago e šetše e le ka gare.",
    tmpl1: "Ke hweditše sedirišwa seo se hlalošetšago bana lentšu le lengwe le le lengwe ka polelo yeo ba e kwešišago, gomme se ba thuša go swara mošomo wa sekolo. Go swanetše go lebelelwa: {link}",
    tmpl2: "Bakeng sa ngwana yo a nago le bothata bja go kwešiša mantšu ge a bala: Gadit e hlaloša lentšu le lengwe le le lengwe go fihla mafelelong, ka mehlala le seswantšho. Linki: {link}",
    tmpl3: "Gadit ke pukuntšu yeo e hlalošago lentšu le lengwe le le lengwe ka polelo ya ngwana ka boyena gomme e godiša mantšu a gagwe. Matšatši a 14 ka mahala: {link}",
    copyMsg: "Kopiša molaetša", copiedMsg: "E kopilwe ✓",
    creativesTitle: "Diswantšho tša go abelana", creativesHint: "Laolla gomme o phatlalatše dikgokagannyeng tša leago, goba o romele sehlopheng sa gago.",
    download: "Laolla",
    payoutEmailTitle: "PayPal ya ditefo", payoutEmailHint: "Mo re romelago khomišene ya gago gona. O ka e fetoša nako efe goba efe.",
    payoutEmailPh: "you@example.com", saveBtn: "Boloka", savedBtn: "E bolokilwe ✓", emailInvalid: "Se ga se bonagale bjalo ka imeile ye e nepagetšego.",
  },
  tn: {
    statusActive: "E a dira", statusPending: "E emetse", statusSuspended: "E emisitswe",
    ofClicks: "ya ditobetso", ofSignups: "ya bao ba ikwadisitseng",
    payoutTitle: "Tefo", nextPayout: "Tefo e e latelang", payoutNote: "Tsotlhe tse di leng teng ka nako eo di romelwa mo akhaonteng ya gago ya PayPal, ntle le palo e e kwa tlase.",
    refTitle: "Ba ba ikwadisitseng ka wena", refCustomer: "Moreki", refJoined: "O tsene ka", refCommission: "Komishene",
    stPending: "E emetse", stAvailable: "E teng", stPaid: "E duetswe", refEmpty: "Ga go ise go nne le bareki ba ba duelang ka wena. Abelana kgolagano ya gago go bona wa ntlha.",
    greetMorning: "Mosong o o monate", greetNoon: "Motshegare o o monate", greetEvening: "Maitseboa a a monate", greetNight: "Bosigo jo bo monate",
    linkIndividuals: "Batho ka bongwe",
    tabHome: "Gae", tabMarketing: "Papatso", tabPayments: "Dituelo",
    howEarnTitle: "Kafa o kunang ka teng",
    mktMsgTitle: "Melaetsa e e siametseng go romelwa", mktMsgHint: "Kopolola, kgomaretsa o bo o abelana. Kgolagano ya gago e setse e le mo teng.",
    tmpl1: "Ke bone sedirisiwa se se tlhalosetsang bana lefoko lengwe le lengwe ka puo e ba e tlhaloganyang, mme se ba thusa go tsamaya sentle le tiro ya sekolo. Go botlhokwa go se leba: {link}",
    tmpl2: "Mo ngwaneng yo o kgoreletsegang go tlhaloganya mafoko fa a bala: Gadit e tlhalosa lefoko lengwe le lengwe go fitlha kwa bofelong, ka dikai le setshwantsho. Kgolagano: {link}",
    tmpl3: "Gadit ke thanodi e e tlhalosang lefoko lengwe le lengwe ka puo ya ngwana mme e godisa mafoko a gagwe. Malatsi a le 14 ka mahala: {link}",
    copyMsg: "Kopolola molaetsa", copiedMsg: "O kopolotswe ✓",
    creativesTitle: "Ditshwantsho tsa go abelana", creativesHint: "Di folose o di tsenye mo dikgokaganyong tsa loago, kgotsa o di romele setlhopha sa gago.",
    download: "Folosa",
    payoutEmailTitle: "PayPal ya dituelo", payoutEmailHint: "Kwa re romelang komishene ya gago teng. O ka e fetola nako nngwe le nngwe.",
    payoutEmailPh: "you@example.com", saveBtn: "Boloka", savedBtn: "E bolokilwe ✓", emailInvalid: "Imeile eo ga e bonale e siame.",
  },
  st: {
    statusActive: "E a sebetsa", statusPending: "E emetse", statusSuspended: "E emisitswe nakwana",
    ofClicks: "ya ho tobetsa", ofSignups: "ya dingodiso",
    payoutTitle: "Tefo", nextPayout: "Tefo e latelang", payoutNote: "Tsohle tse fumanehang ka nako eo li romelloa akhaonteng ea hau ea PayPal, ntle le bonyane ba chelete.",
    refTitle: "Ba ngodisitseng ka wena", refCustomer: "Moreki", refJoined: "O kene", refCommission: "Khomishene",
    stPending: "E emetse", stAvailable: "E fumaneha", stPaid: "E lefilwe", refEmpty: "Ha ho bareki ba lefang hajwale. Arolelana lehokela la hao hore o fumane wa pele.",
    greetMorning: "Dumela hoseng", greetNoon: "Dumela motsheare", greetEvening: "Dumela mantsiboya", greetNight: "Robala hantle",
    linkIndividuals: "Batho ka bomong",
    tabHome: "Lapeng", tabMarketing: "Papatso", tabPayments: "Ditefo",
    howEarnTitle: "Kamoo o fumanang moputso kateng",
    mktMsgTitle: "Melaetsa e lokiseditsweng ho romelwa", mktMsgHint: "Kopitsa, kgomaretsa mme o arolelane. Lehokela la hao le se le le ka hare.",
    tmpl1: "Ke fumane sesebediswa se hlalosetsang bana lentswe le leng le le leng ka puo eo ba e utlwisisang, mme se ba thusa ho tsamaya le mosebetsi wa sekolo. Ho bohlokwa ho e sheba: {link}",
    tmpl2: "Bakeng sa ngwana ya thatafallwang ke ho utlwisisa mantswe ha a bala: Gadit e hlalosa lentswe le leng le le leng ho fihlela qetellong, ka mehlala le setshwantsho. Lehokela: {link}",
    tmpl3: "Gadit ke bukantswe e hlalosang lentswe le leng le le leng ka puo ya ngwana mme e holisa tlotlontswe ya hae. Matsatsi a 14 mahala: {link}",
    copyMsg: "Kopitsa molaetsa", copiedMsg: "E kopilwe ✓",
    creativesTitle: "Ditshwantsho tsa ho arolelana", creativesHint: "Di jarolle mme o di phatlalatse marangrang a sechaba, kapa o di romele sehlopheng sa hao.",
    download: "Jarolla",
    payoutEmailTitle: "PayPal bakeng sa ditefo", payoutEmailHint: "Moo re romelang khomishene ya hao teng. O ka e fetola nako efe kapa efe.",
    payoutEmailPh: "you@example.com", saveBtn: "Boloka", savedBtn: "E bolokilwe ✓", emailInvalid: "Sena ha se shebahale e le imeile e nepahetseng.",
  },
  ts: {
    statusActive: "Ya tirha", statusPending: "Ya ha rindzeriwa", statusSuspended: "Yi yimisiwile",
    ofClicks: "ya ku thinta", ofSignups: "ya lava tsariseke",
    payoutTitle: "Ku hakeriwa", nextPayout: "Ku hakeriwa loku landzelaka", payoutNote: "Hinkwaswo leswi kumekaka hi nkarhi wolowo swi rhumeriwa eka akhawunti ya wena ya PayPal, ku nga ri na ntsengo wa le hansi.",
    refTitle: "Lava tsariseke ha n'wina", refCustomer: "Muxavi", refJoined: "U nghenile hi", refCommission: "Khomixini",
    stPending: "Ya ha rindzeriwa", stAvailable: "Ya kumeka", stPaid: "Yi hakeriwile", refEmpty: "A ku si va na lava hakelaka lava ngheneke ha n'wina. Avelanani linki ya n'wina leswaku mi kuma wo sungula.",
    greetMorning: "Mixo lowunene", greetNoon: "Nhlikanhi lowunene", greetEvening: "Madyambu lamanene", greetNight: "Vusiku lebyinene",
    linkIndividuals: "Vanhu hi un'we hi un'we",
    tabHome: "Ekaya", tabMarketing: "Ku xavisa", tabPayments: "Ku hakeriwa",
    howEarnTitle: "Ndlela leyi mi kumaka mali ha yona",
    mktMsgTitle: "Marungula lama lunghekeleke ku rhumeriwa", mktMsgHint: "Kopani, namekani mi avelana. Linki ya n'wina hi n'wexe yi se yi ri endzeni.",
    tmpl1: "Ndzi kume xitirhisiwa lexi hlamuselaka vana rito rin'wana na rin'wana hi ririmi leri va ri twisisaka naswona xi va pfuna ku famba kahle na ntirho wa xikolo. Swa fanela ku languteriwa: {link}",
    tmpl2: "Eka n'wana loyi a tikeriwaka hi ku twisisa marito loko a hlaya: Gadit yi hlamusela rito rin'wana na rin'wana ku fikela emakumu, hi swikombiso na xifaniso. Linki: {link}",
    tmpl3: "Gadit i dikixinari leyi hlamuselaka rito rin'wana na rin'wana hi ririmi ra n'wana hi yexe naswona yi kurisa vutivi bya yena bya marito. Masiku ya 14 mahala: {link}",
    copyMsg: "Kopa rungula", copiedMsg: "Ri kopiwile ✓",
    creativesTitle: "Swifaniso swo avelana", creativesHint: "Dawunilodani mi swi veka eka swihangalasamahungu, kumbe mi swi rhumela eka ntlawa wa n'wina.",
    download: "Dawuniloda",
    payoutEmailTitle: "PayPal yo hakeriwa", payoutEmailHint: "Laha hi rhumelaka khomixini ya n'wina kona. Mi nga yi cinca nkarhi wun'wana na wun'wana.",
    payoutEmailPh: "you@example.com", saveBtn: "Hlayisa", savedBtn: "Swi hlayisiwile ✓", emailInvalid: "Imeyili leyi a yi vonaki yi lulamile.",
  },
  ss: {
    statusActive: "Iyasebenta", statusPending: "Isalindzile", statusSuspended: "Imisiwe",
    ofClicks: "yekucindzetela", ofSignups: "yekubhalisa",
    payoutTitle: "Inkhokhelo", nextPayout: "Inkhokhelo lelandzelako", payoutNote: "Konkhe lokutfolakalako ngaleso sikhatsi kutfunyelwa ku-akhawunti yakho ye-PayPal, kungenamkhawulo losephansi.",
    refTitle: "Labebhalisa ngawe", refCustomer: "Likhasimende", refJoined: "Lijoyine", refCommission: "Ikhomishini",
    stPending: "Kusalindzile", stAvailable: "Kuyatfolakala", stPaid: "Kukhokhiwe", refEmpty: "Kute labakhokhako labajoyine ngawe okwamanje. Yabelana ngelilinki lakho kute utfole wekucala.",
    greetMorning: "Sawubona ekuseni", greetNoon: "Sawubona emini", greetEvening: "Sawubona kusihlwa", greetNight: "Lala kahle",
    linkIndividuals: "Bantfu ngamunye",
    tabHome: "Ekhaya", tabMarketing: "Kumaketha", tabPayments: "Tinkhokhelo",
    howEarnTitle: "Kutsi utfola njani imali",
    mktMsgTitle: "Imilayeto lesilungele kutfunyelwa", mktMsgHint: "Kopisha, namatsisela bese uyabelana. Lilinki lakho sele likhona ngekhatsi.",
    tmpl1: "Ngitfole lithuluzi lelichazela bantfwana ligama ngalinye ngelulwimi labalucondzako, futsi libasite bahambisane nemsebenti wesikolwa. Kufanele ulibuke: {link}",
    tmpl2: "Kumntfwana lobanako bunzima kucondza emagama nakafundza: Gadit ichaza ligama ngalinye kuze kube sekugcineni, ngetibonelo nesitfombe. Lilinki: {link}",
    tmpl3: "Gadit isichazamagama lesichaza ligama ngalinye ngelulwimi lwemntfwana futsi sakhe emagama akhe. Emalanga langu-14 mahhala: {link}",
    copyMsg: "Kopisha umlayeto", copiedMsg: "Kukopishiwe ✓",
    creativesTitle: "Titfombe tekwabelana", creativesHint: "Dawuniloda bese uposta etinkhundleni tekuxhumana, nobe utfumele licembu lakho.",
    download: "Dawuniloda",
    payoutEmailTitle: "PayPal yetinkhokhelo", payoutEmailHint: "Lapho sitfumela khona ikhomishini yakho. Ungayishintja nobe nini.",
    payoutEmailPh: "you@example.com", saveBtn: "Gcina", savedBtn: "Kugciniwe ✓", emailInvalid: "Loko akubukeki njenge-imeyili lesebentako.",
  },
  ve: {
    statusActive: "I khou shuma", statusPending: "I khou lindela", statusSuspended: "Yo imiswa",
    ofClicks: "ya u kwama", ofSignups: "ya u ḓiṅwalisa",
    payoutTitle: "Mbadelo", nextPayout: "Mbadelo i tevhelaho", payoutNote: "Zwoṱhe zwi wanalaho nga tshenetsho tshifhinga zwi rumelwa kha akhaunthu yaṋu ya PayPal, hu si na mutengo wa fhasi.",
    refTitle: "Vhe vha ḓiṅwalisa nga inwi", refCustomer: "Muthengi", refJoined: "O dzhena nga", refCommission: "Khomishini",
    stPending: "I khou lindela", stAvailable: "I a wanala", stPaid: "Yo badelwa", refEmpty: "A hu athu u vha na vhathu vho themendelwaho vhane vha badela. Kovhekanyani vhukwamani haṋu uri ni wane wa u thoma.",
    greetMorning: "Ndi matsheloni", greetNoon: "Ndi masiari", greetEvening: "Ndi madekwana", greetNight: "Vhusiku havhuḓi",
    linkIndividuals: "Vhathu nga vhoṱhe",
    tabHome: "Hayani", tabMarketing: "Mbambadzo", tabPayments: "Mbadelo",
    howEarnTitle: "Nḓila ine na wana ngayo",
    mktMsgTitle: "Milaedza yo lugelaho u rumelwa", mktMsgHint: "Kopani, dzhenisani ni kovhekane. Vhukwamani haṋu vhu re ngomu.",
    tmpl1: "Ndo wana tshishumiswa tshine tsha ṱalutshedza vhana ipfi ḽiṅwe na ḽiṅwe nga luambo lune vha lu pfesesa nahone tsha vha thusa u tevhela mushumo wa tshikolo. Tshi a fanela u sedzwa: {link}",
    tmpl2: "Kha ṅwana ane a konḓelwa u pfesesa maipfi musi a tshi vhala: Gadit i ṱalutshedza ipfi ḽiṅwe na ḽiṅwe u swika magumoni, nga tsumbo na tshifanyiso. Vhukwamani: {link}",
    tmpl3: "Gadit ndi bugu ya maipfi ine ya ṱalutshedza ipfi ḽiṅwe na ḽiṅwe nga luambo lwa ṅwana nahone ya engedza maipfi awe. Maḓuvha a 14 mahala: {link}",
    copyMsg: "Kopani mulaedza", copiedMsg: "Wo kopiwa ✓",
    creativesTitle: "Zwifanyiso zwa u kovhekana", creativesHint: "Ḓaunilodani ni zwi vhee kha zwa matshilisano, kana ni zwi rumele kha tshigwada tshaṋu.",
    download: "Ḓaunilodani",
    payoutEmailTitle: "PayPal ya mbadelo", payoutEmailHint: "Hune ra rumela khomishini yaṋu hone. Ni nga i shandukisa tshifhinga tshiṅwe na tshiṅwe.",
    payoutEmailPh: "you@example.com", saveBtn: "Vhulungani", savedBtn: "Zwo vhulungwa ✓", emailInvalid: "Iyi a i vhonali u nga ndi imeiḽi yo teaho.",
  },
  nr: {
    statusActive: "Kuyasebenza", statusPending: "Kulindile", statusSuspended: "Kumisiwe",
    ofClicks: "kokuqhwarhaza", ofSignups: "kokubhalisa",
    payoutTitle: "Imbhadelo", nextPayout: "Imbhadelo elandelako", payoutNote: "Koke okutholakalako ngesikhatheso kuthunyelwa ku-akhawunti yakho ye-PayPal, ngaphandle kwesamba esincani.",
    refTitle: "Ababhalise ngawe", refCustomer: "Ikhasimende", refJoined: "Lijoyine", refCommission: "Ikhomitjhini",
    stPending: "Kulindile", stAvailable: "Kuyatholakala", stPaid: "Kubhadelwe", refEmpty: "Akukabikhona abaletheke ngawe ababhadelako. Abelana ngelinki yakho bona uthole wokuthoma.",
    greetMorning: "Livuke njani", greetNoon: "Lotjhani", greetEvening: "Lotjhani ntambama", greetNight: "Ulale kuhle",
    linkIndividuals: "Abantu ngamunye",
    tabHome: "Ekhaya", tabMarketing: "Ukumaketha", tabPayments: "Iimbhadelo",
    howEarnTitle: "Indlela ozuza ngayo",
    mktMsgTitle: "Imilayezo elungele ukuthunyelwa", mktMsgHint: "Kopa, namathisela, wabelane. Ilinki yakho isengaphakathi.",
    tmpl1: "Ngithole isisetjenziswa esihlathulula ilizwi ngalinye kubantwana ngelimi abalizwisisako begodu sibasize bona baragele phambili nomsebenzi wesikolo. Kufanele ukusibona: {link}",
    tmpl2: "Kumntwana obudisi ukuzwisisa amezwi nakafundako: i-Gadit ihlathulula ilizwi ngalinye ngokuzeleko, ngezibonelo nesithombe. Ilinki: {link}",
    tmpl3: "I-Gadit sisihlathululimezwi esihlathulula ilizwi ngalinye ngelimi lomntwana begodu sikhulise amezwi akwaziko. Amalanga ali-14 mahala: {link}",
    copyMsg: "Kopa umlayezo", copiedMsg: "Kukopiwe ✓",
    creativesTitle: "Izithombe zokwabelana", creativesHint: "Dawuniloda bese uthumela kezokuthintana, namkha uthumele eqenjini lakho.",
    download: "Dawuniloda",
    payoutEmailTitle: "I-PayPal yeembhadelo", payoutEmailHint: "Lapho sithumela khona ikhomitjhini yakho. Ungayitjhentjha nanyana kunini.",
    payoutEmailPh: "you@example.com", saveBtn: "Bulunga", savedBtn: "Kubulungiwe ✓", emailInvalid: "Lokho akubonakali njenge-imeyili elungileko.",
  },
  vi: { statusActive: "Đang hoạt động", statusPending: "Đang chờ", statusSuspended: "Tạm dừng", ofClicks: "lượt nhấp", ofSignups: "lượt đăng ký", payoutTitle: "Chi trả", nextPayout: "Lần chi trả tiếp theo", payoutNote: "Mọi khoản có sẵn vào lúc đó sẽ được gửi đến tài khoản PayPal của bạn, không có số tiền tối thiểu.", refTitle: "Những người đăng ký qua bạn", refCustomer: "Khách hàng", refJoined: "Đã tham gia", refCommission: "Hoa hồng", stPending: "Đang chờ", stAvailable: "Khả dụng", stPaid: "Đã trả", refEmpty: "Chưa có giới thiệu trả phí nào. Hãy chia sẻ liên kết của bạn để có người đầu tiên.", greetMorning: "Chào buổi sáng", greetNoon: "Chào buổi chiều", greetEvening: "Chào buổi tối", greetNight: "Chúc ngủ ngon", linkIndividuals: "Cá nhân", tabHome: "Trang chủ", tabMarketing: "Tiếp thị", tabPayments: "Chi trả", howEarnTitle: "Cách bạn kiếm tiền", mktMsgTitle: "Tin nhắn sẵn sàng gửi", mktMsgHint: "Sao chép, dán và chia sẻ. Liên kết cá nhân của bạn đã có sẵn bên trong.", tmpl1: "Tôi tìm được một công cụ giải thích mọi từ cho trẻ bằng ngôn ngữ mà các em hiểu và giúp các em theo kịp bài vở ở trường. Đáng để xem: {link}", tmpl2: "Dành cho trẻ gặp khó khăn khi hiểu từ ngữ lúc đọc: Gadit giải thích mọi từ đến tận cùng, kèm ví dụ và hình ảnh. Liên kết: {link}", tmpl3: "Gadit là một cuốn từ điển giải thích mọi từ bằng chính ngôn ngữ của trẻ và xây dựng vốn từ vựng cho các em. Miễn phí 14 ngày: {link}", copyMsg: "Sao chép tin nhắn", copiedMsg: "Đã sao chép ✓", creativesTitle: "Hình ảnh để chia sẻ", creativesHint: "Tải xuống và đăng lên mạng xã hội, hoặc gửi cho nhóm của bạn.", download: "Tải xuống", payoutEmailTitle: "PayPal để chi trả", payoutEmailHint: "Nơi chúng tôi gửi hoa hồng của bạn. Bạn có thể thay đổi bất cứ lúc nào.", payoutEmailPh: "you@example.com", saveBtn: "Lưu", savedBtn: "Đã lưu ✓", emailInvalid: "Địa chỉ email này có vẻ không hợp lệ." },
  fil: { statusActive: "Aktibo", statusPending: "Nakabinbin", statusSuspended: "Naka-pause", ofClicks: "ng mga pag-click", ofSignups: "ng mga pag-sign up", payoutTitle: "Bayad", nextPayout: "Susunod na bayad", payoutNote: "Lahat ng available pagdating ng panahong iyon ay ipapadala sa iyong PayPal account, nang walang minimum na halaga.", refTitle: "Sino ang nag-sign up sa pamamagitan mo", refCustomer: "Customer", refJoined: "Sumali", refCommission: "Komisyon", stPending: "Nakabinbin", stAvailable: "Available", stPaid: "Bayad na", refEmpty: "Wala pang bayad na referral. Ibahagi ang iyong link para makuha ang una mo.", greetMorning: "Magandang umaga", greetNoon: "Magandang hapon", greetEvening: "Magandang gabi", greetNight: "Magandang gabi at matulog nang mahimbing", linkIndividuals: "Mga Indibidwal", tabHome: "Home", tabMarketing: "Marketing", tabPayments: "Mga Bayad", howEarnTitle: "Paano ka kumikita", mktMsgTitle: "Mga mensaheng handa nang ipadala", mktMsgHint: "Kopyahin, i-paste at ibahagi. Nasa loob na ang iyong personal na link.", tmpl1: "May nakita akong tool na nagpapaliwanag ng bawat salita sa mga bata sa wikang nauunawaan nila at tumutulong sa kanilang makasabay sa gawaing pampaaralan. Sulit tingnan: {link}", tmpl2: "Para sa batang nahihirapang umunawa ng mga salita habang nagbabasa: ipinapaliwanag ng Gadit ang bawat salita nang buong-buo, may mga halimbawa at larawan. Link: {link}", tmpl3: "Ang Gadit ay diksyunaryo na nagpapaliwanag ng bawat salita sa sariling wika ng bata at nagpapalawak ng kanilang bokabularyo. Libre nang 14 na araw: {link}", copyMsg: "Kopyahin ang mensahe", copiedMsg: "Nakopya ✓", creativesTitle: "Mga larawang maibabahagi", creativesHint: "I-download at i-post sa social media, o ipadala sa iyong grupo.", download: "I-download", payoutEmailTitle: "PayPal para sa mga bayad", payoutEmailHint: "Kung saan namin ipinapadala ang iyong komisyon. Puwede mo itong baguhin anumang oras.", payoutEmailPh: "you@example.com", saveBtn: "I-save", savedBtn: "Na-save ✓", emailInvalid: "Mukhang hindi ito wastong email." },
  af: { statusActive: "Aktief", statusPending: "Hangende", statusSuspended: "Gepouseer", ofClicks: "van klieks", ofSignups: "van aanmeldings", payoutTitle: "Uitbetaling", nextPayout: "Volgende uitbetaling", payoutNote: "Alles wat teen daardie tyd beskikbaar is, word na jou PayPal-rekening gestuur, sonder ’n minimum bedrag.", refTitle: "Wie deur jou aangemeld het", refCustomer: "Kliënt", refJoined: "Aangesluit", refCommission: "Kommissie", stPending: "Hangende", stAvailable: "Beskikbaar", stPaid: "Betaal", refEmpty: "Nog geen betalende verwysings nie. Deel jou skakel om jou eerste een te kry.", greetMorning: "Goeiemôre", greetNoon: "Goeiemiddag", greetEvening: "Goeienaand", greetNight: "Goeienag", linkIndividuals: "Individue", tabHome: "Tuis", tabMarketing: "Bemarking", tabPayments: "Uitbetalings", howEarnTitle: "Hoe jy verdien", mktMsgTitle: "Klaargemaakte boodskappe", mktMsgHint: "Kopieer, plak en deel. Jou persoonlike skakel is reeds binne-in.", tmpl1: "Ek het 'n hulpmiddel gekry wat elke woord vir kinders verduidelik in 'n taal wat hulle verstaan en hulle help om by te bly met skoolwerk. Die moeite werd: {link}", tmpl2: "Vir 'n kind wat sukkel om woorde te verstaan terwyl hulle lees: Gadit verduidelik elke woord heeltemal deur, met voorbeelde en 'n prent. Skakel: {link}", tmpl3: "Gadit is 'n woordeboek wat elke woord in 'n kind se eie taal verduidelik en hul woordeskat bou. 14 dae gratis: {link}", copyMsg: "Kopieer boodskap", copiedMsg: "Gekopieer ✓", creativesTitle: "Prente om te deel", creativesHint: "Laai af en plaas op sosiale media, of stuur na jou groep.", download: "Laai af", payoutEmailTitle: "PayPal vir uitbetalings", payoutEmailHint: "Waarheen ons jou kommissie stuur. Jy kan dit enige tyd verander.", payoutEmailPh: "you@example.com", saveBtn: "Stoor", savedBtn: "Gestoor ✓", emailInvalid: "Dit lyk nie soos 'n geldige e-pos nie." },
  sw: { statusActive: "Inatumika", statusPending: "Inasubiri", statusSuspended: "Imesitishwa", ofClicks: "ya mibofyo", ofSignups: "ya usajili", payoutTitle: "Malipo", nextPayout: "Malipo yajayo", payoutNote: "Kila kitu kitakachokuwa kinapatikana kufikia wakati huo kitatumwa kwenye akaunti yako ya PayPal, bila kiwango cha chini.", refTitle: "Waliojisajili kupitia wewe", refCustomer: "Mteja", refJoined: "Alijiunga", refCommission: "Komisheni", stPending: "Inasubiri", stAvailable: "Inapatikana", stPaid: "Imelipwa", refEmpty: "Bado hakuna rufaa zinazolipa. Shiriki kiungo chako ili upate wa kwanza.", greetMorning: "Habari za asubuhi", greetNoon: "Habari za mchana", greetEvening: "Habari za jioni", greetNight: "Usiku mwema", linkIndividuals: "Watu binafsi", tabHome: "Nyumbani", tabMarketing: "Uuzaji", tabPayments: "Malipo", howEarnTitle: "Jinsi unavyopata", mktMsgTitle: "Ujumbe tayari kutumwa", mktMsgHint: "Nakili, bandika na ushiriki. Kiungo chako binafsi tayari kimo ndani.", tmpl1: "Nimepata zana inayoeleza kila neno kwa watoto kwa lugha wanayoielewa na kuwasaidia kuendana na kazi za shule. Inafaa kuangaliwa: {link}", tmpl2: "Kwa mtoto anayehangaika kuelewa maneno wakati wa kusoma: Gadit hueleza kila neno hadi mwisho, kwa mifano na picha. Kiungo: {link}", tmpl3: "Gadit ni kamusi inayoeleza kila neno kwa lugha ya mtoto mwenyewe na kujenga msamiati wake. Bila malipo kwa siku 14: {link}", copyMsg: "Nakili ujumbe", copiedMsg: "Imenakiliwa ✓", creativesTitle: "Picha za kushiriki", creativesHint: "Pakua na uchapishe kwenye mitandao ya kijamii, au tuma kwa kikundi chako.", download: "Pakua", payoutEmailTitle: "PayPal kwa malipo", payoutEmailHint: "Mahali tunapotuma komisheni yako. Unaweza kubadilisha wakati wowote.", payoutEmailPh: "you@example.com", saveBtn: "Hifadhi", savedBtn: "Imehifadhiwa ✓", emailInvalid: "Hiyo haionekani kama barua pepe halali." },
  "zh-CN": { statusActive: "已激活", statusPending: "待处理", statusSuspended: "已暂停", ofClicks: "点击量", ofSignups: "注册量", payoutTitle: "结算", nextPayout: "下次结算", payoutNote: "到那时可用的金额都会发送到你的PayPal账户，没有最低金额限制。", refTitle: "通过你注册的用户", refCustomer: "客户", refJoined: "加入时间", refCommission: "佣金", stPending: "待结算", stAvailable: "可提取", stPaid: "已支付", refEmpty: "还没有付费推荐。分享你的链接，获得第一位。", greetMorning: "早上好", greetNoon: "下午好", greetEvening: "晚上好", greetNight: "晚安", linkIndividuals: "个人用户", tabHome: "主页", tabMarketing: "营销", tabPayments: "结算", howEarnTitle: "你如何赚取佣金", mktMsgTitle: "现成的分享文案", mktMsgHint: "复制、粘贴并分享。你的专属链接已经包含在内。", tmpl1: "我发现了一个工具，能用孩子听得懂的语言解释每个词，帮助他们跟上学业。值得一看：{link}", tmpl2: "如果孩子在阅读时难以理解词语：Gadit 会把每个词彻底讲清楚，配有例句和图片。链接：{link}", tmpl3: "Gadit 是一款用孩子的母语解释每个词、帮助他们积累词汇的词典。免费试用 14 天：{link}", copyMsg: "复制文案", copiedMsg: "已复制 ✓", creativesTitle: "可分享的图片", creativesHint: "下载后发布到社交平台，或发送到你的群组。", download: "下载", payoutEmailTitle: "用于结算的 PayPal", payoutEmailHint: "我们把佣金发送到这里。你随时可以更改。", payoutEmailPh: "you@example.com", saveBtn: "保存", savedBtn: "已保存 ✓", emailInvalid: "这看起来不是有效的邮箱地址。" },
  "zh-TW": { statusActive: "已啟用", statusPending: "待處理", statusSuspended: "已暫停", ofClicks: "點擊次數", ofSignups: "註冊人數", payoutTitle: "結算", nextPayout: "下次結算", payoutNote: "到那時可用的金額都會發送到你的PayPal帳戶，沒有最低金額限制。", refTitle: "透過你註冊的用戶", refCustomer: "客戶", refJoined: "加入時間", refCommission: "佣金", stPending: "待結算", stAvailable: "可提取", stPaid: "已支付", refEmpty: "還沒有付費推薦。分享你的連結，獲得第一位。", greetMorning: "早安", greetNoon: "午安", greetEvening: "晚上好", greetNight: "晚安", linkIndividuals: "個人用戶", tabHome: "首頁", tabMarketing: "行銷", tabPayments: "結算", howEarnTitle: "你如何賺取佣金", mktMsgTitle: "現成的分享文案", mktMsgHint: "複製、貼上並分享。你的專屬連結已經包含在內。", tmpl1: "我發現了一個工具，能用孩子聽得懂的語言解釋每個詞，幫助他們跟上課業。值得一看：{link}", tmpl2: "如果孩子在閱讀時難以理解詞語：Gadit 會把每個詞徹底講清楚，附有例句和圖片。連結：{link}", tmpl3: "Gadit 是一款用孩子的母語解釋每個詞、幫助他們累積詞彙的詞典。免費試用 14 天：{link}", copyMsg: "複製文案", copiedMsg: "已複製 ✓", creativesTitle: "可分享的圖片", creativesHint: "下載後發布到社群平台，或傳送到你的群組。", download: "下載", payoutEmailTitle: "用於結算的 PayPal", payoutEmailHint: "我們把佣金發送到這裡。你隨時可以更改。", payoutEmailPh: "you@example.com", saveBtn: "儲存", savedBtn: "已儲存 ✓", emailInvalid: "這看起來不是有效的電子郵件地址。" },
  ko: { statusActive: "활성", statusPending: "대기 중", statusSuspended: "일시중지", ofClicks: "클릭 수", ofSignups: "가입 수", payoutTitle: "정산", nextPayout: "다음 정산", payoutNote: "그때까지 사용 가능한 금액은 최소 금액 제한 없이 PayPal 계정으로 보내드립니다.", refTitle: "나를 통해 가입한 사람", refCustomer: "고객", refJoined: "가입일", refCommission: "수수료", stPending: "대기 중", stAvailable: "출금 가능", stPaid: "지급 완료", refEmpty: "아직 유료 추천이 없습니다. 링크를 공유해 첫 추천을 받아보세요.", greetMorning: "좋은 아침이에요", greetNoon: "좋은 오후예요", greetEvening: "좋은 저녁이에요", greetNight: "안녕히 주무세요", linkIndividuals: "개인", tabHome: "홈", tabMarketing: "마케팅", tabPayments: "정산", howEarnTitle: "수익을 얻는 방법", mktMsgTitle: "바로 보낼 수 있는 메시지", mktMsgHint: "복사해서 붙여넣고 공유하세요. 개인 링크가 이미 포함되어 있습니다.", tmpl1: "아이가 이해할 수 있는 언어로 모든 단어를 설명해 학업을 따라가도록 도와주는 도구를 찾았어요. 한번 보세요: {link}", tmpl2: "책을 읽으며 단어를 이해하기 어려워하는 아이에게: Gadit은 모든 단어를 예문과 그림과 함께 끝까지 설명해 줍니다. 링크: {link}", tmpl3: "Gadit은 아이의 모국어로 모든 단어를 설명하고 어휘력을 키워주는 사전입니다. 14일 무료: {link}", copyMsg: "메시지 복사", copiedMsg: "복사됨 ✓", creativesTitle: "공유할 이미지", creativesHint: "내려받아 소셜 미디어에 올리거나 그룹에 보내세요.", download: "다운로드", payoutEmailTitle: "정산용 PayPal", payoutEmailHint: "수수료를 보내드릴 곳입니다. 언제든지 변경할 수 있습니다.", payoutEmailPh: "you@example.com", saveBtn: "저장", savedBtn: "저장됨 ✓", emailInvalid: "유효한 이메일 주소가 아닌 것 같습니다." },
  th: { statusActive: "ใช้งานอยู่", statusPending: "รอดำเนินการ", statusSuspended: "หยุดชั่วคราว", ofClicks: "การคลิก", ofSignups: "การสมัคร", payoutTitle: "การจ่ายเงิน", nextPayout: "การจ่ายเงินครั้งถัดไป", payoutNote: "ทุกอย่างที่พร้อมภายในเวลานั้นจะถูกส่งไปยังบัญชี PayPal ของคุณโดยไม่มีขั้นต่ำ", refTitle: "ผู้ที่สมัครผ่านคุณ", refCustomer: "ลูกค้า", refJoined: "เข้าร่วมเมื่อ", refCommission: "ค่าคอมมิชชั่น", stPending: "รอดำเนินการ", stAvailable: "พร้อมถอน", stPaid: "จ่ายแล้ว", refEmpty: "ยังไม่มีการแนะนำที่ชำระเงิน แชร์ลิงก์ของคุณเพื่อรับคนแรก", greetMorning: "อรุณสวัสดิ์", greetNoon: "สวัสดีตอนบ่าย", greetEvening: "สวัสดีตอนเย็น", greetNight: "ราตรีสวัสดิ์", linkIndividuals: "บุคคลทั่วไป", tabHome: "หน้าแรก", tabMarketing: "การตลาด", tabPayments: "การจ่ายเงิน", howEarnTitle: "วิธีที่คุณได้รับรายได้", mktMsgTitle: "ข้อความพร้อมส่ง", mktMsgHint: "คัดลอก วาง แล้วแชร์ ลิงก์ส่วนตัวของคุณอยู่ในนั้นแล้ว", tmpl1: "ฉันเจอเครื่องมือที่อธิบายทุกคำด้วยภาษาที่เด็กเข้าใจ และช่วยให้พวกเขาตามบทเรียนได้ทัน ลองดูสิ: {link}", tmpl2: "สำหรับเด็กที่เข้าใจคำศัพท์ขณะอ่านได้ยาก: Gadit อธิบายทุกคำอย่างละเอียดจนหมด พร้อมตัวอย่างและรูปภาพ ลิงก์: {link}", tmpl3: "Gadit คือพจนานุกรมที่อธิบายทุกคำด้วยภาษาของเด็กเอง และช่วยสร้างคลังคำศัพท์ ทดลองใช้ฟรี 14 วัน: {link}", copyMsg: "คัดลอกข้อความ", copiedMsg: "คัดลอกแล้ว ✓", creativesTitle: "รูปภาพสำหรับแชร์", creativesHint: "ดาวน์โหลดแล้วโพสต์บนโซเชียล หรือส่งไปยังกลุ่มของคุณ", download: "ดาวน์โหลด", payoutEmailTitle: "PayPal สำหรับรับเงิน", payoutEmailHint: "ที่ที่เราจะส่งค่าคอมมิชชั่นให้คุณ คุณเปลี่ยนได้ทุกเมื่อ", payoutEmailPh: "you@example.com", saveBtn: "บันทึก", savedBtn: "บันทึกแล้ว ✓", emailInvalid: "ดูเหมือนว่านี่ไม่ใช่อีเมลที่ถูกต้อง" },
  bn: { statusActive: "সক্রিয়", statusPending: "অপেক্ষমাণ", statusSuspended: "স্থগিত", ofClicks: "ক্লিকের", ofSignups: "সাইনআপের", payoutTitle: "পেআউট", nextPayout: "পরবর্তী পেআউট", payoutNote: "ততক্ষণে যা উপলভ্য হবে, সবই আপনার PayPal অ্যাকাউন্টে পাঠানো হবে, কোনো ন্যূনতম পরিমাণ ছাড়া।", refTitle: "যারা আপনার মাধ্যমে সাইন আপ করেছেন", refCustomer: "গ্রাহক", refJoined: "যোগ দিয়েছেন", refCommission: "কমিশন", stPending: "অপেক্ষমাণ", stAvailable: "উপলব্ধ", stPaid: "পরিশোধিত", refEmpty: "এখনও কোনও পেইড রেফারেল নেই। প্রথমটি পেতে আপনার লিঙ্ক শেয়ার করুন।", greetMorning: "সুপ্রভাত", greetNoon: "শুভ অপরাহ্ন", greetEvening: "শুভ সন্ধ্যা", greetNight: "শুভ রাত্রি", linkIndividuals: "ব্যক্তি", tabHome: "হোম", tabMarketing: "মার্কেটিং", tabPayments: "পেআউট", howEarnTitle: "আপনি কীভাবে আয় করবেন", mktMsgTitle: "পাঠানোর জন্য প্রস্তুত বার্তা", mktMsgHint: "কপি করুন, পেস্ট করুন এবং শেয়ার করুন। আপনার ব্যক্তিগত লিঙ্ক এর মধ্যেই আছে।", tmpl1: "আমি এমন একটি টুল খুঁজে পেয়েছি যা শিশুদের বোধগম্য ভাষায় প্রতিটি শব্দ ব্যাখ্যা করে এবং পড়াশোনায় এগিয়ে থাকতে সাহায্য করে। একবার দেখুন: {link}", tmpl2: "যে শিশু পড়ার সময় শব্দ বুঝতে কষ্ট পায় তার জন্য: Gadit প্রতিটি শব্দ উদাহরণ ও ছবিসহ সম্পূর্ণভাবে ব্যাখ্যা করে। লিঙ্ক: {link}", tmpl3: "Gadit এমন একটি অভিধান যা শিশুর নিজের ভাষায় প্রতিটি শব্দ ব্যাখ্যা করে এবং তার শব্দভাণ্ডার গড়ে তোলে। ১৪ দিন বিনামূল্যে: {link}", copyMsg: "বার্তা কপি করুন", copiedMsg: "কপি হয়েছে ✓", creativesTitle: "শেয়ার করার জন্য ছবি", creativesHint: "ডাউনলোড করে সোশ্যাল মিডিয়ায় পোস্ট করুন, বা আপনার গ্রুপে পাঠান।", download: "ডাউনলোড", payoutEmailTitle: "পেআউটের জন্য PayPal", payoutEmailHint: "আমরা যেখানে আপনার কমিশন পাঠাব। আপনি যেকোনো সময় এটি পরিবর্তন করতে পারেন।", payoutEmailPh: "you@example.com", saveBtn: "সংরক্ষণ করুন", savedBtn: "সংরক্ষিত হয়েছে ✓", emailInvalid: "এটি একটি বৈধ ইমেল বলে মনে হচ্ছে না।" },
  da: { statusActive: "Aktiv", statusPending: "Afventer", statusSuspended: "Sat på pause", ofClicks: "af klik", ofSignups: "af tilmeldinger", payoutTitle: "Udbetaling", nextPayout: "Næste udbetaling", payoutNote: "Alt, der er tilgængeligt på det tidspunkt, sendes til din PayPal-konto uden minimumsbeløb.", refTitle: "Hvem har tilmeldt sig gennem dig", refCustomer: "Kunde", refJoined: "Tilmeldt", refCommission: "Provision", stPending: "Afventer", stAvailable: "Tilgængelig", stPaid: "Betalt", refEmpty: "Ingen betalende henvisninger endnu. Del dit link for at få den første.", greetMorning: "Godmorgen", greetNoon: "God eftermiddag", greetEvening: "God aften", greetNight: "Godnat", linkIndividuals: "Privatpersoner", tabHome: "Hjem", tabMarketing: "Markedsføring", tabPayments: "Udbetalinger", howEarnTitle: "Sådan tjener du", mktMsgTitle: "Beskeder klar til at sende", mktMsgHint: "Kopier, indsæt og del. Dit personlige link er allerede med.", tmpl1: "Jeg har fundet et værktøj, der forklarer hvert ord for børn på et sprog, de forstår, og hjælper dem med at følge med i skolen. Værd at kigge på: {link}", tmpl2: "Til et barn, der har svært ved at forstå ord under læsning: Gadit forklarer hvert ord hele vejen igennem, med eksempler og et billede. Link: {link}", tmpl3: "Gadit er en ordbog, der forklarer hvert ord på barnets eget sprog og opbygger deres ordforråd. 14 dage gratis: {link}", copyMsg: "Kopier besked", copiedMsg: "Kopieret ✓", creativesTitle: "Billeder til at dele", creativesHint: "Download og del på sociale medier, eller send til din gruppe.", download: "Download", payoutEmailTitle: "PayPal til udbetalinger", payoutEmailHint: "Her sender vi din provision. Du kan ændre det når som helst.", payoutEmailPh: "you@example.com", saveBtn: "Gem", savedBtn: "Gemt ✓", emailInvalid: "Det ligner ikke en gyldig e-mail." },
  hu: { statusActive: "Aktív", statusPending: "Függőben", statusSuspended: "Szüneteltetve", ofClicks: "kattintásból", ofSignups: "regisztrációból", payoutTitle: "Kifizetés", nextPayout: "Következő kifizetés", payoutNote: "Minden, ami addigra elérhető, minimum összeg nélkül kerül elküldésre a PayPal-fiókodra.", refTitle: "Akik rajtad keresztül regisztráltak", refCustomer: "Ügyfél", refJoined: "Csatlakozott", refCommission: "Jutalék", stPending: "Függőben", stAvailable: "Elérhető", stPaid: "Kifizetve", refEmpty: "Még nincs fizető ajánlás. Oszd meg a linkedet, hogy megszerezd az elsőt.", greetMorning: "Jó reggelt", greetNoon: "Jó napot", greetEvening: "Jó estét", greetNight: "Jó éjszakát", linkIndividuals: "Magánszemélyek", tabHome: "Kezdőlap", tabMarketing: "Marketing", tabPayments: "Kifizetések", howEarnTitle: "Így keresel", mktMsgTitle: "Küldésre kész üzenetek", mktMsgHint: "Másold, illeszd be és oszd meg. A személyes linked már benne van.", tmpl1: "Találtam egy eszközt, amely a gyerekek számára érthető nyelven magyaráz el minden szót, és segít nekik lépést tartani a tananyaggal. Érdemes megnézni: {link}", tmpl2: "Olyan gyereknek, aki nehezen érti a szavakat olvasás közben: a Gadit minden szót alaposan elmagyaráz, példákkal és képpel. Link: {link}", tmpl3: "A Gadit egy szótár, amely a gyermek saját nyelvén magyaráz el minden szót, és bővíti a szókincsét. 14 nap ingyen: {link}", copyMsg: "Üzenet másolása", copiedMsg: "Másolva ✓", creativesTitle: "Megosztható képek", creativesHint: "Töltsd le és oszd meg a közösségi médiában, vagy küldd el a csoportodnak.", download: "Letöltés", payoutEmailTitle: "PayPal a kifizetésekhez", payoutEmailHint: "Ide küldjük a jutalékodat. Bármikor megváltoztathatod.", payoutEmailPh: "you@example.com", saveBtn: "Mentés", savedBtn: "Mentve ✓", emailInvalid: "Ez nem tűnik érvényes e-mail-címnek." },
};

function partnerGreeting(m: (typeof MORE)["en"], hour: number): string {
  if (hour < 5) return m.greetNight;
  if (hour < 12) return m.greetMorning;
  if (hour < 17) return m.greetNoon;
  if (hour < 22) return m.greetEvening;
  return m.greetNight;
}
function greetEmoji(hour: number): string {
  if (hour < 5 || hour >= 22) return "🌙";
  if (hour < 12) return "☀️";
  if (hour < 17) return "🌤️";
  return "🌆";
}

const COPY = {
  uk: {
    dir: "ltr" as const,
    loading: "Завантаження вашої панелі…",
    notFound: "Не вдалося знайти це посилання. Переконайтеся, що ви скопіювали повну адресу з email, або зв'яжіться з нами.",
    hi: "Вітаємо",
    yourLink: "Ваші особисті посилання",
    linksHint: "Одне посилання на продукт. Кожен, хто перейде через нього й зареєструється, закріплюється за вами, будь-якою мовою.",
    linkGeneral: "Gadit (загальне)",
    linkFamilies: "Сім'ї",
    linkSchools: "Школи",
    copy: "Скопіювати посилання",
    copied: "Скопійовано ✓",
    linkLangLabel: "Мова посилання",
    clicks: "Кліки",
    signups: "Реєстрації",
    paying: "Платні клієнти",
    earnings: "Ваш заробіток",
    pending: "В очікуванні",
    available: "Доступно",
    paid: "Виплачено",
    pendingNote: "Стає доступним через 30 днів після кожного платежу",
    tierStandard: "Партнер",
    tierFounder: "Партнер-засновник",
    rateStandard: "30% перший рік · 15% довічно",
    rateFounder: "30% перший рік · 15% довічно",
    howTitle: "Як це працює",
    how1: "Поділіться своїм особистим посиланням.",
    how2: "Кожен, хто зареєструється й заплатить через нього, закріплюється за вами на 60 днів, навіть якщо зареєструється пізніше.",
    how3: "Ви заробляєте за кожен місяць, коли клієнт справді платить. Заробіток стає доступним через 30 днів і виплачується щомісяця.",
    back: "Головна Gadit",
    empty: "Поки немає заробітку. Поділіться посиланням, щоб почати.",
  },
  tr: {
    dir: "ltr" as const,
    loading: "Paneliniz yükleniyor…",
    notFound: "Bu bağlantıyı bulamadık. E-postanızdaki tam adresi kopyaladığınızdan emin olun ya da bizimle iletişime geçin.",
    hi: "Merhaba",
    yourLink: "Kişisel bağlantılarınız",
    linksHint: "Her ürün için bir bağlantı. Bunun üzerinden gelip kaydolan herkes, hangi dilde olursa olsun size işlenir.",
    linkGeneral: "Gadit (genel)",
    linkFamilies: "Aileler",
    linkSchools: "Okullar",
    copy: "Bağlantıyı kopyala",
    copied: "Kopyalandı ✓",
    linkLangLabel: "Bağlantı dili",
    clicks: "Tıklama",
    signups: "Kayıt",
    paying: "Ödeme yapan müşteriler",
    earnings: "Kazançlarınız",
    pending: "Beklemede",
    available: "Kullanılabilir",
    paid: "Ödendi",
    pendingNote: "Her ödemeden 30 gün sonra serbest kalır",
    tierStandard: "Partner",
    tierFounder: "Kurucu Partner",
    rateStandard: "İlk yıl %30 · Ömür boyu %15",
    rateFounder: "İlk yıl %30 · Ömür boyu %15",
    howTitle: "Nasıl çalışır",
    how1: "Kişisel bağlantınızı paylaşın.",
    how2: "Bunun üzerinden kaydolup ödeme yapan herkes, daha sonra kaydolsa bile 60 gün boyunca size işlenir.",
    how3: "Müşterinin gerçekten ödediği her ay için kazanırsınız. Kazançlar 30 gün sonra serbest kalır ve aylık ödenir.",
    back: "Gadit ana sayfası",
    empty: "Henüz kazanç yok. Başlamak için bağlantınızı paylaşın.",
  },
  pl: {
    dir: "ltr" as const,
    loading: "Ładowanie Twojego panelu…",
    notFound: "Nie udało nam się znaleźć tego linku. Upewnij się, że skopiowałeś pełny adres z e-maila, lub skontaktuj się z nami.",
    hi: "Cześć",
    yourLink: "Twoje osobiste linki",
    linksHint: "Jeden link na produkt. Każdy, kto wejdzie przez niego i się zapisze, jest przypisany do Ciebie, w dowolnym języku.",
    linkGeneral: "Gadit (ogólny)",
    linkFamilies: "Rodziny",
    linkSchools: "Szkoły",
    copy: "Kopiuj link",
    copied: "Skopiowano ✓",
    linkLangLabel: "Język linku",
    clicks: "Kliknięcia",
    signups: "Rejestracje",
    paying: "Płacący klienci",
    earnings: "Twoje zarobki",
    pending: "Oczekujące",
    available: "Dostępne",
    paid: "Wypłacone",
    pendingNote: "Uwalnia się 30 dni po każdej płatności",
    tierStandard: "Partner",
    tierFounder: "Partner Założyciel",
    rateStandard: "30% w pierwszym roku · 15% dożywotnio",
    rateFounder: "30% w pierwszym roku · 15% dożywotnio",
    howTitle: "Jak to działa",
    how1: "Udostępnij swój osobisty link.",
    how2: "Każdy, kto zapisze się i zapłaci przez niego, jest przypisany do Ciebie na 60 dni, nawet jeśli zapisze się później.",
    how3: "Zarabiasz za każdy miesiąc, w którym klient rzeczywiście płaci. Zarobki uwalniają się po 30 dniach i są wypłacane co miesiąc.",
    back: "Strona główna Gadit",
    empty: "Jeszcze bez zarobków. Udostępnij swój link, aby zacząć.",
  },
  fa: {
    dir: "rtl" as const,
    loading: "در حال بارگذاری داشبوردت…",
    notFound: "این لینک را پیدا نکردیم. مطمئن شو نشانی کامل را از ایمیلت کپی کرده‌ای، یا با ما تماس بگیر.",
    hi: "سلام",
    yourLink: "لینک‌های شخصی تو",
    linksHint: "یک لینک برای هر محصول. هرکس از راه آن وارد شود و ثبت‌نام کند به نام تو ثبت می‌شود، به هر زبانی.",
    linkGeneral: "Gadit (عمومی)",
    linkFamilies: "خانواده‌ها",
    linkSchools: "مدرسه‌ها",
    copy: "کپی لینک",
    copied: "کپی شد ✓",
    linkLangLabel: "زبان لینک",
    clicks: "کلیک‌ها",
    signups: "ثبت‌نام‌ها",
    paying: "مشتریان پرداخت‌کننده",
    earnings: "درآمد تو",
    pending: "در انتظار",
    available: "در دسترس",
    paid: "پرداخت‌شده",
    pendingNote: "30 روز پس از هر پرداخت آزاد می‌شود",
    tierStandard: "شریک",
    tierFounder: "شریک بنیان‌گذار",
    rateStandard: "30% سال اول · 15% برای همیشه",
    rateFounder: "30% سال اول · 15% برای همیشه",
    howTitle: "چطور کار می‌کند",
    how1: "لینک شخصی‌ات را به اشتراک بگذار.",
    how2: "هرکس از راه آن ثبت‌نام و پرداخت کند تا 60 روز به نام تو ثبت می‌شود، حتی اگر بعداً ثبت‌نام کند.",
    how3: "روی هر ماهی که مشتری واقعاً می‌پردازد کسب می‌کنی. درآمد پس از 30 روز آزاد می‌شود و ماهانه پرداخت می‌گردد.",
    back: "خانه‌ی Gadit",
    empty: "هنوز درآمدی نیست. برای شروع لینکت را به اشتراک بگذار.",
  },
  id: {
    dir: "ltr" as const,
    loading: "Memuat dasbor Anda…",
    notFound: "Kami tidak dapat menemukan tautan ini. Pastikan Anda menyalin alamat lengkap dari email Anda, atau hubungi kami.",
    hi: "Hai",
    yourLink: "Tautan pribadi Anda",
    linksHint: "Satu tautan per produk. Siapa pun yang masuk melaluinya dan mendaftar dikreditkan kepada Anda, dalam bahasa apa pun.",
    linkGeneral: "Gadit (umum)",
    linkFamilies: "Keluarga",
    linkSchools: "Sekolah",
    copy: "Salin tautan",
    copied: "Tersalin ✓",
    linkLangLabel: "Bahasa tautan",
    clicks: "Klik",
    signups: "Pendaftaran",
    paying: "Pelanggan berbayar",
    earnings: "Penghasilan Anda",
    pending: "Tertunda",
    available: "Tersedia",
    paid: "Dibayar",
    pendingNote: "Cair 30 hari setelah setiap pembayaran",
    tierStandard: "Partner",
    tierFounder: "Founder Partner",
    rateStandard: "30% tahun pertama · 15% seumur hidup",
    rateFounder: "30% tahun pertama · 15% seumur hidup",
    howTitle: "Cara kerjanya",
    how1: "Bagikan tautan pribadi Anda.",
    how2: "Siapa pun yang mendaftar dan membayar melaluinya dikreditkan kepada Anda selama 60 hari, meski mereka mendaftar belakangan.",
    how3: "Anda mendapat pada setiap bulan pelanggan benar-benar membayar. Penghasilan cair setelah 30 hari dan dibayarkan bulanan.",
    back: "Beranda Gadit",
    empty: "Belum ada penghasilan. Bagikan tautan Anda untuk memulai.",
  },
  he: {
    dir: "rtl" as const,
    loading: "טוענים את האזור שלכם…",
    notFound: "לא מצאנו את הקישור הזה. כדאי לוודא שכל הכתובת הועתקה מהמייל, או לפנות אלינו.",
    hi: "היי",
    yourLink: "הקישורים האישיים שלכם",
    linksHint: "קישור לכל מוצר. כל מי שנכנס דרכו ונרשם נזקף לכם, בכל שפה.",
    linkGeneral: "Gadit (כללי)",
    linkFamilies: "למשפחות",
    linkSchools: "לבתי ספר",
    copy: "העתקת קישור",
    copied: "הועתק ✓",
    linkLangLabel: "שפת הקישור",
    clicks: "קליקים",
    signups: "נרשמו",
    paying: "לקוחות משלמים",
    earnings: "הרווחים שלכם",
    pending: "בהמתנה",
    available: "זמין לתשלום",
    paid: "שולם",
    pendingNote: "משתחרר 30 יום אחרי כל תשלום",
    tierStandard: "שותף",
    tierFounder: "שותף מייסד",
    rateStandard: "30% שנה ראשונה · 15% לכל החיים",
    rateFounder: "30% שנה ראשונה · 15% לכל החיים",
    howTitle: "איך זה עובד",
    how1: "כדאי לשתף את הקישור האישי שלכם.",
    how2: "כל מי שנרשם ומשלם דרכו משויך אליכם ל-60 יום, גם אם נרשם מאוחר יותר.",
    how3: "על כל חודש שהלקוח משלם בפועל נכנסת עמלה. הרווח משתחרר אחרי 30 יום ומשולם פעם בחודש.",
    back: "לאתר Gadit",
    empty: "עדיין אין רווחים. אפשר לשתף את הקישור ולהתחיל.",
  },
  en: {
    dir: "ltr" as const,
    loading: "Loading your dashboard…",
    notFound: "We couldn't find this link. Make sure you copied the full address from your email, or contact us.",
    hi: "Hi",
    yourLink: "Your personal links",
    linksHint: "One link per product. Anyone who lands through it and signs up is credited to you, in any language.",
    linkGeneral: "Gadit (general)",
    linkFamilies: "Families",
    linkSchools: "Schools",
    copy: "Copy link",
    copied: "Copied ✓",
    linkLangLabel: "Link language",
    clicks: "Clicks",
    signups: "Signups",
    paying: "Paying customers",
    earnings: "Your earnings",
    pending: "Pending",
    available: "Available",
    paid: "Paid",
    pendingNote: "Releases 30 days after each payment",
    tierStandard: "Partner",
    tierFounder: "Founder Partner",
    rateStandard: "30% year one · 15% for life",
    rateFounder: "30% year one · 15% for life",
    howTitle: "How it works",
    how1: "Share your personal link.",
    how2: "Anyone who signs up and pays through it is credited to you for 60 days, even if they sign up later.",
    how3: "You earn on every month the customer actually pays. Earnings release after 30 days and pay out monthly.",
    back: "Gadit home",
    empty: "No earnings yet. Share your link to get started.",
  },
  nl: {
    dir: "ltr" as const,
    loading: "Je dashboard wordt geladen…",
    notFound: "We konden deze link niet vinden. Controleer of je het volledige adres uit je e-mail hebt gekopieerd, of neem contact met ons op.",
    hi: "Hoi",
    yourLink: "Je persoonlijke links",
    linksHint: "Eén link per product. Iedereen die via jouw link binnenkomt en zich aanmeldt, wordt aan jou toegeschreven, in elke taal.",
    linkGeneral: "Gadit (algemeen)",
    linkFamilies: "Gezinnen",
    linkSchools: "Scholen",
    copy: "Link kopiëren",
    copied: "Gekopieerd ✓",
    linkLangLabel: "Taal van de link",
    clicks: "Klikken",
    signups: "Aanmeldingen",
    paying: "Betalende klanten",
    earnings: "Je verdiensten",
    pending: "In behandeling",
    available: "Beschikbaar",
    paid: "Uitbetaald",
    pendingNote: "Vrijgegeven 30 dagen na elke betaling",
    tierStandard: "Partner",
    tierFounder: "Founding Partner",
    rateStandard: "30% in jaar één · 15% levenslang",
    rateFounder: "30% in jaar één · 15% levenslang",
    howTitle: "Hoe het werkt",
    how1: "Deel je persoonlijke link.",
    how2: "Iedereen die zich aanmeldt en via jouw link betaalt, wordt 60 dagen lang aan jou toegeschreven, ook als ze zich later aanmelden.",
    how3: "Je verdient aan elke maand dat de klant daadwerkelijk betaalt. Verdiensten worden na 30 dagen vrijgegeven en maandelijks uitbetaald.",
    back: "Gadit home",
    empty: "Nog geen verdiensten. Deel je link om te beginnen.",
  },
  ar: {
    dir: "rtl" as const,
    loading: "جارٍ تحميل لوحة التحكم الخاصة بك…",
    notFound: "لم نتمكن من العثور على هذا الرابط. تأكد من أنك نسخت العنوان كاملاً من بريدك الإلكتروني، أو تواصل معنا.",
    hi: "مرحباً",
    yourLink: "روابطك الشخصية",
    linksHint: "رابط واحد لكل منتج. كل من يصل عبره ويسجّل يُنسب إليك، بأي لغة.",
    linkGeneral: "Gadit (عام)",
    linkFamilies: "العائلات",
    linkSchools: "المدارس",
    copy: "انسخ الرابط",
    copied: "تم النسخ ✓",
    linkLangLabel: "لغة الرابط",
    clicks: "النقرات",
    signups: "التسجيلات",
    paying: "العملاء المدفوعون",
    earnings: "أرباحك",
    pending: "قيد الانتظار",
    available: "متاح",
    paid: "مدفوع",
    pendingNote: "تُحرَّر بعد 30 يوماً من كل دفعة",
    tierStandard: "شريك",
    tierFounder: "شريك مؤسِّس",
    rateStandard: "30% في السنة الأولى · 15% مدى الحياة",
    rateFounder: "30% في السنة الأولى · 15% مدى الحياة",
    howTitle: "كيف يعمل",
    how1: "شارك رابطك الشخصي.",
    how2: "كل من يسجّل ويدفع عبره يُنسب إليك لمدة 60 يوماً، حتى لو سجّل لاحقاً.",
    how3: "تكسب عن كل شهر يدفع فيه العميل فعلاً. تُحرَّر الأرباح بعد 30 يوماً وتُدفع شهرياً.",
    back: "الصفحة الرئيسية لـ Gadit",
    empty: "لا أرباح بعد. شارك رابطك لتبدأ.",
  },
  ru: {
    dir: "ltr" as const,
    loading: "Загружаем вашу панель…",
    notFound: "Мы не смогли найти эту ссылку. Убедитесь, что скопировали полный адрес из письма, или свяжитесь с нами.",
    hi: "Привет",
    yourLink: "Ваши персональные ссылки",
    linksHint: "Одна ссылка на каждый продукт. Любой, кто перейдёт по ней и зарегистрируется, закрепляется за вами, на любом языке.",
    linkGeneral: "Gadit (общая)",
    linkFamilies: "Семьи",
    linkSchools: "Школы",
    copy: "Копировать ссылку",
    copied: "Скопировано ✓",
    linkLangLabel: "Язык ссылки",
    clicks: "Клики",
    signups: "Регистрации",
    paying: "Платящие клиенты",
    earnings: "Ваш доход",
    pending: "Ожидается",
    available: "Доступно",
    paid: "Выплачено",
    pendingNote: "Открывается через 30 дней после каждой оплаты",
    tierStandard: "Партнёр",
    tierFounder: "Партнёр-основатель",
    rateStandard: "30% в первый год · 15% пожизненно",
    rateFounder: "30% в первый год · 15% пожизненно",
    howTitle: "Как это работает",
    how1: "Поделитесь своей персональной ссылкой.",
    how2: "Любой, кто зарегистрируется и оплатит по ней, закрепляется за вами на 60 дней, даже если зарегистрируется позже.",
    how3: "Вы зарабатываете за каждый месяц, который клиент реально оплачивает. Доход открывается через 30 дней и выплачивается ежемесячно.",
    back: "Главная Gadit",
    empty: "Пока нет дохода. Поделитесь своей ссылкой, чтобы начать.",
  },
  es: {
    dir: "ltr" as const,
    loading: "Cargando tu panel…",
    notFound: "No pudimos encontrar este enlace. Asegúrate de haber copiado la dirección completa de tu correo, o contáctanos.",
    hi: "Hola",
    yourLink: "Tus enlaces personales",
    linksHint: "Un enlace por producto. Cualquiera que llegue a través de él y se registre queda asociado a ti, en cualquier idioma.",
    linkGeneral: "Gadit (general)",
    linkFamilies: "Familias",
    linkSchools: "Colegios",
    copy: "Copiar enlace",
    copied: "Copiado ✓",
    linkLangLabel: "Idioma del enlace",
    clicks: "Clics",
    signups: "Registros",
    paying: "Clientes de pago",
    earnings: "Tus ganancias",
    pending: "Pendiente",
    available: "Disponible",
    paid: "Pagado",
    pendingNote: "Se libera 30 días después de cada pago",
    tierStandard: "Socio",
    tierFounder: "Socio Fundador",
    rateStandard: "30% el primer año · 15% de por vida",
    rateFounder: "30% el primer año · 15% de por vida",
    howTitle: "Cómo funciona",
    how1: "Comparte tu enlace personal.",
    how2: "Cualquiera que se registre y pague a través de él queda asociado a ti durante 60 días, aunque se registre más tarde.",
    how3: "Ganas por cada mes que el cliente paga de verdad. Las ganancias se liberan tras 30 días y se pagan mensualmente.",
    back: "Inicio de Gadit",
    empty: "Aún no hay ganancias. Comparte tu enlace para empezar.",
  },
  pt: {
    dir: "ltr" as const,
    loading: "Carregando seu painel…",
    notFound: "Não encontramos este link. Confira se você copiou o endereço completo do seu e-mail, ou fale com a gente.",
    hi: "Olá",
    yourLink: "Seus links pessoais",
    linksHint: "Um link por produto. Qualquer pessoa que chegar por ele e se cadastrar fica creditada a você, em qualquer idioma.",
    linkGeneral: "Gadit (geral)",
    linkFamilies: "Famílias",
    linkSchools: "Escolas",
    copy: "Copiar link",
    copied: "Copiado ✓",
    linkLangLabel: "Idioma do link",
    clicks: "Cliques",
    signups: "Cadastros",
    paying: "Clientes pagantes",
    earnings: "Seus ganhos",
    pending: "Pendente",
    available: "Disponível",
    paid: "Pago",
    pendingNote: "Libera 30 dias após cada pagamento",
    tierStandard: "Parceiro",
    tierFounder: "Parceiro Fundador",
    rateStandard: "30% no primeiro ano · 15% para sempre",
    rateFounder: "30% no primeiro ano · 15% para sempre",
    howTitle: "Como funciona",
    how1: "Compartilhe seu link pessoal.",
    how2: "Qualquer pessoa que se cadastrar e pagar por ele fica creditada a você por 60 dias, mesmo que se cadastre depois.",
    how3: "Você ganha em cada mês que o cliente realmente paga. Os ganhos liberam após 30 dias e são pagos todo mês.",
    back: "Início do Gadit",
    empty: "Nenhum ganho ainda. Compartilhe seu link para começar.",
  },
  fr: {
    dir: "ltr" as const,
    loading: "Chargement de votre tableau de bord…",
    notFound: "Nous n'avons pas trouvé ce lien. Assurez-vous d'avoir copié l'adresse complète depuis votre e-mail, ou contactez-nous.",
    hi: "Bonjour",
    yourLink: "Vos liens personnels",
    linksHint: "Un lien par produit. Toute personne qui arrive via ce lien et s'inscrit vous est attribuée, dans n'importe quelle langue.",
    linkGeneral: "Gadit (général)",
    linkFamilies: "Familles",
    linkSchools: "Écoles",
    copy: "Copier le lien",
    copied: "Copié ✓",
    linkLangLabel: "Langue du lien",
    clicks: "Clics",
    signups: "Inscriptions",
    paying: "Clients payants",
    earnings: "Vos gains",
    pending: "En attente",
    available: "Disponible",
    paid: "Payé",
    pendingNote: "Débloqué 30 jours après chaque paiement",
    tierStandard: "Partenaire",
    tierFounder: "Partenaire fondateur",
    rateStandard: "30% la première année · 15% à vie",
    rateFounder: "30% la première année · 15% à vie",
    howTitle: "Comment ça marche",
    how1: "Partagez votre lien personnel.",
    how2: "Toute personne qui s'inscrit et paie via ce lien vous est attribuée pendant 60 jours, même si elle s'inscrit plus tard.",
    how3: "Vous gagnez sur chaque mois réellement payé par le client. Les gains sont débloqués après 30 jours et versés chaque mois.",
    back: "Accueil Gadit",
    empty: "Aucun gain pour le moment. Partagez votre lien pour commencer.",
  },
  de: {
    dir: "ltr" as const,
    loading: "Dein Dashboard wird geladen…",
    notFound: "Wir konnten diesen Link nicht finden. Stelle sicher, dass du die vollständige Adresse aus deiner E-Mail kopiert hast, oder kontaktiere uns.",
    hi: "Hallo",
    yourLink: "Deine persönlichen Links",
    linksHint: "Ein Link pro Produkt. Jeder, der darüber landet und sich anmeldet, wird dir zugerechnet, in jeder Sprache.",
    linkGeneral: "Gadit (allgemein)",
    linkFamilies: "Familien",
    linkSchools: "Schulen",
    copy: "Link kopieren",
    copied: "Kopiert ✓",
    linkLangLabel: "Sprache des Links",
    clicks: "Klicks",
    signups: "Anmeldungen",
    paying: "Zahlende Kunden",
    earnings: "Deine Einnahmen",
    pending: "Ausstehend",
    available: "Verfügbar",
    paid: "Ausgezahlt",
    pendingNote: "Freigabe 30 Tage nach jeder Zahlung",
    tierStandard: "Partner",
    tierFounder: "Gründungspartner",
    rateStandard: "30% im ersten Jahr · 15% ein Leben lang",
    rateFounder: "30% im ersten Jahr · 15% ein Leben lang",
    howTitle: "So funktioniert es",
    how1: "Teile deinen persönlichen Link.",
    how2: "Jeder, der sich darüber anmeldet und zahlt, wird dir 60 Tage lang zugerechnet, auch wenn er sich erst später anmeldet.",
    how3: "Du verdienst in jedem Monat, in dem der Kunde tatsächlich zahlt. Die Einnahmen werden nach 30 Tagen freigegeben und monatlich ausgezahlt.",
    back: "Zur Gadit-Startseite",
    empty: "Noch keine Einnahmen. Teile deinen Link, um loszulegen.",
  },
  cs: {
    dir: "ltr" as const,
    loading: "Načítání vaší nástěnky…",
    notFound: "Tento odkaz se nám nepodařilo najít. Zkontrolujte, že jste zkopírovali celou adresu z e-mailu, nebo nás kontaktujte.",
    hi: "Ahoj",
    yourLink: "Vaše osobní odkazy",
    linksHint: "Jeden odkaz na produkt. Každý, kdo přes něj přijde a zaregistruje se, je vám připsán, v jakémkoli jazyce.",
    linkGeneral: "Gadit (obecně)",
    linkFamilies: "Rodiny",
    linkSchools: "Školy",
    copy: "Kopírovat odkaz",
    copied: "Zkopírováno ✓",
    linkLangLabel: "Jazyk odkazu",
    clicks: "Kliknutí",
    signups: "Registrace",
    paying: "Platící zákazníci",
    earnings: "Vaše výdělky",
    pending: "Nevyřízeno",
    available: "K dispozici",
    paid: "Vyplaceno",
    pendingNote: "Uvolňuje se 30 dní po každé platbě",
    tierStandard: "Partner",
    tierFounder: "Zakládající partner",
    rateStandard: "30% první rok · 15% napořád",
    rateFounder: "30% první rok · 15% napořád",
    howTitle: "Jak to funguje",
    how1: "Sdílejte svůj osobní odkaz.",
    how2: "Každý, kdo se přes něj zaregistruje a zaplatí, je vám připsán na 60 dní, i když se zaregistruje později.",
    how3: "Vyděláváte za každý měsíc, kdy zákazník skutečně zaplatí. Výdělky se uvolní po 30 dnech a vyplácejí se měsíčně.",
    back: "Domů Gadit",
    empty: "Zatím žádné výdělky. Začněte sdílením svého odkazu.",
  },
  sk: {
    dir: "ltr" as const,
    loading: "Načítavam tvoju nástenku…",
    notFound: "Tento odkaz sa nám nepodarilo nájsť. Skontroluj, či si skopíroval celú adresu z e-mailu, alebo nás kontaktuj.",
    hi: "Ahoj",
    yourLink: "Tvoje osobné odkazy",
    linksHint: "Jeden odkaz na produkt. Každý, kto cezeň príde a zaregistruje sa, je pripísaný tebe, v akomkoľvek jazyku.",
    linkGeneral: "Gadit (všeobecný)",
    linkFamilies: "Rodiny",
    linkSchools: "Školy",
    copy: "Kopírovať odkaz",
    copied: "Skopírované ✓",
    linkLangLabel: "Jazyk odkazu",
    clicks: "Kliknutia",
    signups: "Registrácie",
    paying: "Platiaci zákazníci",
    earnings: "Tvoje zárobky",
    pending: "Čakajúce",
    available: "Dostupné",
    paid: "Vyplatené",
    pendingNote: "Uvoľňuje sa 30 dní po každej platbe",
    tierStandard: "Partner",
    tierFounder: "Zakladajúci partner",
    rateStandard: "30% prvý rok · 15% navždy",
    rateFounder: "30% prvý rok · 15% navždy",
    howTitle: "Ako to funguje",
    how1: "Zdieľaj svoj osobný odkaz.",
    how2: "Každý, kto sa cezeň zaregistruje a zaplatí, je pripísaný tebe na 60 dní, aj keď sa zaregistruje neskôr.",
    how3: "Zarábaš za každý mesiac, keď zákazník skutočne platí. Zárobky sa uvoľňujú po 30 dňoch a vyplácajú sa mesačne.",
    back: "Domov Gadit",
    empty: "Zatiaľ žiadne zárobky. Zdieľaj svoj odkaz a začni.",
  },
  it: {
    dir: "ltr" as const,
    loading: "Caricamento della tua dashboard…",
    notFound: "Non siamo riusciti a trovare questo link. Assicurati di aver copiato l'indirizzo completo dalla tua email, oppure contattaci.",
    hi: "Ciao",
    yourLink: "I tuoi link personali",
    linksHint: "Un link per prodotto. Chiunque arrivi tramite esso e si iscriva viene attribuito a te, in qualsiasi lingua.",
    linkGeneral: "Gadit (generale)",
    linkFamilies: "Families",
    linkSchools: "Schools",
    copy: "Copia link",
    copied: "Copiato ✓",
    linkLangLabel: "Lingua del link",
    clicks: "Clic",
    signups: "Iscrizioni",
    paying: "Clienti paganti",
    earnings: "I tuoi guadagni",
    pending: "In sospeso",
    available: "Disponibile",
    paid: "Pagato",
    pendingNote: "Si sblocca 30 giorni dopo ogni pagamento",
    tierStandard: "Partner",
    tierFounder: "Partner Founder",
    rateStandard: "30% il primo anno · 15% a vita",
    rateFounder: "30% il primo anno · 15% a vita",
    howTitle: "Come funziona",
    how1: "Condividi il tuo link personale.",
    how2: "Chiunque si iscriva e paghi tramite esso viene attribuito a te per 60 giorni, anche se si iscrive più tardi.",
    how3: "Guadagni per ogni mese in cui il cliente paga davvero. I guadagni si sbloccano dopo 30 giorni e vengono versati mensilmente.",
    back: "Home di Gadit",
    empty: "Ancora nessun guadagno. Condividi il tuo link per iniziare.",
  },
  ja: {
    dir: "ltr" as const,
    loading: "ダッシュボードを読み込んでいます…",
    notFound: "このリンクが見つかりませんでした。メールに記載された完全なアドレスをコピーしたかご確認いただくか、お問い合わせください。",
    hi: "こんにちは",
    yourLink: "あなた専用のリンク",
    linksHint: "製品ごとに1つのリンクがあります。そこから訪れて登録した方は、どの言語でもあなたの成果として記録されます。",
    linkGeneral: "Gadit（総合）",
    linkFamilies: "ファミリー",
    linkSchools: "スクール",
    copy: "リンクをコピー",
    copied: "コピーしました ✓",
    linkLangLabel: "リンクの言語",
    clicks: "クリック数",
    signups: "登録数",
    paying: "有料のお客様",
    earnings: "あなたの報酬",
    pending: "保留中",
    available: "受け取り可能",
    paid: "支払い済み",
    pendingNote: "各支払いから30日後に確定します",
    tierStandard: "パートナー",
    tierFounder: "ファウンダーパートナー",
    rateStandard: "初年度30% · 生涯15%",
    rateFounder: "初年度30% · 生涯15%",
    howTitle: "仕組み",
    how1: "あなた専用のリンクをシェアしましょう。",
    how2: "そこから登録して支払った方は、60日間あなたの成果として記録され、後から登録しても対象になります。",
    how3: "お客様が実際に支払った毎月ごとに報酬が発生します。報酬は30日後に確定し、毎月お支払いします。",
    back: "Gadit ホーム",
    empty: "まだ報酬はありません。リンクをシェアして始めましょう。",
  },
  hi: {
    dir: "ltr" as const,
    loading: "आपका डैशबोर्ड लोड हो रहा है…",
    notFound: "हमें यह लिंक नहीं मिला। पक्का करें कि आपने अपने ईमेल से पूरा पता कॉपी किया है, या हमसे संपर्क करें।",
    hi: "नमस्ते",
    yourLink: "आपके निजी लिंक",
    linksHint: "हर प्रोडक्ट के लिए एक लिंक। जो भी इसके ज़रिए आता है और साइन अप करता है वह आपके नाम जुड़ जाता है, किसी भी भाषा में।",
    linkGeneral: "Gadit (सामान्य)",
    linkFamilies: "Families",
    linkSchools: "Schools",
    copy: "लिंक कॉपी करें",
    copied: "कॉपी हो गया ✓",
    linkLangLabel: "लिंक की भाषा",
    clicks: "क्लिक",
    signups: "साइन अप",
    paying: "भुगतान करने वाले ग्राहक",
    earnings: "आपकी कमाई",
    pending: "लंबित",
    available: "उपलब्ध",
    paid: "भुगतान किया गया",
    pendingNote: "हर भुगतान के 30 दिन बाद रिलीज होता है",
    tierStandard: "पार्टनर",
    tierFounder: "फाउंडर पार्टनर",
    rateStandard: "पहले साल 30% · जीवन भर 15%",
    rateFounder: "पहले साल 30% · जीवन भर 15%",
    howTitle: "यह कैसे काम करता है",
    how1: "अपना निजी लिंक शेयर करें।",
    how2: "जो भी इसके ज़रिए साइन अप करके भुगतान करता है वह 60 दिनों तक आपके नाम जुड़ जाता है, भले ही वे बाद में साइन अप करें।",
    how3: "जिस भी महीने ग्राहक सचमुच भुगतान करता है, आप कमाते हैं। कमाई 30 दिनों के बाद रिलीज होती है और हर महीने भुगतान मिलता है।",
    back: "Gadit होम",
    empty: "अभी तक कोई कमाई नहीं। शुरू करने के लिए अपना लिंक शेयर करें।",
  },
  am: {
    dir: "ltr" as const,
    loading: "ዳሽቦርድዎ እየተጫነ ነው…",
    notFound: "ይህን አገናኝ ማግኘት አልቻልንም። ሙሉ አድራሻውን ከኢሜይልዎ በትክክል መቅዳትዎን ያረጋግጡ፣ ወይም ያግኙን።",
    hi: "ሰላም",
    yourLink: "የግል አገናኞችዎ",
    linksHint: "ለእያንዳንዱ ምርት አንድ አገናኝ። በእሱ በኩል ገብቶ የሚመዘገብ ማንኛውም ሰው በማንኛውም ቋንቋ ለእርስዎ ይመዘገባል።",
    linkGeneral: "Gadit (አጠቃላይ)",
    linkFamilies: "ቤተሰቦች",
    linkSchools: "ትምህርት ቤቶች",
    copy: "አገናኝ ቅዳ",
    copied: "ተቀድቷል ✓",
    linkLangLabel: "የአገናኝ ቋንቋ",
    clicks: "ጠቅታዎች",
    signups: "ምዝገባዎች",
    paying: "የሚከፍሉ ደንበኞች",
    earnings: "ገቢዎ",
    pending: "በመጠባበቅ ላይ",
    available: "ዝግጁ",
    paid: "ተከፍሏል",
    pendingNote: "ከእያንዳንዱ ክፍያ 30 ቀናት በኋላ ይለቀቃል",
    tierStandard: "አጋር",
    tierFounder: "መስራች አጋር",
    rateStandard: "30% በመጀመሪያው ዓመት · 15% ለዘላለም",
    rateFounder: "30% በመጀመሪያው ዓመት · 15% ለዘላለም",
    howTitle: "እንዴት እንደሚሰራ",
    how1: "የግል አገናኝዎን ያካፍሉ።",
    how2: "በእሱ በኩል ተመዝግቦ የሚከፍል ማንኛውም ሰው ኋላ ላይ ቢመዘገብም እንኳ ለ60 ቀናት ለእርስዎ ይመዘገባል።",
    how3: "ደንበኛው በእውነት በከፈለ በእያንዳንዱ ወር ያገኛሉ። ገቢው ከ30 ቀናት በኋላ ይለቀቃል በየወሩም ይከፈላል።",
    back: "የ Gadit መነሻ",
    empty: "እስካሁን ምንም ገቢ የለም። ለመጀመር አገናኝዎን ያካፍሉ።",
  },
  el: {
    dir: "ltr" as const,
    loading: "Φόρτωση του πίνακά σου…",
    notFound: "Δεν βρήκαμε αυτόν τον σύνδεσμο. Βεβαιώσου ότι αντέγραψες ολόκληρη τη διεύθυνση από το email σου ή επικοινώνησε μαζί μας.",
    hi: "Γεια",
    yourLink: "Οι προσωπικοί σου σύνδεσμοι",
    linksHint: "Ένας σύνδεσμος ανά προϊόν. Όποιος μπαίνει μέσω αυτού και εγγράφεται πιστώνεται σε εσένα, σε οποιαδήποτε γλώσσα.",
    linkGeneral: "Gadit (γενικό)",
    linkFamilies: "Οικογένειες",
    linkSchools: "Σχολεία",
    copy: "Αντιγραφή συνδέσμου",
    copied: "Αντιγράφηκε ✓",
    linkLangLabel: "Γλώσσα συνδέσμου",
    clicks: "Κλικ",
    signups: "Εγγραφές",
    paying: "Πελάτες που πληρώνουν",
    earnings: "Τα κέρδη σου",
    pending: "Σε αναμονή",
    available: "Διαθέσιμα",
    paid: "Πληρωμένα",
    pendingNote: "Αποδεσμεύονται 30 ημέρες μετά από κάθε πληρωμή",
    tierStandard: "Συνεργάτης",
    tierFounder: "Ιδρυτικός Συνεργάτης",
    rateStandard: "30% τον πρώτο χρόνο · 15% για πάντα",
    rateFounder: "30% τον πρώτο χρόνο · 15% για πάντα",
    howTitle: "Πώς λειτουργεί",
    how1: "Μοιράσου τον προσωπικό σου σύνδεσμο.",
    how2: "Όποιος εγγράφεται και πληρώνει μέσω αυτού πιστώνεται σε εσένα για 60 ημέρες, ακόμη κι αν εγγραφεί αργότερα.",
    how3: "Κερδίζεις για κάθε μήνα που ο πελάτης πληρώνει πραγματικά. Τα κέρδη αποδεσμεύονται μετά από 30 ημέρες και πληρώνονται μηνιαία.",
    back: "Αρχική Gadit",
    empty: "Δεν υπάρχουν κέρδη ακόμα. Μοιράσου τον σύνδεσμό σου για να ξεκινήσεις.",
  },
  zu: {
    dir: "ltr" as const,
    loading: "Ideshibhodi yakho iyalayisha…",
    notFound: "Asikwazanga ukuthola lesi sixhumanisi. Qiniseka ukuthi ukopishe ikheli eliphelele ku-imeyili yakho, noma uxhumane nathi.",
    hi: "Sawubona",
    yourLink: "Izixhumanisi zakho zomuntu siqu",
    linksHint: "Isixhumanisi esisodwa ngomkhiqizo ngamunye. Noma ubani ongena ngaso futhi abhalise ubalelwa kuwe, nganoma yiluphi ulimi.",
    linkGeneral: "Gadit (jikelele)",
    linkFamilies: "Imindeni",
    linkSchools: "Izikole",
    copy: "Kopisha isixhumanisi",
    copied: "Kukopishiwe ✓",
    linkLangLabel: "Ulimi lwesixhumanisi",
    clicks: "Ukuchofoza",
    signups: "Ukubhalisa",
    paying: "Amakhasimende akhokhayo",
    earnings: "Inzuzo yakho",
    pending: "Kulindile",
    available: "Kuyatholakala",
    paid: "Kukhokhiwe",
    pendingNote: "Kukhululwa ngemva kwezinsuku ezingu-30 ngemva kokukhokha ngakunye",
    tierStandard: "Uzakwethu",
    tierFounder: "Uzakwethu Womsunguli",
    rateStandard: "30% unyaka wokuqala · 15% impilo yonke",
    rateFounder: "30% unyaka wokuqala · 15% impilo yonke",
    howTitle: "Kusebenza kanjani",
    how1: "Yabelana ngesixhumanisi sakho somuntu siqu.",
    how2: "Noma ubani obhalisayo futhi akhokhe ngaso ubalelwa kuwe izinsuku ezingu-60, noma engabhalisa kamuva.",
    how3: "Uzuza njalo ngenyanga ikhasimende elikhokha ngayo ngempela. Inzuzo ikhululwa ngemva kwezinsuku ezingu-30 futhi ikhokhwa nyanga zonke.",
    back: "Ikhaya le-Gadit",
    empty: "Ayikho inzuzo okwamanje. Yabelana ngesixhumanisi sakho ukuze uqale.",
  },
  xh: {
    dir: "ltr" as const,
    loading: "Silayisha ibhodi yakho…",
    notFound: "Asikwazanga ukuyifumana le linki. Qinisekisa ukuba ukhuphele idilesi epheleleyo kwi-imeyile yakho, okanye qhagamshelana nathi.",
    hi: "Molo",
    yourLink: "Iilinki zakho zobuqu",
    linksHint: "Ilinki enye kwimveliso nganye. Nabani na ongena ngayo aze abhalise ubalelwa kuwe, nangaluphi na ulwimi.",
    linkGeneral: "Gadit (ngokubanzi)",
    linkFamilies: "Iintsapho",
    linkSchools: "Izikolo",
    copy: "Khuphela ilinki",
    copied: "Ikhutshelwe ✓",
    linkLangLabel: "Ulwimi lwelinki",
    clicks: "Ukucofa",
    signups: "Ababhalisileyo",
    paying: "Abathengi abahlawulayo",
    earnings: "Imivuzo yakho",
    pending: "Ilindile",
    available: "Iyafumaneka",
    paid: "Ihlawulwe",
    pendingNote: "Ikhutshwa emva kweentsuku ezingama-30 emva kwentlawulo nganye",
    tierStandard: "Iqabane",
    tierFounder: "Iqabane Elisisiseko",
    rateStandard: "30% kunyaka wokuqala · 15% ubomi bonke",
    rateFounder: "30% kunyaka wokuqala · 15% ubomi bonke",
    howTitle: "Indlela esebenza ngayo",
    how1: "Yabelana ngelinki yakho yobuqu.",
    how2: "Nabani na obhalisayo aze ahlawule ngayo ubalelwa kuwe kangangeentsuku ezingama-60, nokuba ubhalisa kamva.",
    how3: "Uzuza kuyo yonke inyanga umthengi ahlawula ngokwenene ngayo. Imivuzo ikhutshwa emva kweentsuku ezingama-30 kwaye ihlawulwa ngenyanga.",
    back: "Ikhaya le-Gadit",
    empty: "Akukabikho mivuzo. Yabelana ngelinki yakho ukuze uqalise.",
  },
  nso: {
    dir: "ltr" as const,
    loading: "Re laiša letlakala la gago la taolo…",
    notFound: "Ga re a kgona go hwetša linki ye. Netefatša gore o kopišitše aterese ka botlalo go tšwa imeileng ya gago, goba o ikgokaganye le rena.",
    hi: "Dumela",
    yourLink: "Dilinki tša gago",
    linksHint: "Linki e tee ya setšweletšwa se sengwe le se sengwe. Mang le mang yo a tsenago ka yona gomme a ingwadiša o balelwa go wena, ka polelo efe goba efe.",
    linkGeneral: "Gadit (ka kakaretšo)",
    linkFamilies: "Malapa",
    linkSchools: "Dikolo",
    copy: "Kopiša linki",
    copied: "E kopilwe ✓",
    linkLangLabel: "Polelo ya linki",
    clicks: "Dikgotlo",
    signups: "Bao ba ingwadišitšego",
    paying: "Bareki bao ba lefago",
    earnings: "Dipoelo tša gago",
    pending: "Di sa letile",
    available: "Di a hwetšagala",
    paid: "Di lefilwe",
    pendingNote: "Di lokollwa matšatši a 30 ka morago ga tefo ye nngwe le ye nngwe",
    tierStandard: "Molekane",
    tierFounder: "Molekane Mothei",
    rateStandard: "30% ngwaga wa mathomo · 15% bophelo ka moka",
    rateFounder: "30% ngwaga wa mathomo · 15% bophelo ka moka",
    howTitle: "Ka moo go šomago ka gona",
    how1: "Abelana linki ya gago.",
    how2: "Mang le mang yo a ingwadišago gomme a lefa ka yona o balelwa go wena matšatši a 60, le ge a ka ingwadiša ka morago.",
    how3: "O hwetša kgwedi ye nngwe le ye nngwe yeo moreki a lefago ka nnete. Dipoelo di lokollwa ka morago ga matšatši a 30 gomme di lefelwa kgwedi le kgwedi.",
    back: "Letlakala la gae la Gadit",
    empty: "Ga go eso be le dipoelo. Abelana linki ya gago gore o thome.",
  },
  tn: {
    dir: "ltr" as const,
    loading: "Re laisa lebota la gago…",
    notFound: "Ga re a kgona go bona kgolagano e. Tlhomamisa gore o kopolotse aterese yotlhe go tswa mo imeileng ya gago, kgotsa ikgolaganye le rona.",
    hi: "Dumela",
    yourLink: "Dikgolagano tsa gago",
    linksHint: "Kgolagano e le nngwe mo setlhagisweng sengwe le sengwe. Mongwe le mongwe yo o tsenang ka yone mme a ikwadisa o balelwa wena, mo puong nngwe le nngwe.",
    linkGeneral: "Gadit (kakaretso)",
    linkFamilies: "Malapa",
    linkSchools: "Dikolo",
    copy: "Kopolola kgolagano",
    copied: "E kopolotswe ✓",
    linkLangLabel: "Puo ya kgolagano",
    clicks: "Ditobetso",
    signups: "Ba ba ikwadisitseng",
    paying: "Bareki ba ba duelang",
    earnings: "Dipoelo tsa gago",
    pending: "Di emetse",
    available: "Di teng",
    paid: "Di duetswe",
    pendingNote: "Di lokololwa malatsi a le 30 morago ga tefo nngwe le nngwe",
    tierStandard: "Molekane",
    tierFounder: "Molekane wa Motheo",
    rateStandard: "30% ngwaga wa ntlha · 15% ka botshelo jotlhe",
    rateFounder: "30% ngwaga wa ntlha · 15% ka botshelo jotlhe",
    howTitle: "Kafa go dirang ka teng",
    how1: "Abelana kgolagano ya gago.",
    how2: "Mongwe le mongwe yo o ikwadisang mme a duela ka yone o balelwa wena ka malatsi a le 60, le fa a ka ikwadisa moragonyana.",
    how3: "O kuna mo kgweding nngwe le nngwe e moreki a duelang tota. Dipoelo di lokololwa morago ga malatsi a le 30 mme di duelwa kgwedi le kgwedi.",
    back: "Gae ya Gadit",
    empty: "Ga go ise go nne le dipoelo. Abelana kgolagano ya gago go simolola.",
  },
  st: {
    dir: "ltr" as const,
    loading: "Re laela leqephe la hao la taolo…",
    notFound: "Ha re a fumana lehokela lena. Netefatsa hore o kopitse aterese yohle ho tswa imeileng ya hao, kapa o ikopanye le rona.",
    hi: "Dumela",
    yourLink: "Dihokelo tsa hao",
    linksHint: "Lehokela le le leng bakeng sa sehlahiswa ka seng. Mang kapa mang ya fihlang ka lona mme a ngodisa o balelwa wena, ka puo efe kapa efe.",
    linkGeneral: "Gadit (kakaretso)",
    linkFamilies: "Malapa",
    linkSchools: "Dikolo",
    copy: "Kopitsa lehokela",
    copied: "E kopilwe ✓",
    linkLangLabel: "Puo ya lehokela",
    clicks: "Ho tobetsa",
    signups: "Dingodiso",
    paying: "Bareki ba lefang",
    earnings: "Moputso wa hao",
    pending: "E emetse",
    available: "E fumaneha",
    paid: "E lefilwe",
    pendingNote: "E lokollwa matsatsi a 30 ka mora tefo e nngwe le e nngwe",
    tierStandard: "Molekane",
    tierFounder: "Molekane wa Mothehi",
    rateStandard: "30% selemong sa pele · 15% bophelo bohle",
    rateFounder: "30% selemong sa pele · 15% bophelo bohle",
    howTitle: "Kamoo e sebetsang kateng",
    how1: "Arolelana lehokela la hao.",
    how2: "Mang kapa mang ya ngodisang mme a lefa ka lona o balelwa wena matsatsi a 60, leha a ka ngodisa hamorao.",
    how3: "O fumana moputso kgweding e nngwe le e nngwe eo moreki a hlileng a e lefang. Moputso o lokollwa ka mora matsatsi a 30 mme o lefuwa kgwedi le kgwedi.",
    back: "Lapeng ho Gadit",
    empty: "Ha ho moputso hajwale. Arolelana lehokela la hao ho qala.",
  },
  ts: {
    dir: "ltr" as const,
    loading: "Hi layicha dashibodo ya n'wina…",
    notFound: "A hi swi kotanga ku kuma linki leyi. Tiyisisani leswaku mi kopile adirese hinkwayo eka imeyili ya n'wina, kumbe mi hi tihlanganisa na hina.",
    hi: "Avuxeni",
    yourLink: "Tilinki ta n'wina hi n'wexe",
    linksHint: "Linki yin'we eka xiphemu xin'wana na xin'wana. Un'wana na un'wana loyi a nghenaka ha yona a tsarisa u hlayeriwa n'wina, hi ririmi rin'wana na rin'wana.",
    linkGeneral: "Gadit (hinkwayo)",
    linkFamilies: "Mindyangu",
    linkSchools: "Swikolo",
    copy: "Kopa linki",
    copied: "Yi kopiwile ✓",
    linkLangLabel: "Ririmi ra linki",
    clicks: "Ku thinta",
    signups: "Lava tsariseke",
    paying: "Vaxavi lava hakelaka",
    earnings: "Mali ya n'wina",
    pending: "Ya ha rindzeriwa",
    available: "Ya kumeka",
    paid: "Yi hakeriwile",
    pendingNote: "Yi humesiwa endzhaku ka masiku ya 30 ku sukela eka ku hakela kun'wana na kun'wana",
    tierStandard: "Mutirhisani",
    tierFounder: "Mutirhisani wo Sungula",
    rateStandard: "30% lembe ro sungula · 15% vutomi hinkwabyo",
    rateFounder: "30% lembe ro sungula · 15% vutomi hinkwabyo",
    howTitle: "Ndlela leyi swi tirhaka ha yona",
    how1: "Avelanani linki ya n'wina hi n'wexe.",
    how2: "Un'wana na un'wana loyi a tsarisaka a hakela ha yona u hlayeriwa n'wina ku ringana masiku ya 60, hambi a tsarisa endzhaku.",
    how3: "Mi kuma mali eka n'hweti yin'wana na yin'wana leyi muxavi a hakelaka hakunene. Mali yi humesiwa endzhaku ka masiku ya 30 naswona yi hakeriwa hi n'hweti.",
    back: "Ekaya ka Gadit",
    empty: "A ku si va na mali. Avelanani linki ya n'wina leswaku mi sungula.",
  },
  ss: {
    dir: "ltr" as const,
    loading: "Kulayishwa libhodi lakho…",
    notFound: "Asikhonanga kulitfola lelilinki. Ciniseka kutsi ukopishe likheli lonkhe ku-imeyili yakho, nobe uxhumane natsi.",
    hi: "Sawubona",
    yourLink: "Emalinki akho",
    linksHint: "Lilinki linye kumkhicito ngamunye. Wonkhe umuntfu lofika ngalo futsi abhalise ubalelwa wena, nganobe nguluphi lulwimi.",
    linkGeneral: "Gadit (lokuvamile)",
    linkFamilies: "Imindeni",
    linkSchools: "Tikolwa",
    copy: "Kopisha lilinki",
    copied: "Kukopishiwe ✓",
    linkLangLabel: "Lulwimi lwelilinki",
    clicks: "Kucindzetela",
    signups: "Kubhalisa",
    paying: "Emakhasimende lakhokhako",
    earnings: "Inzuzo yakho",
    pending: "Kusalindzile",
    available: "Kuyatfolakala",
    paid: "Kukhokhiwe",
    pendingNote: "Kukhululwa emalanga langu-30 ngemuva kwenkhokhelo ngayinye",
    tierStandard: "Umlingani",
    tierFounder: "Umlingani Lomsunguli",
    rateStandard: "30% emnyakeni wekucala · 15% kuze kube phakadze",
    rateFounder: "30% emnyakeni wekucala · 15% kuze kube phakadze",
    howTitle: "Kusebenta njani",
    how1: "Yabelana ngelilinki lakho.",
    how2: "Wonkhe umuntfu lobhalisa futsi akhokhe ngalo ubalelwa wena emalanga langu-60, ngisho noma abhalisa ngemuva.",
    how3: "Utfola imali kuyo yonkhe inyanga likhasimende likhokha ngempela. Inzuzo ikhululwa ngemuva kwemalanga langu-30 futsi ikhokhwa ngenyanga.",
    back: "Likhasi lekucala le-Gadit",
    empty: "Kute inzuzo okwamanje. Yabelana ngelilinki lakho kute ucale.",
  },
  ve: {
    dir: "ltr" as const,
    loading: "Ri khou ḓisa tshikirini tshaṋu…",
    notFound: "A ro ngo wana vhukwamani uhu. Ṱolani uri no kopa adiresi yoṱhe u bva kha imeiḽi yaṋu, kana ni ri kwame.",
    hi: "Ndaa",
    yourLink: "Vhukwamani haṋu",
    linksHint: "Vhukwamani vhuthihi kha tshibveledzwa tshiṅwe na tshiṅwe. Muthu muṅwe na muṅwe ane a dzhena nga uhu a ḓiṅwalisa u ṋewa inwi, nga luambo luṅwe na luṅwe.",
    linkGeneral: "Gadit (ya vhoṱhe)",
    linkFamilies: "Miṱa",
    linkSchools: "Zwikolo",
    copy: "Kopani vhukwamani",
    copied: "Ho kopiwa ✓",
    linkLangLabel: "Luambo lwa vhukwamani",
    clicks: "U kwama",
    signups: "U ḓiṅwalisa",
    paying: "Vhathengi vhane vha badela",
    earnings: "Mbuelo yaṋu",
    pending: "I khou lindela",
    available: "I a wanala",
    paid: "Yo badelwa",
    pendingNote: "I bviswa nga murahu ha maḓuvha a 30 a mbadelo iṅwe na iṅwe",
    tierStandard: "Mushumisani",
    tierFounder: "Mushumisani Mutheo",
    rateStandard: "30% ṅwaha wa u thoma · 15% vhutshilo hoṱhe",
    rateFounder: "30% ṅwaha wa u thoma · 15% vhutshilo hoṱhe",
    howTitle: "Zwi shuma hani",
    how1: "Kovhekanyani vhukwamani haṋu.",
    how2: "Muthu muṅwe na muṅwe ane a ḓiṅwalisa a badela nga vhone u ṋewa inwi lwa maḓuvha a 60, naho a ḓiṅwalisa nga murahu.",
    how3: "Ni wana kha ṅwedzi muṅwe na muṅwe une muthengi a badela vhukuma. Mbuelo i bviswa nga murahu ha maḓuvha a 30 nahone i badelwa nga ṅwedzi.",
    back: "Hayani ha Gadit",
    empty: "A hu athu u vha na mbuelo. Kovhekanyani vhukwamani haṋu uri ni thome.",
  },
  nr: {
    dir: "ltr" as const,
    loading: "Ideshibhodi yakho iyalayitha…",
    notFound: "Asikghonanga ukuthola ilinki le. Qiniseka bona ukopile ikheli loke ku-imeyili yakho, namkha uxhumane nathi.",
    hi: "Lotjhani",
    yourLink: "Amalinki wakho",
    linksHint: "Ilinki linye emkhiqizweni ngamunye. Woke umuntu ongena ngalo begodu abhalise ubalelwa kuwe, nanyana ngiliphi ilimi.",
    linkGeneral: "Gadit (koke)",
    linkFamilies: "Imindeni",
    linkSchools: "Iinkolo",
    copy: "Kopa ilinki",
    copied: "Kukopiwe ✓",
    linkLangLabel: "Ilimi lelinki",
    clicks: "Ukuqhwarhaza",
    signups: "Ukubhalisa",
    paying: "Amakhasimende abhadelako",
    earnings: "Inzuzo yakho",
    pending: "Kulindile",
    available: "Kuyatholakala",
    paid: "Kubhadelwe",
    pendingNote: "Kukhululwa ngemva kwamalanga ama-30 ngemva kokubhadela ngakunye",
    tierStandard: "Umlingani",
    tierFounder: "Umlingani Womsunguli",
    rateStandard: "30% emnyakeni wokuthoma · 15% ipilo yoke",
    rateFounder: "30% emnyakeni wokuthoma · 15% ipilo yoke",
    howTitle: "Isebenza njani",
    how1: "Abelana ngelinki yakho.",
    how2: "Woke umuntu obhalisako begodu abhadele ngalo ubalelwa kuwe amalanga ama-60, ngitjho nanyana abhalisa ngemva kwalokho.",
    how3: "Uzuza enyangeni ngayinye ikhasimende elibhadela ngayo ngamambala. Inzuzo ikhululwa ngemva kwamalanga ama-30 begodu ibhadelwa ngenyanga.",
    back: "Ekhaya ku-Gadit",
    empty: "Akukabikhona inzuzo. Abelana ngelinki yakho bona uthome.",
  },
  vi: {
    dir: "ltr" as const,
    loading: "Đang tải bảng điều khiển của bạn…",
    notFound: "Chúng tôi không tìm thấy liên kết này. Hãy chắc chắn bạn đã sao chép đầy đủ địa chỉ từ email, hoặc liên hệ với chúng tôi.",
    hi: "Xin chào",
    yourLink: "Liên kết cá nhân của bạn",
    linksHint: "Mỗi sản phẩm một liên kết. Bất kỳ ai vào qua liên kết và đăng ký đều được ghi nhận cho bạn, ở mọi ngôn ngữ.",
    linkGeneral: "Gadit (chung)",
    linkFamilies: "Gia đình",
    linkSchools: "Trường học",
    copy: "Sao chép liên kết",
    copied: "Đã sao chép ✓",
    linkLangLabel: "Ngôn ngữ liên kết",
    clicks: "Lượt nhấp",
    signups: "Lượt đăng ký",
    paying: "Khách hàng trả phí",
    earnings: "Thu nhập của bạn",
    pending: "Đang chờ",
    available: "Có thể rút",
    paid: "Đã trả",
    pendingNote: "Giải ngân 30 ngày sau mỗi lần thanh toán",
    tierStandard: "Đối tác",
    tierFounder: "Đối tác Sáng lập",
    rateStandard: "30% năm đầu · 15% trọn đời",
    rateFounder: "30% năm đầu · 15% trọn đời",
    howTitle: "Cách hoạt động",
    how1: "Chia sẻ liên kết cá nhân của bạn.",
    how2: "Bất kỳ ai đăng ký và thanh toán qua liên kết đều được ghi nhận cho bạn trong 60 ngày, kể cả khi họ đăng ký sau.",
    how3: "Bạn nhận tiền cho mỗi tháng khách hàng thực sự thanh toán. Thu nhập được giải ngân sau 30 ngày và chi trả hằng tháng.",
    back: "Trang chủ Gadit",
    empty: "Chưa có thu nhập. Hãy chia sẻ liên kết để bắt đầu.",
  },
  fil: {
    dir: "ltr" as const,
    loading: "Nilo-load ang dashboard mo…",
    notFound: "Hindi namin mahanap ang link na ito. Tiyaking nakopya mo ang buong address mula sa email mo, o makipag-ugnayan sa amin.",
    hi: "Kumusta",
    yourLink: "Ang mga personal mong link",
    linksHint: "Isang link bawat produkto. Sinumang pumasok dito at nag-sign up ay maikukredito sa iyo, sa anumang wika.",
    linkGeneral: "Gadit (pangkalahatan)",
    linkFamilies: "Mga pamilya",
    linkSchools: "Mga paaralan",
    copy: "Kopyahin ang link",
    copied: "Nakopya ✓",
    linkLangLabel: "Wika ng link",
    clicks: "Mga click",
    signups: "Mga sign-up",
    paying: "Mga nagbabayad na customer",
    earnings: "Ang kita mo",
    pending: "Nakabinbin",
    available: "Available",
    paid: "Nabayaran",
    pendingNote: "Nare-release 30 araw pagkatapos ng bawat bayad",
    tierStandard: "Partner",
    tierFounder: "Founder Partner",
    rateStandard: "30% sa unang taon · 15% habambuhay",
    rateFounder: "30% sa unang taon · 15% habambuhay",
    howTitle: "Paano ito gumagana",
    how1: "Ibahagi ang personal mong link.",
    how2: "Sinumang mag-sign up at magbayad dito ay maikukredito sa iyo sa loob ng 60 araw, kahit mag-sign up sila mamaya.",
    how3: "Kumikita ka sa bawat buwang talagang nagbabayad ang customer. Nare-release ang kita pagkalipas ng 30 araw at binabayaran buwan-buwan.",
    back: "Home ng Gadit",
    empty: "Wala pang kita. Ibahagi ang link mo para makapagsimula.",
  },
  af: {
    dir: "ltr" as const,
    loading: "Jou paneelbord laai…",
    notFound: "Ons kon nie hierdie skakel vind nie. Maak seker jy het die volledige adres uit jou e-pos gekopieer, of kontak ons.",
    hi: "Hallo",
    yourLink: "Jou persoonlike skakels",
    linksHint: "Een skakel per produk. Enigiemand wat daardeur inkom en inteken, word aan jou toegeskryf, in enige taal.",
    linkGeneral: "Gadit (algemeen)",
    linkFamilies: "Gesinne",
    linkSchools: "Skole",
    copy: "Kopieer skakel",
    copied: "Gekopieer ✓",
    linkLangLabel: "Skakeltaal",
    clicks: "Klikke",
    signups: "Intekeninge",
    paying: "Betalende kliënte",
    earnings: "Jou verdienste",
    pending: "Hangend",
    available: "Beskikbaar",
    paid: "Uitbetaal",
    pendingNote: "Word 30 dae na elke betaling vrygestel",
    tierStandard: "Vennoot",
    tierFounder: "Stigtersvennoot",
    rateStandard: "30% eerste jaar · 15% lewenslank",
    rateFounder: "30% eerste jaar · 15% lewenslank",
    howTitle: "Hoe dit werk",
    how1: "Deel jou persoonlike skakel.",
    how2: "Enigiemand wat daardeur inteken en betaal, word vir 60 dae aan jou toegeskryf, selfs as hulle later inteken.",
    how3: "Jy verdien op elke maand wat die kliënt werklik betaal. Verdienste word na 30 dae vrygestel en maandeliks uitbetaal.",
    back: "Gadit tuis",
    empty: "Nog geen verdienste nie. Deel jou skakel om te begin.",
  },
  sw: {
    dir: "ltr" as const,
    loading: "Dashibodi yako inapakia…",
    notFound: "Hatukuweza kupata kiungo hiki. Hakikisha umenakili anwani kamili kutoka kwenye barua pepe yako, au wasiliana nasi.",
    hi: "Habari",
    yourLink: "Viungo vyako binafsi",
    linksHint: "Kiungo kimoja kwa kila bidhaa. Yeyote anayeingia kupitia kiungo hicho na kujisajili anahesabiwa kwako, kwa lugha yoyote.",
    linkGeneral: "Gadit (jumla)",
    linkFamilies: "Familia",
    linkSchools: "Shule",
    copy: "Nakili kiungo",
    copied: "Imenakiliwa ✓",
    linkLangLabel: "Lugha ya kiungo",
    clicks: "Mibofyo",
    signups: "Usajili",
    paying: "Wateja wanaolipa",
    earnings: "Mapato yako",
    pending: "Inasubiri",
    available: "Inapatikana",
    paid: "Imelipwa",
    pendingNote: "Hutolewa siku 30 baada ya kila malipo",
    tierStandard: "Mshirika",
    tierFounder: "Mshirika Mwanzilishi",
    rateStandard: "30% mwaka wa kwanza · 15% maisha yote",
    rateFounder: "30% mwaka wa kwanza · 15% maisha yote",
    howTitle: "Jinsi inavyofanya kazi",
    how1: "Shiriki kiungo chako binafsi.",
    how2: "Yeyote anayejisajili na kulipa kupitia kiungo hicho anahesabiwa kwako kwa siku 60, hata akijisajili baadaye.",
    how3: "Unapata kwa kila mwezi ambao mteja analipa kweli. Mapato hutolewa baada ya siku 30 na hulipwa kila mwezi.",
    back: "Nyumbani kwa Gadit",
    empty: "Bado hakuna mapato. Shiriki kiungo chako ili kuanza.",
  },
  "zh-CN": {
    dir: "ltr" as const,
    loading: "正在加载你的控制台…",
    notFound: "找不到这个链接。请确认你从邮件中复制了完整地址，或联系我们。",
    hi: "你好",
    yourLink: "你的专属链接",
    linksHint: "每个产品一个链接。任何通过链接进入并注册的人都会记在你名下，任何语言都可以。",
    linkGeneral: "Gadit（通用）",
    linkFamilies: "家庭",
    linkSchools: "学校",
    copy: "复制链接",
    copied: "已复制 ✓",
    linkLangLabel: "链接语言",
    clicks: "点击",
    signups: "注册",
    paying: "付费客户",
    earnings: "你的收益",
    pending: "待释放",
    available: "可提取",
    paid: "已支付",
    pendingNote: "每笔付款 30 天后释放",
    tierStandard: "合作伙伴",
    tierFounder: "创始合作伙伴",
    rateStandard: "第一年 30% · 终身 15%",
    rateFounder: "第一年 30% · 终身 15%",
    howTitle: "如何运作",
    how1: "分享你的专属链接。",
    how2: "任何通过链接注册并付费的人，在 60 天内都会记在你名下，即使他们之后才注册。",
    how3: "客户每实际付费一个月，你就获得一个月的佣金。收益在 30 天后释放，按月发放。",
    back: "Gadit 首页",
    empty: "暂无收益。分享你的链接即可开始。",
  },
  "zh-TW": {
    dir: "ltr" as const,
    loading: "正在載入你的控制台…",
    notFound: "找不到這個連結。請確認你從郵件中複製了完整網址，或與我們聯絡。",
    hi: "你好",
    yourLink: "你的專屬連結",
    linksHint: "每個產品一個連結。任何透過連結進入並註冊的人都會記在你名下，任何語言都可以。",
    linkGeneral: "Gadit（通用）",
    linkFamilies: "家庭",
    linkSchools: "學校",
    copy: "複製連結",
    copied: "已複製 ✓",
    linkLangLabel: "連結語言",
    clicks: "點擊",
    signups: "註冊",
    paying: "付費客戶",
    earnings: "你的收益",
    pending: "待釋出",
    available: "可提領",
    paid: "已撥款",
    pendingNote: "每筆付款 30 天後釋出",
    tierStandard: "合作夥伴",
    tierFounder: "創始合作夥伴",
    rateStandard: "第一年 30% · 終身 15%",
    rateFounder: "第一年 30% · 終身 15%",
    howTitle: "如何運作",
    how1: "分享你的專屬連結。",
    how2: "任何透過連結註冊並付費的人，在 60 天內都會記在你名下，即使他們之後才註冊。",
    how3: "客戶每實際付費一個月，你就獲得一個月的佣金。收益在 30 天後釋出，按月撥款。",
    back: "Gadit 首頁",
    empty: "目前還沒有收益。分享你的連結即可開始。",
  },
  ko: {
    dir: "ltr" as const,
    loading: "대시보드를 불러오는 중…",
    notFound: "이 링크를 찾을 수 없습니다. 이메일에서 전체 주소를 복사했는지 확인하시거나 저희에게 문의해 주세요.",
    hi: "안녕하세요",
    yourLink: "내 개인 링크",
    linksHint: "제품마다 링크가 하나씩 있습니다. 링크로 들어와 가입한 분은 언어와 관계없이 내 실적으로 인정됩니다.",
    linkGeneral: "Gadit (일반)",
    linkFamilies: "가족",
    linkSchools: "학교",
    copy: "링크 복사",
    copied: "복사됨 ✓",
    linkLangLabel: "링크 언어",
    clicks: "클릭",
    signups: "가입",
    paying: "유료 고객",
    earnings: "내 수익",
    pending: "대기 중",
    available: "지급 가능",
    paid: "지급 완료",
    pendingNote: "각 결제 30일 후 확정",
    tierStandard: "파트너",
    tierFounder: "창립 파트너",
    rateStandard: "첫해 30% · 평생 15%",
    rateFounder: "첫해 30% · 평생 15%",
    howTitle: "이용 방법",
    how1: "개인 링크를 공유하세요.",
    how2: "링크를 통해 가입하고 결제한 분은 나중에 가입하더라도 60일 동안 내 실적으로 인정됩니다.",
    how3: "고객이 실제로 결제한 매달 수익이 생깁니다. 수익은 30일 후 확정되고 매월 지급됩니다.",
    back: "Gadit 홈",
    empty: "아직 수익이 없습니다. 링크를 공유해 시작해 보세요.",
  },
  th: {
    dir: "ltr" as const,
    loading: "กำลังโหลดแดชบอร์ดของคุณ…",
    notFound: "เราไม่พบลิงก์นี้ โปรดตรวจสอบว่าคัดลอกที่อยู่ครบถ้วนจากอีเมลแล้ว หรือติดต่อเรา",
    hi: "สวัสดี",
    yourLink: "ลิงก์ส่วนตัวของคุณ",
    linksHint: "หนึ่งลิงก์ต่อหนึ่งผลิตภัณฑ์ ใครก็ตามที่เข้ามาผ่านลิงก์และสมัคร จะถูกนับเป็นของคุณ ไม่ว่าภาษาใด",
    linkGeneral: "Gadit (ทั่วไป)",
    linkFamilies: "ครอบครัว",
    linkSchools: "โรงเรียน",
    copy: "คัดลอกลิงก์",
    copied: "คัดลอกแล้ว ✓",
    linkLangLabel: "ภาษาของลิงก์",
    clicks: "คลิก",
    signups: "การสมัคร",
    paying: "ลูกค้าที่ชำระเงิน",
    earnings: "รายได้ของคุณ",
    pending: "รอดำเนินการ",
    available: "พร้อมถอน",
    paid: "จ่ายแล้ว",
    pendingNote: "ยืนยันยอด 30 วันหลังการชำระเงินแต่ละครั้ง",
    tierStandard: "พาร์ทเนอร์",
    tierFounder: "พาร์ทเนอร์ผู้ก่อตั้ง",
    rateStandard: "30% ในปีแรก · 15% ตลอดไป",
    rateFounder: "30% ในปีแรก · 15% ตลอดไป",
    howTitle: "วิธีการทำงาน",
    how1: "แชร์ลิงก์ส่วนตัวของคุณ",
    how2: "ใครก็ตามที่สมัครและชำระเงินผ่านลิงก์ จะถูกนับเป็นของคุณเป็นเวลา 60 วัน แม้จะสมัครภายหลัง",
    how3: "คุณได้รับรายได้ทุกเดือนที่ลูกค้าชำระเงินจริง รายได้จะยืนยันยอดหลัง 30 วันและจ่ายทุกเดือน",
    back: "หน้าแรก Gadit",
    empty: "ยังไม่มีรายได้ แชร์ลิงก์ของคุณเพื่อเริ่มต้น",
  },
  bn: {
    dir: "ltr" as const,
    loading: "আপনার ড্যাশবোর্ড লোড হচ্ছে…",
    notFound: "আমরা এই লিংকটি খুঁজে পাইনি। নিশ্চিত করুন যে ইমেইল থেকে পুরো ঠিকানাটি কপি করেছেন, অথবা আমাদের সঙ্গে যোগাযোগ করুন।",
    hi: "হ্যালো",
    yourLink: "আপনার ব্যক্তিগত লিংক",
    linksHint: "প্রতিটি পণ্যের জন্য একটি লিংক। যে কেউ এর মাধ্যমে এসে সাইন আপ করলে তা আপনার নামে গণ্য হয়, যেকোনো ভাষায়।",
    linkGeneral: "Gadit (সাধারণ)",
    linkFamilies: "পরিবার",
    linkSchools: "স্কুল",
    copy: "লিংক কপি করুন",
    copied: "কপি হয়েছে ✓",
    linkLangLabel: "লিংকের ভাষা",
    clicks: "ক্লিক",
    signups: "সাইন আপ",
    paying: "পেমেন্টকারী গ্রাহক",
    earnings: "আপনার আয়",
    pending: "অপেক্ষমাণ",
    available: "উপলব্ধ",
    paid: "পরিশোধিত",
    pendingNote: "প্রতিটি পেমেন্টের 30 দিন পরে রিলিজ হয়",
    tierStandard: "পার্টনার",
    tierFounder: "ফাউন্ডার পার্টনার",
    rateStandard: "প্রথম বছরে 30% · আজীবন 15%",
    rateFounder: "প্রথম বছরে 30% · আজীবন 15%",
    howTitle: "কীভাবে কাজ করে",
    how1: "আপনার ব্যক্তিগত লিংক শেয়ার করুন।",
    how2: "যে কেউ এর মাধ্যমে সাইন আপ করে পেমেন্ট করলে, পরে সাইন আপ করলেও 60 দিন পর্যন্ত তা আপনার নামে গণ্য হয়।",
    how3: "গ্রাহক সত্যিই যত মাস পেমেন্ট করেন, প্রতিটি মাসে আপনি আয় করেন। আয় 30 দিন পরে রিলিজ হয় এবং প্রতি মাসে পেমেন্ট করা হয়।",
    back: "Gadit হোম",
    empty: "এখনো কোনো আয় নেই। শুরু করতে আপনার লিংক শেয়ার করুন।",
  },
  da: {
    dir: "ltr" as const,
    loading: "Dit dashboard indlæses…",
    notFound: "Vi kunne ikke finde dette link. Sørg for, at du har kopieret hele adressen fra din e-mail, eller kontakt os.",
    hi: "Hej",
    yourLink: "Dine personlige links",
    linksHint: "Ét link pr. produkt. Alle, der kommer ind via det og tilmelder sig, krediteres dig, på alle sprog.",
    linkGeneral: "Gadit (generelt)",
    linkFamilies: "Familier",
    linkSchools: "Skoler",
    copy: "Kopiér link",
    copied: "Kopieret ✓",
    linkLangLabel: "Linkets sprog",
    clicks: "Klik",
    signups: "Tilmeldinger",
    paying: "Betalende kunder",
    earnings: "Din indtjening",
    pending: "Afventer",
    available: "Tilgængelig",
    paid: "Udbetalt",
    pendingNote: "Frigives 30 dage efter hver betaling",
    tierStandard: "Partner",
    tierFounder: "Stifterpartner",
    rateStandard: "30% første år · 15% på livstid",
    rateFounder: "30% første år · 15% på livstid",
    howTitle: "Sådan fungerer det",
    how1: "Del dit personlige link.",
    how2: "Alle, der tilmelder sig og betaler via det, krediteres dig i 60 dage, også hvis de tilmelder sig senere.",
    how3: "Du tjener på hver måned, kunden faktisk betaler. Indtjeningen frigives efter 30 dage og udbetales månedligt.",
    back: "Gadit forside",
    empty: "Ingen indtjening endnu. Del dit link for at komme i gang.",
  },
  hu: {
    dir: "ltr" as const,
    loading: "Az irányítópultod betöltése…",
    notFound: "Nem találjuk ezt a linket. Ellenőrizd, hogy a teljes címet másoltad-e ki az e-mailből, vagy vedd fel velünk a kapcsolatot.",
    hi: "Szia",
    yourLink: "A személyes linkjeid",
    linksHint: "Termékenként egy link. Aki ezen keresztül érkezik és regisztrál, a te javadra számít, bármilyen nyelven.",
    linkGeneral: "Gadit (általános)",
    linkFamilies: "Családok",
    linkSchools: "Iskolák",
    copy: "Link másolása",
    copied: "Másolva ✓",
    linkLangLabel: "A link nyelve",
    clicks: "Kattintások",
    signups: "Regisztrációk",
    paying: "Fizető ügyfelek",
    earnings: "A bevételed",
    pending: "Függőben",
    available: "Elérhető",
    paid: "Kifizetve",
    pendingNote: "Minden fizetés után 30 nappal szabadul fel",
    tierStandard: "Partner",
    tierFounder: "Alapító partner",
    rateStandard: "30% az első évben · 15% egy életen át",
    rateFounder: "30% az első évben · 15% egy életen át",
    howTitle: "Hogyan működik",
    how1: "Oszd meg a személyes linkedet.",
    how2: "Aki ezen keresztül regisztrál és fizet, 60 napig a te javadra számít, akkor is, ha később regisztrál.",
    how3: "Minden hónap után keresel, amikor az ügyfél ténylegesen fizet. A bevétel 30 nap után szabadul fel, és havonta fizetjük ki.",
    back: "Gadit főoldal",
    empty: "Még nincs bevétel. Oszd meg a linkedet, és kezdj bele.",
  },
};

// "No PayPal yet?" under the payout field (Gadi 2026-10-20, as in the Yooniz
// partner area), so a partner without an account is not stuck. Hebrew goes to
// PayPal Israel's account choice page; everyone else to PayPal's sign-up,
// which opens in the visitor's own country.
const NO_PAYPAL: Record<string, string> = {
  en: "No PayPal yet? Open a free account here",
  he: "עדיין אין לכם PayPal? פותחים חשבון כאן, בלי עלות",
  ar: "ليس لديك PayPal بعد؟ افتح حساباً مجانياً هنا",
  ru: "Ещё нет PayPal? Откройте бесплатный аккаунт здесь",
  es: "¿Aún no tienes PayPal? Abre una cuenta gratis aquí",
  pt: "Ainda não tem PayPal? Abra uma conta grátis aqui",
  fr: "Pas encore de compte PayPal ? Ouvrez-en un gratuitement ici",
  de: "Noch kein PayPal? Hier ein kostenloses Konto eröffnen",
  cs: "Ještě nemáte PayPal? Založte si zde účet zdarma",
  sk: "Ešte nemáte PayPal? Založte si tu účet zadarmo",
  it: "Non hai ancora PayPal? Apri qui un conto gratuito",
  ja: "PayPal をお持ちでないですか？こちらで無料アカウントを作成できます",
  hi: "अभी PayPal नहीं है? यहाँ मुफ़्त खाता खोलें",
  am: "PayPal የለዎትም? እዚህ በነጻ መለያ ይክፈቱ",
  uk: "Ще немає PayPal? Відкрийте безкоштовний акаунт тут",
  tr: "Henüz PayPal hesabınız yok mu? Buradan ücretsiz hesap açın",
  pl: "Nie masz jeszcze PayPal? Załóż tutaj darmowe konto",
  fa: "هنوز PayPal ندارید؟ اینجا یک حساب رایگان باز کنید",
  id: "Belum punya PayPal? Buka akun gratis di sini",
  nl: "Nog geen PayPal? Open hier gratis een account",
  el: "Δεν έχετε ακόμα PayPal; Ανοίξτε δωρεάν λογαριασμό εδώ",
  zu: "Awukabi ne-PayPal? Vula i-akhawunti mahhala lapha",
  vi: "Chưa có PayPal? Mở tài khoản miễn phí tại đây",
  fil: "Wala ka pang PayPal? Magbukas ng libreng account dito",
  af: "Nog nie PayPal nie? Maak hier gratis 'n rekening oop",
  sw: "Bado huna PayPal? Fungua akaunti bila malipo hapa",
  "zh-CN": "还没有 PayPal？在这里免费开户",
  "zh-TW": "還沒有 PayPal？在這裡免費開戶",
  ko: "아직 PayPal이 없으신가요? 여기에서 무료로 계정을 만드세요",
  th: "ยังไม่มี PayPal ใช่ไหม เปิดบัญชีฟรีได้ที่นี่",
  bn: "এখনও PayPal নেই? এখানে বিনামূল্যে অ্যাকাউন্ট খুলুন",
  da: "Ingen PayPal endnu? Opret en gratis konto her",
  hu: "Még nincs PayPal-fiókja? Nyisson itt ingyen fiókot",
  xh: "Awukabi nayo i-PayPal? Vula iakhawunti simahla apha",
  nso: "Ga o so be le PayPal? Bula akhaonto mahala mo",
  tn: "Ga o ise o nne le PayPal? Bula akhaonto mahala fano",
  st: "Ha o so be le PayPal? Bula akhaonto mahala mona",
  ts: "A mi si va na PayPal? Pfulani akhawunti mahala laha",
  ss: "Awukabi nayo i-PayPal? Vula i-akhawunti mahhala lapha",
  ve: "A ni athu u vha na PayPal? Vulani akhaunthu mahala fhano",
  nr: "Awukabi ne-PayPal? Vula i-akhawunti mahhala lapha",
};
const PAYPAL_SIGNUP_HE = "https://www.paypal.com/il/webapps/mpp/account-selection";
const PAYPAL_SIGNUP = "https://www.paypal.com/signup";

const CUR_SYMBOL: Record<string, string> = { ils: "₪", usd: "$", eur: "€", gbp: "£" };

function money(minor: number, currency: string): string {
  const sym = CUR_SYMBOL[currency] ?? currency.toUpperCase() + " ";
  return `${sym}${(minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// The 30+ UI languages, with native names, for the link-language picker.
// A partner shares gadit.app/<lang>/?ref=<code>; the middleware sets the
// language from the prefix and the ?ref= is preserved through the rewrite,
// so the audience lands in that language AND the click is attributed.
// Derived from the shared LANGUAGES registry so a partner can always build
// a referral link in every UI language we support (never drifts behind).
const LINK_LANGS: Array<{ code: string; native: string }> =
  LANGUAGES.map((l) => ({ code: l.code, native: l.label }));
// A partner link = a landing path + ?ref=<code>, in the chosen language.
// RefCapture (mounted in the root layout) reads ?ref on EVERY page, so the
// referral is attributed no matter which product page they land on.
const PRODUCT_PATHS = {
  // The Individual plan ($3.99 / ₪14.90) has its own landing (Gadi 2026-10-09).
  individuals: "/individuals/landing",
  families: "/families/landing",
  schools: "/schools/landing",
} as const;
type ProductKey = keyof typeof PRODUCT_PATHS;

function buildRefLink(code: string, lang: string, path = ""): string {
  const base = "https://www.gadit.app";
  // Always name the language, English too: without a prefix the page opens
  // in the language the VISITOR saved before, so an English link opened in a
  // Hebrew browser showed Hebrew (Gadi 2026-10-18).
  const prefix = `/${lang}`;
  return path
    ? `${base}${prefix}${path}?ref=${code}`
    : `${base}${prefix}/?ref=${code}`;
}

/** The offer in MONEY (Gadi 2026-10-18): what one paying family is worth,
 *  progress to the earned 15% tier, and the first paying customer bonus. */
function OfferCard({ lang, stats }: { lang: string; stats: Stats }) {
  const c = offerCopy(lang);
  const v = offerValues(lang, stats.rateYearOne, stats.rateLifetime, stats.payingCustomers);
  const tier = stats.earnedTier;
  const bonus = stats.firstSaleBonus;
  const n = tier?.threshold ?? 5;
  const pct = Math.min(100, Math.round((stats.payingCustomers / n) * 100));
  const line: React.CSSProperties = { fontSize: 14.5, color: "#1F2937", lineHeight: 1.6, margin: "6px 0" };
  return (
    <div style={{ background: "#fff", border: "1px solid #E5E7EB", borderRadius: 16, padding: "18px 20px", marginTop: 10 }}>
      <div style={{ fontSize: 15, fontWeight: 800, color: "#111827", marginBottom: 6 }}>{c.offerTitle}</div>
      <p style={line}>{fillOffer(c.perFamily, v)}</p>
      {/* A partner already on the earned rate (everyone since 2026-11-28) has
          nothing left to reach. */}
      {stats.rateLifetime >= (tier?.rate ?? 0.15) && !tier?.reached ? null : tier?.reached ? (
        <p style={{ ...line, color: "#0b7d7d", fontWeight: 700 }}>{fillOffer(c.tierReached, v)}</p>
      ) : (
        <>
          <p style={line}>{fillOffer(c.tierGoal, v)}</p>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
            <div style={{ flex: 1, height: 8, borderRadius: 99, background: "#EEF2F3", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", background: "#0EA5A5" }} />
            </div>
            <span style={{ fontSize: 12.5, color: "#6B7280", whiteSpace: "nowrap" }}>{fillOffer(c.tierProgress, v)}</span>
          </div>
        </>
      )}
      {bonus?.earned ? (
        <p style={{ ...line, color: "#0b7d7d", fontWeight: 700 }}>🎉 {fillOffer(c.bonusEarned, v)}</p>
      ) : bonus?.active ? (
        <p style={{ ...line, background: "#FFF7E6", borderRadius: 10, padding: "8px 12px", marginTop: 12 }}>🎁 {fillOffer(c.bonusLine, v)}</p>
      ) : null}
    </div>
  );
}

// A link we replaced with a new one: the new link was just sent by email.
const REPLACED: Record<string, string> = {
  he: "החלפנו את הקישור הזה בקישור חדש, כדי לשמור על החשבון. שלחנו עכשיו את הקישור החדש לכתובת המייל של החשבון.",
  en: "We replaced this link with a new one to keep the account safe. We have just sent the new link to the account's email address.",
  ar: "استبدلنا هذا الرابط برابط جديد حفاظًا على الحساب. أرسلنا الآن الرابط الجديد إلى عنوان البريد الإلكتروني للحساب.",
  ru: "Мы заменили эту ссылку новой, чтобы защитить аккаунт. Новая ссылка только что отправлена на почту аккаунта.",
  es: "Hemos sustituido este enlace por uno nuevo para proteger la cuenta. Acabamos de enviar el nuevo enlace al correo de la cuenta.",
  fr: "Nous avons remplacé ce lien par un nouveau pour protéger le compte. Nous venons d'envoyer le nouveau lien à l'adresse e-mail du compte.",
  pt: "Substituímos este link por um novo para proteger a conta. Acabamos de enviar o novo link para o e-mail da conta.",
  de: "Wir haben diesen Link durch einen neuen ersetzt, um das Konto zu schützen. Der neue Link wurde gerade an die E-Mail-Adresse des Kontos gesendet.",
  it: "Abbiamo sostituito questo link con uno nuovo per proteggere l'account. Abbiamo appena inviato il nuovo link all'indirizzo email dell'account.",
  cs: "Tento odkaz jsme kvůli ochraně účtu nahradili novým. Nový odkaz jsme právě poslali na e-mailovou adresu účtu.",
  sk: "Tento odkaz sme kvôli ochrane účtu nahradili novým. Nový odkaz sme práve poslali na e-mailovú adresu účtu.",
  ja: "アカウントを守るため、このリンクを新しいリンクに置き換えました。新しいリンクをアカウントのメールアドレスにお送りしました。",
  hi: "खाते को सुरक्षित रखने के लिए हमने इस लिंक की जगह एक नया लिंक बना दिया है। नया लिंक अभी खाते के ईमेल पते पर भेज दिया गया है।",
  am: "መለያውን ለመጠበቅ ይህን አገናኝ በአዲስ አገናኝ ተክተነዋል። አዲሱን አገናኝ አሁን ወደ መለያው የኢሜይል አድራሻ ልከናል።",
  uk: "Ми замінили це посилання новим, щоб захистити обліковий запис. Нове посилання щойно надіслано на пошту облікового запису.",
  tr: "Hesabı korumak için bu bağlantıyı yenisiyle değiştirdik. Yeni bağlantıyı az önce hesabın e-posta adresine gönderdik.",
  pl: "Zastąpiliśmy ten link nowym, aby chronić konto. Nowy link właśnie wysłaliśmy na adres e-mail konta.",
  fa: "برای حفظ امنیت حساب، این پیوند را با پیوند تازه‌ای جایگزین کردیم. پیوند تازه را همین حالا به نشانی ایمیل حساب فرستادیم.",
  id: "Kami mengganti tautan ini dengan yang baru untuk menjaga keamanan akun. Tautan baru baru saja kami kirim ke alamat email akun.",
  nl: "We hebben deze link vervangen door een nieuwe om het account te beschermen. De nieuwe link is zojuist naar het e-mailadres van het account gestuurd.",
  el: "Αντικαταστήσαμε αυτόν τον σύνδεσμο με νέο για να προστατεύσουμε τον λογαριασμό. Μόλις στείλαμε τον νέο σύνδεσμο στη διεύθυνση email του λογαριασμού.",
  zu: "Lesi sixhumanisi sisithathele indawo ngesisha ukuze sivikele i-akhawunti. Sisanda kuthumela isixhumanisi esisha ekhelini le-imeyili le-akhawunti.",
  xh: "Eli khonkco silitshintshe ngelitsha ukuze sikhusele iakhawunti. Sisandula ukuthumela ikhonkco elitsha kwidilesi ye-imeyile yeakhawunti.",
  nso: "Re tšeeditše lehlakanyo le sebaka ka le leswa gore re šireletše akhaonto. Re sa tšwa go romela lehlakanyo le leswa go aterese ya imeile ya akhaonto.",
  tn: "Re emiseditse kgokagano e ka e ntšha go sireletsa akhaonto. Re sa tswa go romela kgokagano e ntšha kwa atereseng ya imeile ya akhaonto.",
  st: "Re nkeletse sehokelo sena sebaka ka se setjha ho sireletsa akhaonto. Re sa tswa romela sehokelo se setjha atereseng ya imeile ya akhaonto.",
  ts: "Hi siva xihlanganisi lexi hi lexintshwa leswaku hi sirhelela akhawunti. Hi ha ku rhumela xihlanganisi lexintshwa eka adirese ya imeyili ya akhawunti.",
  ss: "Lesichumanisi sisitjintje ngalesisha kute sivikele i-akhawunti. Sisandza kutfumela sichumanisi lesisha ekhelini le-imeyili le-akhawunti.",
  ve: "Ro shandukisa vhukwamani uhu nga vhuswa u itela u tsireledza akhaunthu. Ri kha ḓi tou rumela vhukwamani vhuswa kha ḓiresi ya imeiḽi ya akhaunthu.",
  nr: "Ilinki le sitjhugulule ngelitjha bona sivikele i-akhawunti. Sisand' ukuthumela ilinki etjha ekhelini le-imeyili le-akhawunti.",
  vi: "Chúng tôi đã thay liên kết này bằng một liên kết mới để giữ an toàn cho tài khoản. Chúng tôi vừa gửi liên kết mới đến địa chỉ email của tài khoản.",
  fil: "Pinalitan namin ang link na ito ng bago para mapanatiling ligtas ang account. Kakapadala lang namin ng bagong link sa email address ng account.",
  af: "Ons het hierdie skakel met 'n nuwe een vervang om die rekening veilig te hou. Ons het die nuwe skakel pas na die rekening se e-posadres gestuur.",
  sw: "Tumebadilisha kiungo hiki kwa kipya ili kulinda akaunti. Tumetuma sasa hivi kiungo kipya kwa anwani ya barua pepe ya akaunti.",
  "zh-CN": "为保护账户安全，我们已将此链接换成新链接。新链接刚刚发送到账户的电子邮件地址。",
  "zh-TW": "為保護帳戶安全，我們已將此連結換成新連結。新連結剛剛寄到帳戶的電子郵件地址。",
  ko: "계정을 안전하게 지키기 위해 이 링크를 새 링크로 바꿨어요. 새 링크를 방금 계정의 이메일 주소로 보냈어요.",
  th: "เราได้เปลี่ยนลิงก์นี้เป็นลิงก์ใหม่เพื่อรักษาความปลอดภัยของบัญชี และเพิ่งส่งลิงก์ใหม่ไปยังอีเมลของบัญชีแล้ว",
  bn: "অ্যাকাউন্ট সুরক্ষিত রাখতে আমরা এই লিংকটি একটি নতুন লিংক দিয়ে বদলে দিয়েছি। নতুন লিংকটি এইমাত্র অ্যাকাউন্টের ইমেল ঠিকানায় পাঠানো হয়েছে।",
  da: "Vi har erstattet dette link med et nyt for at beskytte kontoen. Vi har lige sendt det nye link til kontoens e-mailadresse.",
  hu: "A fiók védelmében ezt a linket egy újra cseréltük. Az új linket most küldtük el a fiók e-mail-címére.",
};

export function PartnerDashboardClient() {
  const { lang } = useLang();
  const href = useHref();
  const t = COPY[(lang in COPY ? lang : "en") as keyof typeof COPY];
  const m = MORE[lang] ?? MORE.en;
  const dir = t.dir;

  const [stats, setStats] = useState<Stats | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "replaced">("loading");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [linkLang, setLinkLang] = useState<string>(lang); // language for the shared links
  const [tab, setTab] = useState<"home" | "marketing" | "payments">("home");
  const [msgCopied, setMsgCopied] = useState<number | null>(null);
  const [token, setToken] = useState<string>("");
  const [payoutEmail, setPayoutEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState("");
  const [emailState, setEmailState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    const tk = new URLSearchParams(window.location.search).get("t");
    if (!tk) {
      setState("error");
      return;
    }
    setToken(tk);
    fetch(`/api/partner/stats?t=${encodeURIComponent(tk)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Stats) => {
        setStats(d);
        setPayoutEmail(d.payoutEmail || "");
        setSavedEmail(d.payoutEmail || "");
        setState("ready");
      })
      .catch((status) => setState(status === 410 ? "replaced" : "error"));
  }, []);

  async function copyLink(product: ProductKey) {
    if (!stats) return;
    try {
      await navigator.clipboard.writeText(buildRefLink(stats.code, linkLang, PRODUCT_PATHS[product]));
      setCopiedKey(product);
      setTimeout(() => setCopiedKey((k) => (k === product ? null : k)), 1800);
    } catch { /* clipboard blocked — ignore */ }
  }

  async function copyMessage(idx: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMsgCopied(idx);
      setTimeout(() => setMsgCopied((k) => (k === idx ? null : k)), 1800);
    } catch { /* clipboard blocked — ignore */ }
  }

  async function savePayoutEmail() {
    if (!token) return;
    const val = payoutEmail.trim();
    if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      setEmailState("error");
      return;
    }
    setEmailState("saving");
    try {
      const r = await fetch(`/api/partner/stats?t=${encodeURIComponent(token)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payoutEmail: val }),
      });
      if (!r.ok) throw new Error();
      setSavedEmail(val);
      setEmailState("saved");
      setTimeout(() => setEmailState((s) => (s === "saved" ? "idle" : s)), 2000);
    } catch {
      setEmailState("error");
    }
  }

  const currencies = stats ? Object.keys(stats.earnings) : [];
  const hasEarnings = currencies.length > 0;
  const hour = new Date().getHours();

  return (
    <div dir={dir} style={S.page}>
      <style>{RESPONSIVE_CSS}</style>

      {/* Top bar — like a real affiliate portal, brand left, exit right. */}
      <div style={S.topbar}>
        <div style={S.topbarInner}>
          <Link href={href("/")} style={S.wordmark} translate="no">
            Gad<span style={{ color: "#0EA5A5", fontStyle: "italic", fontWeight: 600 }}>it</span>
          </Link>
          {/* Language picker (Gadi 2026-10-24): a partner can switch the whole
              dashboard, e.g. Hebrew to English; the ?t= link is kept. */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <LangSwitcher variant="muted" />
            <BackLink href={href("/")} style={S.topBack}>{t.back} →</BackLink>
          </div>
        </div>
      </div>

      <div style={S.shell}>
        {state === "loading" && <div style={S.muted}><WaitText text={t.loading} live /></div>}
        {state === "error" && <div style={S.errorBox}>{t.notFound}</div>}
        {state === "replaced" && <div style={S.errorBox}>{REPLACED[lang] ?? REPLACED.en}</div>}

        {state === "ready" && stats && (
          <>
            {/* Identity — centered, badge on top, dynamic greeting with the
                partner's FIRST name only (Yooniz style, Gadi 2026-08-17). */}
            <div style={S.headCenter}>
              <span style={{ ...S.tierBadge, ...(stats.tier === "founder" ? S.tierFounder : S.tierStandard) }}>
                {stats.tier === "founder" ? t.tierFounder : t.tierStandard}
              </span>
              <h1 style={S.h1}>
                <span style={{ marginInlineEnd: 8 }}>{greetEmoji(hour)}</span>
                {partnerGreeting(m, hour)}{stats.name ? ` ${stats.name.trim().split(/\s+/)[0]}` : ""}
              </h1>
              <div style={S.rateLine}>
                {`${Math.round(stats.rateYearOne * 100)}% ${RATE_YEAR_ONE_COPY[lang as Lang] ?? RATE_YEAR_ONE_COPY.en} · ${Math.round(stats.rateLifetime * 100)}% ${RATE_LIFETIME_COPY[lang as Lang] ?? RATE_LIFETIME_COPY.en}`}
              </div>
              {(() => {
                const st = stats.status === "suspended"
                  ? { bg: "rgba(220,38,38,0.10)", fg: "#B91C1C", label: m.statusSuspended }
                  : stats.status === "active"
                  ? { bg: "rgba(22,163,74,0.12)", fg: "#15803D", label: m.statusActive }
                  : { bg: "rgba(180,83,9,0.12)", fg: "#B45309", label: m.statusPending };
                return (
                  <span style={{ ...S.statusBadge, background: st.bg, color: st.fg, marginTop: 4 }}>
                    <span style={{ width: 7, height: 7, borderRadius: 999, background: st.fg, display: "inline-block" }} />
                    {st.label}
                  </span>
                );
              })()}
            </div>

            {/* Tab bar — compact + centered, RTL-safe (spec §3). */}
            <div className="pd-tabs" style={S.tabs}>
              {([["home", m.tabHome], ["marketing", m.tabMarketing], ["payments", m.tabPayments]] as const).map(([k, label]) => (
                <button key={k} type="button" onClick={() => setTab(k)}
                  style={{ ...S.tab, ...(tab === k ? S.tabActive : {}) }}>{label}</button>
              ))}
            </div>

            {/* ================= HOME ================= */}
            {tab === "home" && (
              <>
                <div className="pd-kpi" style={S.kpiGrid}>
                  <Kpi label={t.clicks} value={stats.clicks.toLocaleString()} accent="#0EA5A5" />
                  <Kpi label={t.signups} value={stats.signups.toLocaleString()} accent="#7C3AED"
                       sub={stats.clicks > 0 ? `${Math.round((stats.signups / stats.clicks) * 100)}% ${m.ofClicks}` : undefined} />
                  <Kpi label={t.paying} value={stats.payingCustomers.toLocaleString()} accent="#0891B2"
                       sub={stats.signups > 0 ? `${Math.round((stats.payingCustomers / stats.signups) * 100)}% ${m.ofSignups}` : undefined} />
                  <Kpi label={t.available} value={hasEarnings ? money(stats.earnings[currencies[0]].released, currencies[0]) : "—"} accent="#16A34A" />
                </div>

                {/* Referral links — one per product, RefCapture attributes ?ref
                    on any of them. Shared language picker (used by templates too). */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{t.yourLink}</div>
                  <div style={S.subtle}>{t.linksHint}</div>
                  {(["individuals", "families", "schools"] as ProductKey[]).map((product) => {
                    const label = product === "individuals" ? m.linkIndividuals : product === "families" ? t.linkFamilies : t.linkSchools;
                    return (
                      <div key={product} style={{ marginBottom: 12 }}>
                        <div style={S.linkProductLabel}>{label}</div>
                        <div style={S.linkRow}>
                          <div style={S.linkText} dir="ltr">{buildRefLink(stats.code, linkLang, PRODUCT_PATHS[product])}</div>
                          <button type="button" onClick={() => copyLink(product)} style={S.copyBtn}>
                            {copiedKey === product ? t.copied : t.copy}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div style={S.linkLangRow}>
                    <span style={S.linkLangLabel}>{t.linkLangLabel}</span>
                    <select value={linkLang} onChange={(e) => setLinkLang(e.target.value)} style={S.linkLangSelect}>
                      {LINK_LANGS.map((l) => (<option key={l.code} value={l.code}>{langNameIn(l.code, lang)}</option>))}
                    </select>
                  </div>
                </div>

                <OfferCard lang={lang} stats={stats} />

                <EarningsCalculator lang={lang} rateYearOne={stats.rateYearOne} rateLifetime={stats.rateLifetime} />
              </>
            )}

            {/* ================= MARKETING ================= */}
            {tab === "marketing" && (
              <div style={S.col}>
                {/* How you earn */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{m.howEarnTitle}</div>
                  <ol style={S.ol}>
                    <li style={S.li}>{t.how1}</li>
                    <li style={S.li}>{t.how2}</li>
                    <li style={S.li}>{t.how3}</li>
                  </ol>
                </div>

                {/* Ready-to-send messages — the partner's personal link baked in. */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{m.mktMsgTitle}</div>
                  <div style={S.subtle}>{m.mktMsgHint}</div>
                  {[m.tmpl1, m.tmpl2, m.tmpl3].map((tpl, i) => {
                    const text = tpl.replace("{link}", buildRefLink(stats.code, linkLang, PRODUCT_PATHS.families));
                    return (
                      <div key={i} style={S.tmplCard}>
                        <div style={S.tmplText} dir={dir}>{text}</div>
                        <button type="button" onClick={() => copyMessage(i, text)} style={S.copyBtn}>
                          {msgCopied === i ? m.copiedMsg : m.copyMsg}
                        </button>
                      </div>
                    );
                  })}
                  <div style={S.linkLangRow}>
                    <span style={S.linkLangLabel}>{t.linkLangLabel}</span>
                    <select value={linkLang} onChange={(e) => setLinkLang(e.target.value)} style={S.linkLangSelect}>
                      {LINK_LANGS.map((l) => (<option key={l.code} value={l.code}>{langNameIn(l.code, lang)}</option>))}
                    </select>
                  </div>
                </div>

                {/* Images to share — real product shots, downloadable. */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{m.creativesTitle}</div>
                  <div style={S.subtle}>{m.creativesHint}</div>
                  <div style={S.creativeGrid}>
                    {["/fam/hero.webp", "/fam/meanings.webp", "/fam/kids-mode.webp"].map((src) => (
                      <div key={src} style={S.creativeItem}>
                        <img src={src} alt="" style={S.creativeImg} loading="lazy" />
                        <a href={src} download style={S.downloadBtn}>{m.download}</a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ================= PAYMENTS ================= */}
            {tab === "payments" && (
              <div style={S.col}>
                {/* Earnings */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{t.earnings}</div>
                  {!hasEarnings && <div style={S.muted}>{t.empty}</div>}
                  {currencies.map((cur) => {
                    const b = stats.earnings[cur];
                    return (
                      <div key={cur} style={S.earnBlock}>
                        <div style={S.earnBig} dir="ltr">{money(b.released, cur)}</div>
                        <div style={S.earnBigLabel}>{t.available}</div>
                        <div style={S.earnSplit}>
                          <EarnCell label={t.pending} value={money(b.pending, cur)} />
                          <EarnCell label={t.paid} value={money(b.paid, cur)} />
                        </div>
                      </div>
                    );
                  })}
                  {hasEarnings && <div style={S.pendingNote}>{t.pendingNote}</div>}
                </div>

                {/* Next payout (§10.4). No minimum (council round 5, 2026-11-18): every
                    released commission goes out in the monthly PayPal run, in every currency. */}
                {stats.payout && (
                  <div style={S.card}>
                    <div style={S.cardLabel}>{m.payoutTitle}</div>
                    <div style={S.payoutNext}>
                      {`${m.nextPayout}: ${new Date(stats.payout.nextPayoutDate).toLocaleDateString(lang === "he" ? "he-IL" : undefined, { day: "2-digit", month: "short" })}`}
                    </div>
                    <div style={S.subtle}>{m.payoutNote}</div>
                  </div>
                )}

                {/* PayPal payout email — partner-editable (PATCH). */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{m.payoutEmailTitle}</div>
                  <div style={S.subtle}>{m.payoutEmailHint}</div>
                  <div style={S.emailRow}>
                    <input
                      type="email"
                      value={payoutEmail}
                      placeholder={m.payoutEmailPh}
                      onChange={(e) => { setPayoutEmail(e.target.value); if (emailState !== "idle") setEmailState("idle"); }}
                      style={S.emailInput}
                      dir="ltr"
                    />
                    <button type="button" onClick={savePayoutEmail}
                      disabled={emailState === "saving" || payoutEmail.trim() === savedEmail}
                      style={{ ...S.copyBtn, opacity: (emailState === "saving" || payoutEmail.trim() === savedEmail) ? 0.5 : 1 }}>
                      {emailState === "saved" ? m.savedBtn : emailState === "saving" ? <WaitText text={m.saveBtn} /> : m.saveBtn}
                    </button>
                  </div>
                  {emailState === "error" && <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 8 }}>{m.emailInvalid}</div>}
                  <a href={lang === "he" ? PAYPAL_SIGNUP_HE : PAYPAL_SIGNUP} target="_blank" rel="noopener noreferrer"
                    style={{ display: "inline-block", marginTop: 12, padding: "8px 14px", borderRadius: 999, border: "1px solid #CDE8E6", background: "#F4FBFA", color: "#0A7472", fontSize: 13.5, fontWeight: 600, textDecoration: "none" }}>
                    {NO_PAYPAL[lang] ?? NO_PAYPAL.en}
                  </a>
                </div>

                {/* Who signed up through you (masked, privacy-safe §10.6) */}
                <div style={S.card}>
                  <div style={S.cardLabel}>{m.refTitle}</div>
                  {!stats.referrals || stats.referrals.length === 0 ? (
                    <div style={S.muted}>{m.refEmpty}</div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={S.table}>
                        <thead>
                          <tr>
                            <th style={S.th}>{m.refCustomer}</th>
                            <th style={S.th}>{m.refJoined}</th>
                            <th style={{ ...S.th, textAlign: "end" }}>{m.refCommission}</th>
                            <th style={{ ...S.th, textAlign: "end" }}>{t.pending}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stats.referrals.map((r, i) => {
                            const chip = r.status === "paid"
                              ? { bg: "#F3F4F6", fg: "#4B5563", label: m.stPaid }
                              : r.status === "available"
                              ? { bg: "rgba(22,163,74,0.12)", fg: "#15803D", label: m.stAvailable }
                              : { bg: "rgba(180,83,9,0.12)", fg: "#B45309", label: m.stPending };
                            return (
                              <tr key={i}>
                                <td style={S.td} dir="ltr">{r.maskedId}</td>
                                <td style={S.td}>{new Date(r.joinedAt).toLocaleDateString(lang === "he" ? "he-IL" : undefined, { day: "2-digit", month: "short" })}</td>
                                <td style={{ ...S.td, textAlign: "end", fontWeight: 700 }} dir="ltr">{money(r.totalMinor, r.currency)}</td>
                                <td style={{ ...S.td, textAlign: "end" }}>
                                  <span style={{ ...S.chip, background: chip.bg, color: chip.fg }}>{chip.label}</span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Kpi({ label, value, accent, sub }: { label: string; value: string; accent: string; sub?: string }) {
  return (
    <div style={S.kpiCard}>
      <div style={{ ...S.kpiValue, color: accent }} dir="ltr">{value}</div>
      <div style={S.kpiLabel}>{label}</div>
      <div style={S.kpiSub}>{sub ?? " "}</div>
    </div>
  );
}

function EarnCell({ label, value }: { label: string; value: string }) {
  return (
    <div style={S.earnCell}>
      <div style={S.earnValue} dir="ltr">{value}</div>
      <div style={S.earnLabel}>{label}</div>
    </div>
  );
}

// Inline styles can't media-query; a tiny stylesheet widens the KPI row to
// 4-across and the body to a 2-column (main + earnings) layout on desktop.
const RESPONSIVE_CSS = `
@media (min-width: 720px) { .pd-kpi { grid-template-columns: repeat(4, 1fr) !important; } }
@media (min-width: 900px) { .pd-body { grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) !important; } }
@media (max-width: 520px) { .pd-tabs button { padding: 7px 12px !important; font-size: 12.5px !important; } }
`;

const S: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100dvh",
    background: "#F4F6F8",
    fontFamily: "var(--font-rubik, -apple-system, Segoe UI, Roboto, sans-serif)",
    color: "#111827",
    paddingBottom: 64,
    overflowX: "hidden",
  },
  tabs: { display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", maxWidth: "100%", margin: "0 auto 24px" },
  tab: { border: "none", background: "#fff", color: "#6B7280", fontFamily: "inherit", fontSize: 14, fontWeight: 700, padding: "9px 20px", borderRadius: 10, cursor: "pointer", whiteSpace: "nowrap", boxShadow: "0 1px 3px rgba(16,24,40,0.10)" },
  tabActive: { background: "#0EA5A5", color: "#fff", boxShadow: "0 2px 6px rgba(14,165,165,0.28)" },
  tmplCard: { background: "#F4F6F8", border: "1px solid #E9ECEF", borderRadius: 12, padding: 14, marginBottom: 12 },
  tmplText: { fontSize: 14, lineHeight: 1.65, color: "#374151", marginBottom: 10, whiteSpace: "pre-wrap", wordBreak: "break-word" },
  creativeGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12, marginTop: 6 },
  creativeItem: { display: "flex", flexDirection: "column", gap: 8, alignItems: "stretch" },
  creativeImg: { width: "100%", height: 100, objectFit: "cover", borderRadius: 10, border: "1px solid #E9ECEF", background: "#fff" },
  downloadBtn: { display: "inline-block", textAlign: "center", background: "#0EA5A5", color: "#fff", textDecoration: "none", borderRadius: 8, padding: "7px 10px", fontWeight: 700, fontSize: 13 },
  emailRow: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 4 },
  emailInput: { flex: 1, minWidth: 200, fontSize: 14, padding: "10px 12px", borderRadius: 9, border: "1px solid #D1D5DB", fontFamily: "inherit", background: "#fff" },
  topbar: { background: "#fff", borderBottom: "1px solid #E9ECEF" },
  topbarInner: { maxWidth: 1120, margin: "0 auto", padding: "14px 22px", display: "flex", alignItems: "center", justifyContent: "space-between" },
  wordmark: { fontSize: 22, fontWeight: 800, color: "#111827", textDecoration: "none", letterSpacing: "-0.02em" },
  topBack: { color: "#6B7280", textDecoration: "none", fontSize: 13.5, fontWeight: 600 },
  shell: { maxWidth: 1120, margin: "0 auto", padding: "28px 22px 0" },
  muted: { color: "#6B7280", fontSize: 15, padding: "12px 0" },
  errorBox: { background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", borderRadius: 12, padding: 20, fontSize: 15, lineHeight: 1.6 },
  headRow: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 22 },
  headCenter: { display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, marginBottom: 24 },
  h1: { fontSize: 26, fontWeight: 800, margin: 0 },
  rateLine: { color: "#6B7280", fontSize: 14, marginTop: 2 },
  tierBadge: { fontSize: 12.5, fontWeight: 700, padding: "6px 14px", borderRadius: 999, whiteSpace: "nowrap" },
  tierStandard: { background: "rgba(14,165,165,0.12)", color: "#0b7d7d" },
  tierFounder: { background: "rgba(124,58,237,0.12)", color: "#6D28D9" },
  kpiGrid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 14, marginBottom: 18 },
  kpiCard: { background: "#fff", border: "1px solid #E9ECEF", borderRadius: 16, padding: "20px 18px", boxShadow: "0 1px 2px rgba(16,24,40,0.04)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" },
  kpiValue: { fontSize: 32, fontWeight: 800, lineHeight: 1.1, textAlign: "center" },
  kpiLabel: { fontSize: 13, color: "#6B7280", marginTop: 6, fontWeight: 500, textAlign: "center" },
  kpiSub: { fontSize: 11.5, color: "#9CA3AF", marginTop: 3, textAlign: "center", height: 15, lineHeight: "15px" },
  statusBadge: { fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 6 },
  payoutNext: { fontSize: 12.5, color: "#6B7280", marginTop: 10, fontWeight: 600 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13.5 },
  th: { textAlign: "start", fontSize: 11, fontWeight: 700, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3, padding: "0 8px 8px", borderBottom: "1px solid #F0F2F4", whiteSpace: "nowrap" },
  td: { padding: "10px 8px", borderBottom: "1px solid #F6F7F8", color: "#374151", whiteSpace: "nowrap" },
  chip: { fontSize: 11.5, fontWeight: 700, padding: "3px 9px", borderRadius: 999, whiteSpace: "nowrap" },
  body: { display: "grid", gridTemplateColumns: "1fr", gap: 18 },
  col: { display: "flex", flexDirection: "column", gap: 18, minWidth: 0 },
  card: { background: "#fff", border: "1px solid #E9ECEF", borderRadius: 16, padding: 22, boxShadow: "0 1px 2px rgba(16,24,40,0.04)" },
  cardLabel: { fontSize: 12, fontWeight: 700, color: "#6B7280", marginBottom: 6, letterSpacing: 0.4, textTransform: "uppercase" },
  subtle: { fontSize: 12.5, color: "#6B7280", marginBottom: 14, lineHeight: 1.5 },
  linkProductLabel: { fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 },
  linkRow: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
  linkText: { flex: 1, minWidth: 180, fontSize: 14, fontWeight: 600, color: "#0E7C74", wordBreak: "break-all", background: "#F4F6F8", borderRadius: 8, padding: "9px 12px" },
  copyBtn: { background: "#0EA5A5", color: "#fff", border: "none", borderRadius: 9, padding: "9px 16px", fontWeight: 700, fontSize: 13.5, cursor: "pointer", whiteSpace: "nowrap" },
  linkLangRow: { display: "flex", alignItems: "center", gap: 8, marginTop: 8 },
  linkLangLabel: { fontSize: 13, color: "#6B7280" },
  linkLangSelect: { fontSize: 14, padding: "6px 10px", borderRadius: 8, border: "1px solid #D1D5DB", background: "#fff", cursor: "pointer", fontFamily: "inherit" },
  earnBlock: { marginBottom: 10 },
  earnBig: { fontSize: 30, fontWeight: 800, color: "#16A34A", lineHeight: 1.1 },
  earnBigLabel: { fontSize: 12.5, color: "#6B7280", marginTop: 2, marginBottom: 14 },
  earnSplit: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, borderTop: "1px solid #F0F2F4", paddingTop: 12 },
  earnCell: { textAlign: "start" },
  earnValue: { fontSize: 17, fontWeight: 700, color: "#374151" },
  earnLabel: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  pendingNote: { fontSize: 12, color: "#9CA3AF", marginTop: 14 },
  ol: { margin: 0, paddingInlineStart: 20 },
  li: { fontSize: 14.5, lineHeight: 1.7, color: "#374151", marginBottom: 6 },
};
