import "server-only";
import { PAY_ORIGIN } from "@/lib/pay-url";
import { fillOffer, offerCopy, offerValues } from "@/lib/partner-offer-copy";
import { DEFAULT_RATE_LIFETIME, DEFAULT_RATE_YEAR_ONE, EARNED_LIFETIME_RATE, firstSaleBonusActive } from "@/lib/partners";
import { sendMail } from "@/lib/mail";
import { emailHeaderHtml, EMAIL_BG, EMAIL_CARD_MAX } from "@/lib/email-brand";
import { getAdminDb } from "./firebase-admin";
import { Partner } from "./partners";

/**
 * Partner-facing "opening" (welcome) email — a full 14-field template
 * modelled on the one Gadi runs on Yooniz, adapted to Gadit's product
 * (a multilingual child-safe dictionary, not a screen-time app) and to
 * Gadit's multi-currency reality. Server-only (Resend + firebase-admin),
 * so it lives apart from lib/partners.ts (safe for client imports).
 *
 * Editable from /admin/partners, stored per language in Firestore at
 * partnerConfig/welcomeEmail. The functional blocks — referral link,
 * code, dashboard button — are always injected and can't be removed, so
 * a bad edit can never produce a useless email.
 *
 * Tokens in the text fields: {name} {pctY1} {pctAfter} {year1} {code} {link}
 *  - {pctY1} / {pctAfter} come from the partner's own rates.
 *  - {year1} comes from the editable `year1Est` field (per language), so
 *    Gadi sets the currency-appropriate figure himself (₪ / $).
 */

/** The Individuals link label in the welcome e-mail (the audience, like
 *  "Families"); languages not listed read the English. */
const PRODUCT_INDIVIDUALS: Record<string, string> = {
  en: "Individuals", he: "ליחידים", ar: "الأفراد", es: "Particulares", pt: "Particulares", fr: "Particuliers",
  de: "Einzelpersonen", it: "Privati", nl: "Particulieren", cs: "Jednotlivci", sk: "Jednotlivci", ru: "Частные лица",
  uk: "Приватні особи", tr: "Bireyler", pl: "Osoby prywatne", fa: "افراد", id: "Perorangan", el: "Ιδιώτες",
  hi: "व्यक्तिगत", am: "ለግለሰቦች", ja: "個人", ko: "개인", th: "บุคคลทั่วไป", bn: "ব্যক্তিগত", vi: "Cá nhân",
  fil: "Indibidwal", af: "Individue", sw: "Watu binafsi", zu: "Abantu ngabanye", "zh-CN": "个人", "zh-TW": "個人",
  da: "Privatpersoner", hu: "Magánszemélyek",
};

const SITE = "https://www.gadit.app";

export type WelcomeLangConfig = {
  subject: string;
  greeting: string;
  opening: string;
  noteUnderLink: string;
  commissionLine: string;
  commissionExplain: string;
  year1Est: string;            // fills the {year1} token, per-language / per-currency
  dashboardNote: string;
  tipsHeader: string;
  tip1: string;
  tip2: string;
  tip3: string;
  closing: string;
  signatureName: string;
  signatureRole: string;
};
export type WelcomeConfig = Record<string, WelcomeLangConfig>;

export const WELCOME_FIELDS: (keyof WelcomeLangConfig)[] = [
  "subject", "greeting", "opening", "noteUnderLink", "commissionLine",
  "commissionExplain", "year1Est", "dashboardNote", "tipsHeader",
  "tip1", "tip2", "tip3", "closing", "signatureName", "signatureRole",
];

export const DEFAULT_WELCOME_CONFIG: WelcomeConfig = {
  he: {
    subject: "הצטרפת לתוכנית השותפים של Gadit. הנה הקישור שלך 🤝",
    greeting: "טוב שהצטרפת לתוכנית השותפים של Gadit 🤝",
    opening: "הנה כל מה שצריך כדי להתחיל. Gadit הוא מילון חכם ובטוח לילדים ב-30+ שפות, עם דוגמאות, תמונות ומחברת אישית שעוזרת לילד באמת להבין מילים.",
    noteUnderLink: "כל מי שנרשם ומשלם דרכו נזקף אליך אוטומטית. הקישור לא חושף את השם שלך.",
    commissionLine: "העמלה שלך: {pctY1}% מכל תשלום בשנה הראשונה, {pctAfter}% אחריה לכל זמן שהמשפחה נשארת.",
    commissionExplain: "לדוגמה: משפחה אחת שנרשמת למנוי המשפחתי ונשארת שנה שווה לך מעל {year1}. וכל עוד המשפחה נשארת מנויה, אנחנו ב-Gadit ממשיכים לשלם לך עמלה על המנוי שלה, חודש אחרי חודש. זו לא עמלה חד-פעמית, זו הכנסה שממשיכה.",
    year1Est: "₪240",
    dashboardNote: "אפשר לראות שם קליקים, הרשמות ורווחים בזמן אמת. בלי צורך להתחבר, הלוח פרטי לך בלבד.",
    tipsHeader: "3 דברים שעוזרים להפיץ",
    tip1: "לספר על זה איפה שההורים מקשיבים לך. קבוצת וואטסאפ, פוסט, שיחה אישית.",
    tip2: "הכאב שכל הורה מכיר: ילד שנתקל במילה שהוא לא מבין ומוותר. Gadit נותן לו להבין לבד, בשפה שלו.",
    tip3: "אפשר להתחיל בחינם, אז קל להמליץ בלי מחסום.",
    closing: "כל שאלה, אפשר פשוט להשיב למייל הזה. הצוות ואני כאן.",
    signatureName: "גדי בן לביא",
    signatureRole: "מייסד Gadit",
  },
  en: {
    subject: "You're in. Here's your Gadit partner link 🤝",
    greeting: "Great to have you in the Gadit Partner Program 🤝",
    opening: "Here's everything you need to start. Gadit is a smart, child-safe dictionary in 30+ languages, with examples, pictures and a personal notebook that helps a child truly understand words.",
    noteUnderLink: "Everyone who signs up and pays through it is credited to you automatically. The link never shows your name.",
    commissionLine: "Your commission: {pctY1}% of every payment in year one, {pctAfter}% after that for as long as the family stays.",
    commissionExplain: "For example, one family that joins the Family plan and stays a year is worth over {year1} to you. And for as long as that family stays subscribed, we at Gadit keep paying you a commission on their subscription, month after month. Not a one-time payout, income that continues.",
    year1Est: "$60",
    dashboardNote: "You can see clicks, signups and earnings there in real time. No login needed, the dashboard is private to you.",
    tipsHeader: "3 things that help you spread the word",
    tip1: "Mention it where parents already listen to you. A WhatsApp group, a post, a personal chat.",
    tip2: "The pain every parent knows: a child hits a word they don't understand and gives up. Gadit lets them understand on their own, in their language.",
    tip3: "There's a free way to start, so it's easy to recommend with no barrier.",
    closing: "Any question, just reply to this email. The team and I are here.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Founder, Gadit",
  },
  nl: {
    subject: "Je bent erbij. Hier is je Gadit-partnerlink 🤝",
    greeting: "Fijn dat je meedoet aan het Gadit Partnerprogramma 🤝",
    opening: "Hier is alles wat je nodig hebt om te beginnen. Gadit is een slim, kindveilig woordenboek in 30+ talen, met voorbeelden, plaatjes en een persoonlijk notitieboek dat een kind helpt woorden echt te begrijpen.",
    noteUnderLink: "Iedereen die zich via de link aanmeldt en betaalt, wordt automatisch aan jou toegeschreven. De link toont nooit je naam.",
    commissionLine: "Jouw commissie: {pctY1}% van elke betaling in het eerste jaar, daarna {pctAfter}% zolang het gezin blijft.",
    commissionExplain: "Een gezin dat bijvoorbeeld op het Family-abonnement instapt en een jaar blijft, is meer dan {year1} voor je waard. En zolang dat gezin geabonneerd blijft, blijven wij bij Gadit je commissie over hun abonnement betalen, maand na maand. Geen eenmalige uitbetaling, maar inkomen dat doorloopt.",
    year1Est: "$60",
    dashboardNote: "Daar zie je in realtime je kliks, aanmeldingen en verdiensten. Geen login nodig, het dashboard is alleen voor jou.",
    tipsHeader: "3 dingen die je helpen het woord te verspreiden",
    tip1: "Noem het waar ouders al naar je luisteren. Een WhatsApp-groep, een bericht, een persoonlijk gesprek.",
    tip2: "De pijn die elke ouder kent: een kind komt een woord tegen dat het niet begrijpt en geeft op. Met Gadit begrijpen ze het zelf, in hun eigen taal.",
    tip3: "Er is een gratis manier om te beginnen, dus je kunt het zonder drempel aanraden.",
    closing: "Bij elke vraag: reageer gewoon op deze e-mail. Het team en ik staan voor je klaar.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Oprichter, Gadit",
  },
  ar: {
    subject: "تم قبولك. هذا هو رابط شريك Gadit الخاص بك 🤝",
    greeting: "يسعدنا انضمامك إلى برنامج شركاء Gadit 🤝",
    opening: "هذا كل ما تحتاجه للبدء. Gadit قاموس ذكي وآمن للأطفال بـ30+ لغة، مع أمثلة وصور ودفتر شخصي يساعد الطفل على فهم الكلمات فهماً حقيقياً.",
    noteUnderLink: "كل من يسجّل ويدفع من خلاله يُحتسب لك تلقائياً. الرابط لا يُظهر اسمك أبداً.",
    commissionLine: "عمولتك: {pctY1}% من كل دفعة في السنة الأولى، و{pctAfter}% بعد ذلك طوال بقاء العائلة معنا.",
    commissionExplain: "على سبيل المثال، عائلة واحدة تنضم إلى خطة العائلة وتبقى سنة كاملة تساوي لك أكثر من {year1}. وطالما بقيت تلك العائلة مشتركة، نستمر نحن في Gadit بدفع عمولتك على اشتراكها شهراً بعد شهر. ليست دفعة لمرة واحدة، بل دخل يستمر.",
    year1Est: "60 دولاراً",
    dashboardNote: "يمكنك متابعة النقرات والتسجيلات والأرباح هناك في الوقت الفعلي. لا حاجة لتسجيل الدخول، فلوحة التحكم خاصة بك وحدك.",
    tipsHeader: "3 أمور تساعدك على نشر الخبر",
    tip1: "اذكره حيث يستمع إليك الآباء بالفعل. مجموعة واتساب، منشور، أو محادثة شخصية.",
    tip2: "الألم الذي يعرفه كل والد: الطفل يصادف كلمة لا يفهمها فيستسلم. Gadit يتيح له أن يفهم بنفسه، وبلغته.",
    tip3: "هناك طريقة مجانية للبدء، لذا يسهل التوصية به دون أي حاجز.",
    closing: "لأي سؤال، فقط ردّ على هذه الرسالة. أنا والفريق هنا من أجلك.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "المؤسّس، Gadit",
  },
  ru: {
    subject: "Вы в деле. Вот ваша партнёрская ссылка Gadit 🤝",
    greeting: "Рады видеть вас в Партнёрской программе Gadit 🤝",
    opening: "Здесь всё, что нужно для старта. Gadit это умный, безопасный для детей словарь на 30+ языках, с примерами, картинками и личной тетрадью, которая помогает ребёнку по-настоящему понять слова.",
    noteUnderLink: "Каждый, кто регистрируется и оплачивает по ней, автоматически засчитывается вам. Ссылка никогда не показывает ваше имя.",
    commissionLine: "Ваша комиссия: {pctY1}% с каждого платежа в первый год и {pctAfter}% после этого всё время, пока семья остаётся с нами.",
    commissionExplain: "Например, одна семья, которая подключает план Family и остаётся на год, приносит вам больше {year1}. И пока эта семья сохраняет подписку, мы в Gadit продолжаем платить вам комиссию с её подписки, месяц за месяцем. Это не разовая выплата, а доход, который продолжается.",
    year1Est: "$60",
    dashboardNote: "Там вы в реальном времени видите клики, регистрации и заработок. Вход не нужен, панель доступна только вам.",
    tipsHeader: "3 вещи, которые помогут рассказать о Gadit",
    tip1: "Упомяните там, где родители уже вас слушают. В группе WhatsApp, в посте, в личной беседе.",
    tip2: "Боль, знакомая каждому родителю: ребёнок встречает слово, которого не понимает, и сдаётся. Gadit позволяет ему понять самому, на своём языке.",
    tip3: "Есть бесплатный способ начать, поэтому рекомендовать легко, без всякого барьера.",
    closing: "Любой вопрос просто ответьте на это письмо. Я и вся команда здесь.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Основатель, Gadit",
  },
  es: {
    subject: "Ya estás dentro. Aquí tienes tu enlace de socio de Gadit 🤝",
    greeting: "Nos alegra tenerte en el Programa de Socios de Gadit 🤝",
    opening: "Aquí tienes todo lo que necesitas para empezar. Gadit es un diccionario inteligente y seguro para niños en 30+ idiomas, con ejemplos, imágenes y un cuaderno personal que ayuda a cada niño a entender de verdad las palabras.",
    noteUnderLink: "Toda persona que se registre y pague a través de él queda acreditada a tu nombre automáticamente. El enlace nunca muestra tu nombre.",
    commissionLine: "Tu comisión: {pctY1}% de cada pago durante el primer año, y {pctAfter}% después mientras la familia siga con nosotros.",
    commissionExplain: "Por ejemplo, una familia que se une al plan Familias y se queda un año vale para ti más de {year1}. Y mientras esa familia siga suscrita, en Gadit seguimos pagándote una comisión sobre su suscripción, mes tras mes. No es un pago único, es un ingreso que continúa.",
    year1Est: "$60",
    dashboardNote: "Allí puedes ver los clics, los registros y las ganancias en tiempo real. No hace falta iniciar sesión, el panel es privado y solo para ti.",
    tipsHeader: "3 cosas que te ayudan a correr la voz",
    tip1: "Menciónalo donde los padres ya te escuchan. Un grupo de WhatsApp, una publicación, una conversación personal.",
    tip2: "El problema que todo padre conoce: un niño se topa con una palabra que no entiende y se rinde. Gadit le permite entenderla por su cuenta, en su idioma.",
    tip3: "Hay una forma gratuita de empezar, así que es fácil de recomendar sin ninguna barrera.",
    closing: "Cualquier pregunta, solo responde a este correo. El equipo y yo estamos aquí.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Fundador, Gadit",
  },
  pt: {
    subject: "Você entrou. Aqui está o seu link de parceiro Gadit 🤝",
    greeting: "Que bom ter você no Programa de Parceiros da Gadit 🤝",
    opening: "Aqui está tudo o que você precisa para começar. A Gadit é um dicionário inteligente e seguro para crianças em 30+ idiomas, com exemplos, imagens e um caderno pessoal que ajuda a criança a entender de verdade as palavras.",
    noteUnderLink: "Todo mundo que se cadastra e paga por ele é creditado a você automaticamente. O link nunca mostra o seu nome.",
    commissionLine: "Sua comissão: {pctY1}% de cada pagamento no primeiro ano, {pctAfter}% depois disso por todo o tempo que a família continuar.",
    commissionExplain: "Por exemplo, uma família que entra no plano Família e fica um ano vale mais de {year1} para você. E por todo o tempo que essa família continuar assinando, nós da Gadit seguimos pagando a você uma comissão sobre a assinatura dela, mês após mês. Não é um pagamento único, é uma renda que continua.",
    year1Est: "$60",
    dashboardNote: "Você acompanha cliques, cadastros e ganhos ali em tempo real. Sem precisar de login, o painel é privado só seu.",
    tipsHeader: "3 coisas que ajudam você a espalhar a palavra",
    tip1: "Fale sobre isso onde os pais já ouvem você. Um grupo de WhatsApp, uma publicação, uma conversa pessoal.",
    tip2: "A dor que todo pai e toda mãe conhece: a criança esbarra numa palavra que não entende e desiste. A Gadit deixa ela entender sozinha, no idioma dela.",
    tip3: "Há uma forma gratuita de começar, então é fácil recomendar sem nenhuma barreira.",
    closing: "Qualquer dúvida, é só responder a este e-mail. Eu e a equipe estamos aqui.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Fundador, Gadit",
  },
  fr: {
    subject: "C'est validé. Voici votre lien partenaire Gadit 🤝",
    greeting: "Ravis de vous compter dans le Programme Partenaires de Gadit 🤝",
    opening: "Voici tout ce qu'il vous faut pour commencer. Gadit est un dictionnaire intelligent et sûr pour les enfants, en 30+ langues, avec des exemples, des images et un carnet personnel qui aide l'enfant à vraiment comprendre les mots.",
    noteUnderLink: "Toute personne qui s'inscrit et paie via ce lien vous est attribuée automatiquement. Le lien n'affiche jamais votre nom.",
    commissionLine: "Votre commission : {pctY1} % de chaque paiement la première année, puis {pctAfter} % ensuite, aussi longtemps que la famille reste.",
    commissionExplain: "Par exemple, une famille qui souscrit au plan Familles et reste un an vous rapporte plus de {year1}. Et tant que cette famille reste abonnée, nous, chez Gadit, continuons à vous verser une commission sur son abonnement, mois après mois. Pas un paiement unique, un revenu qui continue.",
    year1Est: "55 €",
    dashboardNote: "Vous y voyez les clics, les inscriptions et les gains en temps réel. Aucune connexion requise, le tableau de bord n'est visible que par vous.",
    tipsHeader: "3 choses qui vous aident à faire passer le mot",
    tip1: "Parlez-en là où les parents vous écoutent déjà. Un groupe WhatsApp, une publication, une conversation personnelle.",
    tip2: "La difficulté que tout parent connaît : un enfant tombe sur un mot qu'il ne comprend pas et abandonne. Gadit lui permet de comprendre par lui-même, dans sa langue.",
    tip3: "Il existe une façon gratuite de commencer, c'est donc facile à recommander, sans aucune barrière.",
    closing: "Pour toute question, répondez simplement à cet e-mail. L'équipe et moi sommes là.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Fondateur, Gadit",
  },
  de: {
    subject: "Du bist dabei. Hier ist dein Gadit Partner-Link 🤝",
    greeting: "Schön, dass du im Gadit Partnerprogramm bist 🤝",
    opening: "Hier ist alles, was du für den Start brauchst. Gadit ist ein smartes, kindersicheres Wörterbuch in 30+ Sprachen, mit Beispielen, Bildern und einem persönlichen Notizbuch, das einem Kind hilft, Wörter wirklich zu verstehen.",
    noteUnderLink: "Jeder, der sich darüber anmeldet und bezahlt, wird dir automatisch gutgeschrieben. Der Link zeigt niemals deinen Namen.",
    commissionLine: "Deine Provision: {pctY1}% von jeder Zahlung im ersten Jahr, danach {pctAfter}%, solange die Familie bleibt.",
    commissionExplain: "Ein Beispiel: Eine Familie, die den Family-Plan abschließt und ein Jahr bleibt, ist für dich über {year1} wert. Und solange diese Familie ihr Abo behält, zahlen wir von Gadit dir weiterhin eine Provision auf ihr Abo, Monat für Monat. Keine einmalige Auszahlung, sondern Einkommen, das weiterläuft.",
    year1Est: "$60",
    dashboardNote: "Dort siehst du Klicks, Anmeldungen und Einnahmen in Echtzeit. Keine Anmeldung nötig, das Dashboard ist nur für dich sichtbar.",
    tipsHeader: "3 Dinge, die dir helfen, es weiterzuempfehlen",
    tip1: "Erwähne es dort, wo Eltern dir ohnehin zuhören. In einer WhatsApp-Gruppe, einem Beitrag, einem persönlichen Gespräch.",
    tip2: "Der Schmerz, den jedes Elternteil kennt: Ein Kind stößt auf ein Wort, das es nicht versteht, und gibt auf. Mit Gadit versteht es allein, in seiner Sprache.",
    tip3: "Es gibt einen kostenlosen Einstieg, deshalb lässt es sich ohne Hürde empfehlen.",
    closing: "Bei jeder Frage antworte einfach auf diese E-Mail. Das Team und ich sind für dich da.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Gründer, Gadit",
  },
  cs: {
    subject: "Jste v tom. Tady je váš partnerský odkaz Gadit 🤝",
    greeting: "Jsme rádi, že jste součástí Partnerského programu Gadit 🤝",
    opening: "Tady je všechno, co potřebujete k rozjezdu. Gadit je chytrý slovník bezpečný pro děti ve více než 30 jazycích, s příklady, obrázky a osobním sešitem, který dítěti pomáhá slovům opravdu porozumět.",
    noteUnderLink: "Každý, kdo se přes něj zaregistruje a zaplatí, se automaticky připíše vám. Odkaz nikdy neukazuje vaše jméno.",
    commissionLine: "Vaše provize: {pctY1} % z každé platby v prvním roce a {pctAfter} % poté po celou dobu, kdy rodina zůstane.",
    commissionExplain: "Například jedna rodina, která se připojí k plánu Family a zůstane rok, má pro vás hodnotu přes {year1}. A po celou dobu, kdy má tato rodina předplatné, vám my v Gaditu dál platíme provizi z jejího předplatného, měsíc po měsíci. Ne jednorázová výplata, ale příjem, který pokračuje.",
    year1Est: "$60",
    dashboardNote: "Uvidíte tam kliknutí, registrace a výdělky v reálném čase. Není potřeba se přihlašovat, přehled je soukromý jen pro vás.",
    tipsHeader: "3 věci, které vám pomohou šířit povědomí",
    tip1: "Zmiňte se tam, kde vás rodiče už poslouchají. Ve skupině na WhatsAppu, v příspěvku, v osobním rozhovoru.",
    tip2: "Bolest, kterou zná každý rodič: dítě narazí na slovo, kterému nerozumí, a vzdá to. Gadit mu umožní porozumět samostatně, v jeho jazyce.",
    tip3: "Existuje bezplatný způsob, jak začít, takže se dá snadno doporučit bez jakékoli překážky.",
    closing: "S jakýmkoli dotazem stačí odpovědět na tento e-mail. Já i tým jsme tu pro vás.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Zakladatel, Gadit",
  },
  sk: {
    subject: "Ste súčasťou. Tu je váš partnerský odkaz Gadit 🤝",
    greeting: "Sme radi, že ste v Partnerskom programe Gadit 🤝",
    opening: "Tu je všetko, čo potrebujete na začiatok. Gadit je inteligentný slovník bezpečný pre deti vo viac ako 30 jazykoch, s príkladmi, obrázkami a osobným zošitom, ktorý pomáha dieťaťu naozaj porozumieť slovám.",
    noteUnderLink: "Každý, kto sa cezeň zaregistruje a zaplatí, sa automaticky pripíše vám. Odkaz nikdy nezobrazuje vaše meno.",
    commissionLine: "Vaša provízia: {pctY1}% z každej platby v prvom roku a {pctAfter}% potom, kým rodina zostáva.",
    commissionExplain: "Napríklad jedna rodina, ktorá si predplatí plán Families a zostane rok, má pre vás hodnotu viac ako {year1}. A kým táto rodina zostáva predplatená, my v Gadit vám naďalej vyplácame províziu z jej predplatného, mesiac čo mesiac. Nie jednorazová výplata, ale príjem, ktorý pokračuje.",
    year1Est: "$60",
    dashboardNote: "Kliknutia, registrácie a zárobky tam vidíte v reálnom čase. Netreba sa prihlasovať, nástenka je súkromná len pre vás.",
    tipsHeader: "3 veci, ktoré vám pomôžu šíriť správu",
    tip1: "Spomeňte to tam, kde vás rodičia už počúvajú. WhatsAppová skupina, príspevok, osobný rozhovor.",
    tip2: "Bolesť, ktorú pozná každý rodič: dieťa narazí na slovo, ktorému nerozumie, a vzdá to. Gadit mu umožní porozumieť samostatne, vo vlastnom jazyku.",
    tip3: "Začať sa dá zadarmo, takže sa to dá ľahko odporučiť bez akejkoľvek prekážky.",
    closing: "S akoukoľvek otázkou stačí odpovedať na tento e-mail. Tím aj ja sme tu pre vás.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Zakladateľ, Gadit",
  },
  it: {
    subject: "Ci sei. Ecco il tuo link partner Gadit 🤝",
    greeting: "Che bello averti nel Programma Partner di Gadit 🤝",
    opening: "Ecco tutto ciò che ti serve per iniziare. Gadit è un dizionario intelligente e sicuro per i bambini in 30+ lingue, con esempi, immagini e un quaderno personale che aiuta il bambino a capire davvero le parole.",
    noteUnderLink: "Chiunque si iscriva e paghi tramite questo link viene attribuito a te in automatico. Il link non mostra mai il tuo nome.",
    commissionLine: "La tua commissione: {pctY1}% di ogni pagamento nel primo anno, {pctAfter}% in seguito per tutto il tempo in cui la famiglia resta.",
    commissionExplain: "Per esempio, una famiglia che sceglie il piano Family e resta un anno vale per te oltre {year1}. E finché quella famiglia mantiene l'abbonamento, noi di Gadit continuiamo a pagarti una commissione sul suo abbonamento, mese dopo mese. Non un pagamento una tantum, ma un reddito che continua.",
    year1Est: "$60",
    dashboardNote: "Lì puoi vedere clic, iscrizioni e guadagni in tempo reale. Non serve alcun accesso, la dashboard è privata e solo tua.",
    tipsHeader: "3 cose che ti aiutano a far girare la voce",
    tip1: "Parlane dove i genitori ti ascoltano già. Un gruppo WhatsApp, un post, una chiacchierata personale.",
    tip2: "Il problema che ogni genitore conosce: un bambino incontra una parola che non capisce e si arrende. Gadit gli permette di capirla da solo, nella sua lingua.",
    tip3: "C'è un modo gratuito per iniziare, quindi è facile da consigliare senza alcuna barriera.",
    closing: "Per qualsiasi domanda, rispondi pure a questa email. Io e il team siamo qui.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Fondatore, Gadit",
  },
  ja: {
    subject: "ご登録が完了しました。Gadit パートナーリンクはこちらです 🤝",
    greeting: "Gadit パートナープログラムへのご参加、誠にありがとうございます 🤝",
    opening: "始めるために必要なものをすべてご用意しました。Gadit は 30+ 言語に対応した、子どもにも安心してお使いいただける賢い辞書です。例文や画像、そして子どもが言葉を本当に理解できるように手助けする専用ノートが備わっています。",
    noteUnderLink: "このリンクを通じて登録し、お支払いされた方は、自動的にあなたの成果として記録されます。リンクにあなたの名前が表示されることはありません。",
    commissionLine: "あなたのコミッション、初年度は毎回のお支払いの {pctY1}%、それ以降はご家族が継続される限り {pctAfter}% です。",
    commissionExplain: "たとえば、Family プランに加入して 1 年間継続されたご家族 1 組は、あなたにとって {year1} 以上の価値があります。そしてそのご家族が購読を続けてくださる限り、私たち Gadit はそのサブスクリプションに対するコミッションを毎月お支払いし続けます。一度きりの支払いではなく、継続する収入です。",
    year1Est: "$60",
    dashboardNote: "そこではクリック数、登録数、収益をリアルタイムでご確認いただけます。ログインは不要で、ダッシュボードはあなただけの非公開のものです。",
    tipsHeader: "広めるのに役立つ 3 つのこと",
    tip1: "保護者の方がすでにあなたの声に耳を傾けている場所で紹介してください。WhatsApp グループ、投稿、個人的な会話など。",
    tip2: "どの保護者もよく知っている悩み、子どもが理解できない言葉にぶつかって、あきらめてしまうことです。Gadit なら、子どもが自分の言葉で、自分自身で理解できるようになります。",
    tip3: "無料で始められる方法があるので、ハードルなく気軽におすすめいただけます。",
    closing: "ご質問があれば、このメールにご返信ください。私とチームがお手伝いいたします。",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "創業者、Gadit",
  },
  hi: {
    subject: "आप शामिल हो गए। यह रहा आपका Gadit पार्टनर link 🤝",
    greeting: "Gadit Partner Program में आपका स्वागत है 🤝",
    opening: "शुरू करने के लिए जो कुछ आपको चाहिए, वह सब यहाँ है। Gadit 30+ भाषाओं में एक स्मार्ट, बच्चों के लिए सुरक्षित डिक्शनरी है, जिसमें उदाहरण, तस्वीरें और एक निजी नोटबुक है, जो बच्चे को शब्दों को सचमुच समझने में मदद करती है।",
    noteUnderLink: "जो भी इसके ज़रिए sign up करके भुगतान करता है, उसका श्रेय अपने आप आपको मिलता है। link में आपका नाम कभी नहीं दिखता।",
    commissionLine: "आपका कमीशन, पहले साल हर भुगतान का {pctY1}%, और उसके बाद {pctAfter}%, जब तक परिवार जुड़ा रहता है।",
    commissionExplain: "उदाहरण के लिए, एक परिवार जो Family plan लेता है और एक साल तक जुड़ा रहता है, वह आपके लिए {year1} से अधिक मूल्य का है। और जब तक वह परिवार सदस्यता में बना रहता है, हम Gadit में उनकी सदस्यता पर आपको महीने दर महीने कमीशन देते रहते हैं। यह एक बार का भुगतान नहीं, बल्कि ऐसी आय है जो चलती रहती है।",
    year1Est: "$60",
    dashboardNote: "वहाँ आप clicks, sign up और कमाई को real time में देख सकते हैं। किसी login की ज़रूरत नहीं, dashboard सिर्फ़ आपके लिए निजी है।",
    tipsHeader: "3 बातें जो प्रचार फैलाने में आपकी मदद करती हैं",
    tip1: "इसका ज़िक्र वहाँ करें जहाँ माता-पिता पहले से आपको सुनते हैं। कोई WhatsApp group, कोई पोस्ट, या कोई निजी बातचीत।",
    tip2: "वह तकलीफ़ जिसे हर माता-पिता जानते हैं, बच्चा किसी शब्द पर अटक जाता है जिसे वह समझ नहीं पाता और हार मान लेता है। Gadit उन्हें अपनी भाषा में, खुद से समझने देता है।",
    tip3: "शुरू करने का एक मुफ़्त तरीका है, इसलिए बिना किसी रुकावट के इसे सुझाना आसान है।",
    closing: "कोई भी सवाल हो, तो बस इस ईमेल का जवाब दें। मैं और पूरी टीम यहीं हैं।",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "संस्थापक, Gadit",
  },
  am: {
    subject: "ገብተሃል። ይኸውልህ የGadit አጋርነት ሊንክህ 🤝",
    greeting: "በGadit የአጋሮች መርሃ ግብር ውስጥ በመኖርህ ደስ ብሎናል 🤝",
    opening: "ለመጀመር የሚያስፈልግህ ሁሉ ይኸውልህ። Gadit በ30+ ቋንቋዎች ብልህና ለልጆች ደህንነቱ የተጠበቀ መዝገበ ቃላት ነው, ከምሳሌዎች, ስዕሎችና ልጅ ቃላትን በእውነት እንዲረዳ ከሚያግዝ የግል ማስታወሻ ደብተር ጋር።",
    noteUnderLink: "በእሱ በኩል የሚመዘገብና የሚከፍል ሁሉ በራስ ሰር ለአንተ ይመዘገባል። ሊንኩ ስምህን በጭራሽ አያሳይም።",
    commissionLine: "ኮሚሽንህ, በመጀመሪያው ዓመት ከእያንዳንዱ ክፍያ {pctY1}%, ከዚያ በኋላ ቤተሰቡ እስከቆየ ድረስ {pctAfter}%።",
    commissionExplain: "ለምሳሌ, የFamily እቅድን የተቀላቀለና አንድ ዓመት የሚቆይ አንድ ቤተሰብ ለአንተ ከ{year1} በላይ ዋጋ አለው። እናም ያ ቤተሰብ ተመዝግቦ እስከቆየ ድረስ, እኛ በGadit በደንበኝነት ምዝገባቸው ላይ ኮሚሽን መክፈላችንን እንቀጥላለን, ወር በወር። አንድ ጊዜ የሚከፈል ሳይሆን, የሚቀጥል ገቢ ነው።",
    year1Est: "$60",
    dashboardNote: "ጠቅታዎችን, ምዝገባዎችንና ገቢዎችን እዚያ በቅጽበት ማየት ትችላለህ። መግቢያ አያስፈልግም, ዳሽቦርዱ ለአንተ ብቻ የግል ነው።",
    tipsHeader: "ቃሉን ለማሰራጨት የሚያግዙህ 3 ነገሮች",
    tip1: "ወላጆች አስቀድመው በሚያዳምጡህበት ቦታ ጥቀሰው። የWhatsApp ቡድን, ልጥፍ, የግል ጭውውት።",
    tip2: "እያንዳንዱ ወላጅ የሚያውቀው ስቃይ, ልጅ የማይረዳውን ቃል ሲያገኝ ተስፋ ይቆርጣል። Gadit በራሳቸው, በቋንቋቸው እንዲረዱ ያስችላቸዋል።",
    tip3: "ለመጀመር ነጻ መንገድ አለ, ስለዚህ ያለ ምንም እንቅፋት ለመምከር ቀላል ነው።",
    closing: "ማንኛውም ጥያቄ ካለህ, ለዚህ ኢሜይል መልስ ስጥ ብቻ። እኔና ቡድኑ እዚህ ነን።",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "መስራች, Gadit",
  },
  uk: {
    subject: "Ви в команді. Ось ваше партнерське посилання Gadit 🤝",
    greeting: "Раді бачити вас у Партнерській програмі Gadit 🤝",
    opening: "Ось усе, що потрібно для старту. Gadit це розумний, безпечний для дітей словник 30+ мовами, з прикладами, зображеннями та особистим зошитом, який допомагає дитині по-справжньому зрозуміти слова.",
    noteUnderLink: "Кожен, хто реєструється й оплачує через нього, автоматично зараховується вам. Посилання ніколи не показує ваше ім'я.",
    commissionLine: "Ваша комісія: {pctY1}% з кожного платежу в перший рік, {pctAfter}% після цього, поки родина залишається з нами.",
    commissionExplain: "Наприклад, одна родина, яка підключає план Family і залишається на рік, коштує вам понад {year1}. І поки ця родина зберігає підписку, ми в Gadit продовжуємо платити вам комісію з її підписки, місяць за місяцем. Це не разова виплата, а дохід, який триває.",
    year1Est: "$60",
    dashboardNote: "Там ви в реальному часі бачите кліки, реєстрації та заробіток. Вхід не потрібен, панель доступна лише вам.",
    tipsHeader: "3 речі, які допоможуть розповісти про Gadit",
    tip1: "Згадайте там, де батьки вже вас слухають. Група WhatsApp, допис, особиста розмова.",
    tip2: "Біль, знайомий кожному з батьків: дитина натрапляє на слово, якого не розуміє, і здається. Gadit дає їй зрозуміти самостійно, її мовою.",
    tip3: "Є безкоштовний спосіб почати, тому рекомендувати легко, без жодного бар'єра.",
    closing: "Будь-яке питання просто дайте відповідь на цей лист. Я і вся команда тут.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Засновник, Gadit",
  },
  tr: {
    subject: "Aramızdasın. İşte Gadit ortak bağlantın 🤝",
    greeting: "Gadit Ortak Programı'nda olman harika 🤝",
    opening: "Başlamak için ihtiyacın olan her şey burada. Gadit, örnekler, görseller ve bir çocuğun kelimeleri gerçekten anlamasına yardımcı olan kişisel bir defterle, 30+ dilde akıllı ve çocuklar için güvenli bir sözlüktür.",
    noteUnderLink: "Bunun üzerinden kaydolup ödeme yapan herkes otomatik olarak sana yazılır. Bağlantı adını asla göstermez.",
    commissionLine: "Komisyonun: ilk yıl her ödemenin {pctY1}%'i, ardından aile kaldığı sürece {pctAfter}%.",
    commissionExplain: "Örneğin, Family planına katılıp bir yıl kalan bir aile senin için {year1} değerinden fazladır. Ve o aile aboneliğini sürdürdüğü sürece, biz Gadit olarak onun aboneliği üzerinden sana ay be ay komisyon ödemeye devam ederiz. Tek seferlik bir ödeme değil, süren bir gelir.",
    year1Est: "$60",
    dashboardNote: "Tıklamaları, kayıtları ve kazançları orada gerçek zamanlı görürsün. Giriş gerekmez, pano yalnızca sana özeldir.",
    tipsHeader: "Haberi yaymana yardımcı olan 3 şey",
    tip1: "Ebeveynlerin seni zaten dinlediği yerde bahset. Bir WhatsApp grubu, bir gönderi, kişisel bir sohbet.",
    tip2: "Her ebeveynin bildiği sıkıntı: çocuk anlamadığı bir kelimeye takılır ve vazgeçer. Gadit, kendi dilinde, kendi başına anlamasını sağlar.",
    tip3: "Başlamanın ücretsiz bir yolu var, bu yüzden hiçbir engel olmadan önermesi kolay.",
    closing: "Herhangi bir soru için bu e-postayı yanıtlaman yeterli. Ekip ve ben buradayız.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Kurucu, Gadit",
  },
  pl: {
    subject: "Jesteś z nami. Oto Twój link partnerski Gadit 🤝",
    greeting: "Cieszymy się, że jesteś w Programie Partnerskim Gadit 🤝",
    opening: "Oto wszystko, czego potrzebujesz na start. Gadit to inteligentny, bezpieczny dla dzieci słownik w 30+ językach, z przykładami, obrazkami i osobistym zeszytem, który pomaga dziecku naprawdę zrozumieć słowa.",
    noteUnderLink: "Każdy, kto zarejestruje się i zapłaci przez niego, jest automatycznie przypisywany Tobie. Link nigdy nie pokazuje Twojego imienia.",
    commissionLine: "Twoja prowizja: {pctY1}% z każdej płatności w pierwszym roku, a potem {pctAfter}% tak długo, jak rodzina zostaje.",
    commissionExplain: "Na przykład jedna rodzina, która dołącza do planu Family i zostaje rok, jest dla Ciebie warta ponad {year1}. I dopóki ta rodzina utrzymuje subskrypcję, my w Gadit nadal płacimy Ci prowizję od jej subskrypcji, miesiąc po miesiącu. To nie jednorazowa wypłata, lecz dochód, który trwa.",
    year1Est: "$60",
    dashboardNote: "Widzisz tam kliknięcia, rejestracje i zarobki w czasie rzeczywistym. Bez logowania, panel jest prywatny tylko dla Ciebie.",
    tipsHeader: "3 rzeczy, które pomogą Ci rozpowszechnić Gadit",
    tip1: "Wspomnij o tym tam, gdzie rodzice już Cię słuchają. Grupa na WhatsAppie, post, osobista rozmowa.",
    tip2: "Ból, który zna każdy rodzic: dziecko natrafia na słowo, którego nie rozumie, i się poddaje. Gadit pozwala mu zrozumieć samodzielnie, w jego języku.",
    tip3: "Jest darmowy sposób, by zacząć, więc łatwo polecić bez żadnej bariery.",
    closing: "W razie pytań po prostu odpowiedz na tego e-maila. Zespół i ja jesteśmy tutaj.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Założyciel, Gadit",
  },
  fa: {
    subject: "به جمع ما پیوستید. این هم لینک همکاری Gadit شما 🤝",
    greeting: "خوشحالیم که در برنامه همکاری Gadit هستید 🤝",
    opening: "هر آنچه برای شروع لازم دارید اینجاست. Gadit یک فرهنگ لغت هوشمند و امن برای کودکان به بیش از ۳۰ زبان است، همراه با مثال‌ها، تصاویر و یک دفترچه شخصی که به کودک کمک می‌کند واژه‌ها را واقعاً بفهمد.",
    noteUnderLink: "هر کسی که از طریق آن ثبت‌نام کند و پرداخت کند، به‌طور خودکار به نام شما ثبت می‌شود. این لینک هرگز نام شما را نشان نمی‌دهد.",
    commissionLine: "کمیسیون شما: {pctY1}% از هر پرداخت در سال اول، و پس از آن {pctAfter}% تا زمانی که خانواده با ما بماند.",
    commissionExplain: "برای مثال، یک خانواده که به طرح Family می‌پیوندد و یک سال می‌ماند، برای شما بیش از {year1} ارزش دارد. و تا زمانی که آن خانواده اشتراک خود را حفظ کند، ما در Gadit ماه به ماه کمیسیون اشتراکش را به شما پرداخت می‌کنیم. این یک پرداخت یک‌باره نیست، بلکه درآمدی است که ادامه دارد.",
    year1Est: "$60",
    dashboardNote: "آنجا می‌توانید کلیک‌ها، ثبت‌نام‌ها و درآمدها را به‌صورت زنده ببینید. نیازی به ورود نیست، داشبورد فقط برای خود شماست.",
    tipsHeader: "۳ کاری که به گسترش Gadit کمک می‌کند",
    tip1: "جایی که والدین از قبل به شما گوش می‌دهند از آن بگویید. یک گروه واتساپ، یک پست، یک گفت‌وگوی شخصی.",
    tip2: "دردی که هر پدر و مادری می‌شناسد: کودک به واژه‌ای برمی‌خورد که نمی‌فهمد و تسلیم می‌شود. Gadit به او اجازه می‌دهد خودش، به زبان خودش بفهمد.",
    tip3: "راهی رایگان برای شروع هست، پس پیشنهاد دادنش بدون هیچ مانعی آسان است.",
    closing: "هر سؤالی داشتید، کافی است به همین ایمیل پاسخ دهید. من و تیم اینجاییم.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "بنیان‌گذار، Gadit",
  },
  id: {
    subject: "Kamu bergabung. Ini link partner Gadit-mu 🤝",
    greeting: "Senang kamu ada di Program Partner Gadit 🤝",
    opening: "Inilah semua yang kamu butuhkan untuk mulai. Gadit adalah kamus cerdas dan aman untuk anak dalam 30+ bahasa, dengan contoh, gambar, dan buku catatan pribadi yang membantu anak benar-benar memahami kata.",
    noteUnderLink: "Setiap orang yang mendaftar dan membayar melalui link ini otomatis dikreditkan untukmu. Link tidak pernah menampilkan namamu.",
    commissionLine: "Komisimu: {pctY1}% dari setiap pembayaran pada tahun pertama, {pctAfter}% setelahnya selama keluarga itu bertahan.",
    commissionExplain: "Sebagai contoh, satu keluarga yang bergabung ke paket Family dan bertahan setahun bernilai lebih dari {year1} untukmu. Dan selama keluarga itu tetap berlangganan, kami di Gadit terus membayarmu komisi atas langganannya, bulan demi bulan. Bukan pembayaran sekali, melainkan penghasilan yang terus berlanjut.",
    year1Est: "$60",
    dashboardNote: "Di sana kamu bisa melihat klik, pendaftaran, dan penghasilan secara real time. Tanpa perlu login, dasbor itu privat hanya untukmu.",
    tipsHeader: "3 hal yang membantumu menyebarkan Gadit",
    tip1: "Sebutkan di tempat orang tua sudah mendengarkanmu. Grup WhatsApp, sebuah unggahan, obrolan pribadi.",
    tip2: "Kesulitan yang dikenal setiap orang tua: anak menemui kata yang tidak dipahaminya lalu menyerah. Gadit membuat mereka memahaminya sendiri, dalam bahasa mereka.",
    tip3: "Ada cara gratis untuk mulai, jadi mudah direkomendasikan tanpa hambatan.",
    closing: "Ada pertanyaan, cukup balas email ini. Saya dan tim ada di sini.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Pendiri, Gadit",
  },
  el: {
    subject: "Είσαι μέσα. Να ο σύνδεσμος συνεργάτη σου για το Gadit 🤝",
    greeting: "Χαιρόμαστε που είσαι στο Πρόγραμμα Συνεργατών του Gadit 🤝",
    opening: "Εδώ είναι όλα όσα χρειάζεσαι για να ξεκινήσεις. Το Gadit είναι ένα έξυπνο, ασφαλές για παιδιά λεξικό σε 30+ γλώσσες, με παραδείγματα, εικόνες και ένα προσωπικό σημειωματάριο που βοηθά το παιδί να καταλάβει πραγματικά τις λέξεις.",
    noteUnderLink: "Όποιος εγγράφεται και πληρώνει μέσω αυτού πιστώνεται αυτόματα σε εσένα. Ο σύνδεσμος δεν δείχνει ποτέ το όνομά σου.",
    commissionLine: "Η προμήθειά σου: {pctY1}% από κάθε πληρωμή τον πρώτο χρόνο, {pctAfter}% έπειτα για όσο η οικογένεια παραμένει.",
    commissionExplain: "Για παράδειγμα, μια οικογένεια που εγγράφεται στο πλάνο Family και μένει έναν χρόνο αξίζει για εσένα πάνω από {year1}. Και για όσο αυτή η οικογένεια διατηρεί τη συνδρομή της, εμείς στο Gadit συνεχίζουμε να σου πληρώνουμε προμήθεια από τη συνδρομή της, μήνα με τον μήνα. Δεν είναι εφάπαξ πληρωμή, αλλά εισόδημα που συνεχίζεται.",
    year1Est: "$60",
    dashboardNote: "Εκεί βλέπεις κλικ, εγγραφές και κέρδη σε πραγματικό χρόνο. Δεν χρειάζεται σύνδεση, ο πίνακας είναι ιδιωτικός μόνο για εσένα.",
    tipsHeader: "3 πράγματα που σε βοηθούν να το διαδώσεις",
    tip1: "Ανάφερέ το εκεί όπου οι γονείς ήδη σε ακούν. Μια ομάδα WhatsApp, μια ανάρτηση, μια προσωπική κουβέντα.",
    tip2: "Ο πόνος που ξέρει κάθε γονιός: το παιδί συναντά μια λέξη που δεν καταλαβαίνει και τα παρατάει. Το Gadit το αφήνει να καταλάβει μόνο του, στη γλώσσα του.",
    tip3: "Υπάρχει δωρεάν τρόπος να ξεκινήσεις, οπότε είναι εύκολο να το προτείνεις χωρίς κανένα εμπόδιο.",
    closing: "Για οποιαδήποτε ερώτηση, απλώς απάντησε σε αυτό το email. Η ομάδα κι εγώ είμαστε εδώ.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Ιδρυτής, Gadit",
  },
  zu: {
    subject: "Ungenile. Nawu isixhumanisi sakho sozakwethu se-Gadit 🤝",
    greeting: "Siyajabula ukukubona Ohlelweni Lozakwethu lwe-Gadit 🤝",
    opening: "Nakho konke okudingayo ukuze uqale. I-Gadit iyisichazamazwi esihlakaniphile, esiphephile ezinganeni ngezilimi ezingaphezu kuka-30, esinezibonelo, izithombe, kanye nencwadi yokubhalela eyakho eyodwa esiza ingane ukuthi iqonde amagama ngempela.",
    noteUnderLink: "Wonke umuntu obhalisayo futhi akhokhe ngaso ubalelwa kuwe ngokuzenzakalelayo. Isixhumanisi asilokothi sibonise igama lakho.",
    commissionLine: "Ikhomishani yakho: {pctY1}% yakho konke okukhokhwayo onyakeni wokuqala, {pctAfter}% ngemva kwalokho uma nje umndeni usalele.",
    commissionExplain: "Isibonelo, umndeni owodwa ojoyina uhlelo lwe-Family futhi uhlale unyaka ubiza ngaphezu kuka-{year1} kuwe. Futhi uma nje lowo mndeni uqhubeka nokubhalisa, thina e-Gadit siqhubeka nokukukhokhela ikhomishani ngokubhalisa kwawo, inyanga nenyanga. Akukhona ukukhokha kwakanye, kodwa imali engena eqhubekayo.",
    year1Est: "$60",
    dashboardNote: "Lapho ungabona ukuchofoza, ukubhalisa, kanye nenzuzo ngesikhathi sangempela. Akudingeki ukungena, ideshibhodi iyimfihlo yakho wedwa.",
    tipsHeader: "Izinto ezi-3 ezikusiza usabalalise izwi",
    tip1: "Khuluma ngayo lapho abazali sebekulalela khona. Iqembu le-WhatsApp, okuthunyelwe, ingxoxo yomuntu siqu.",
    tip2: "Ubuhlungu obaziwa yiwo wonke umzali: ingane ihlangana negama engaliqondi bese iyayeka. I-Gadit iyivumela ukuthi iqonde ngokwayo, ngolimi lwayo.",
    tip3: "Kunendlela yamahhala yokuqala, ngakho kulula ukuyincoma ngaphandle kwesithiyo.",
    closing: "Noma yimuphi umbuzo, phendula nje le-imeyili. Mina neqembu sikhona.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Umsunguli, Gadit",
  },
  xh: {
    subject: "Ungenile. Nantsi ilinki yakho yeqabane le-Gadit 🤝",
    greeting: "Kumnandi ukuba nawe kwiNkqubo yamaQabane e-Gadit 🤝",
    opening: "Nantsi yonke into oyifunayo ukuze uqalise. Gadit sisichazi-magama esikrelekrele nesikhuselekileyo kubantwana ngeelwimi ezingaphezu kwama-30, esinemizekelo, imifanekiso nencwadi yamagama yakho encedisa umntwana aqonde amagama ngokwenene.",
    noteUnderLink: "Wonke umntu obhalisayo ahlawule ngayo ubalelwa wena ngokuzenzekelayo. Ilinki ayiloze ibonise igama lakho.",
    commissionLine: "Ikhomishini yakho: {pctY1}% yayo yonke intlawulo kunyaka wokuqala, {pctAfter}% emva koko lo gama nje usapho luhleli.",
    commissionExplain: "Umzekelo, usapho olunye olujoyina isicwangciso se-Family luze luhlale unyaka luxabisa ngaphezu kwe-{year1} kuwe. Kwaye lo gama nje usapho lusabhalisile, thina e-Gadit siyaqhubeka sikuhlawula ikhomishini kumrhumo walo, inyanga emva kwenyanga. Ayisiyontlawulo yakanye, yingeniso eqhubekayo.",
    year1Est: "$60",
    dashboardNote: "Apho ungabona ukucofa, ukubhalisa nemivuzo ngoko nangoko. Akufuneki kungena, ibhodi yeyakho wedwa.",
    tipsHeader: "Izinto ezi-3 ezikunceda usasaze iindaba",
    tip1: "Yikhankanye apho abazali sele bekumamele khona. Kwiqela le-WhatsApp, kwisithuba, kwincoko yobuqu.",
    tip2: "Ubunzima obaziwa ngumzali wonke: umntwana udibana negama angaliqondiyo aze anikezele. Gadit imenza aqonde yedwa, ngolwimi lwakhe.",
    tip3: "Kukho indlela yasimahla yokuqalisa, ngoko kulula ukuyicebisa kungekho mqobo.",
    closing: "Nawuphi na umbuzo, phendula nje le imeyile. Iqela nam sikhona.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Umseki, Gadit",
  },
  nso: {
    subject: "O tsene. Linki ya gago ya molekane wa Gadit ke ye 🤝",
    greeting: "Re thabela go ba le wena Lenaneong la Balekane la Gadit 🤝",
    opening: "Tšohle tšeo o di nyakago go thoma di mo. Gadit ke pukuntšu ye bohlale, ye e bolokegilego bakeng sa bana, ka dipolelo tše 30+, ka mehlala, diswantšho le puku ya mantšu ya motho ka noši ye e thušago ngwana go kwešiša mantšu ka nnete.",
    noteUnderLink: "Motho yo mongwe le yo mongwe yo a ingwadišago gomme a lefa ka yona o balelwa go wena ka bowona. Linki ga e bontšhe leina la gago le gatee.",
    commissionLine: "Khomišene ya gago: {pctY1}% ya tefo ye nngwe le ye nngwe ngwageng wa mathomo, {pctAfter}% ka morago ga fao go fihla ge lapa le sa dula.",
    commissionExplain: "Mohlala, lapa le tee leo le tsenago lenaneong la Family gomme la dula ngwaga le go hweletša go feta {year1}. Gomme go fihla ge lapa leo le sa ngwadišitše, rena ba Gadit re tšwela pele re go lefa khomišene ya peeletšo ya lona, kgwedi ka morago ga kgwedi. E sego tefo ya gatee fela, ke letseno leo le tšwelago pele.",
    year1Est: "$60",
    dashboardNote: "O ka bona dikgotlo, go ingwadiša le dipoelo fao ka nako yeo di diregago. Ga go nyakege go tsena, letlakala la taolo ke la gago fela.",
    tipsHeader: "Dilo tše 3 tšeo di go thušago go phatlalatša taba",
    tip1: "E bolele moo batswadi ba šetšego ba go theeletša. Sehlopha sa WhatsApp, poso, poledišano ya motho ka noši.",
    tip2: "Bothata bjo motswadi yo mongwe le yo mongwe a bo tsebago: ngwana o kopana le lentšu leo a sa le kwešišego gomme o a lahla. Gadit e mo thuša go kwešiša a nnoši, ka polelo ya gagwe.",
    tip3: "Go na le tsela ya mahala ya go thoma, ka fao go bonolo go e šišinya go se na lepheko.",
    closing: "Ge o na le potšišo, araba imeile ye fela. Nna le sehlopha re gona.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Mothei, Gadit",
  },
  tn: {
    subject: "O tsene. Kgolagano ya gago ya molekane wa Gadit ke e 🤝",
    greeting: "Re itumetse go go amogela mo Lenaneong la Balekane la Gadit 🤝",
    opening: "Fa ke sengwe le sengwe se o se tlhokang go simolola. Gadit ke thanodi e e botlhale, e e babalesegileng mo baneng, ka dipuo di le 30+, e e nang le dikai, ditshwantsho le bukana ya gago e e thusang ngwana go tlhaloganya mafoko tota.",
    noteUnderLink: "Mongwe le mongwe yo o ikwadisang mme a duela ka yone o tsewa e le wa gago ka bo yone. Kgolagano ga e ke e bontsha leina la gago.",
    commissionLine: "Komishene ya gago: {pctY1}% ya tefo nngwe le nngwe mo ngwageng wa ntlha, {pctAfter}% morago ga foo fa fela lelapa le ntse le nna.",
    commissionExplain: "Ka sekai, lelapa le le lengwe le le tsenang mo leanong la Family mme la nna ngwaga le go tlisetsa go feta {year1}. Mme fa fela lelapa leo le ntse le ikwadisitse, rona kwa Gadit re tswelela go go duela komishene mo ikwadisong ya lone, kgwedi morago ga kgwedi. E seng tefo ya gangwe fela, ke letseno le le tswelelang.",
    year1Est: "$60",
    dashboardNote: "O ka bona ditobetso, go ikwadisa le dikuno koo ka nako ya nnete. Ga go tlhokege go tsena, lebota ke la gago fela.",
    tipsHeader: "Dilo di le 3 tse di go thusang go anamisa molaetsa",
    tip1: "E umake kwa batsadi ba setseng ba go reetsa teng. Setlhopha sa WhatsApp, molaetsa o o phasaladiwang, puisano ya poraefete.",
    tip2: "Botlhoko jo motsadi mongwe le mongwe a bo itseng: ngwana o kopana le lefoko le a sa le tlhaloganyeng mme a ineela. Gadit e mo letla go tlhaloganya a le esi, ka puo ya gagwe.",
    tip3: "Go na le tsela ya mahala ya go simolola, ka jalo go bonolo go e kgothaletsa go se na kgoreletso.",
    closing: "Fa o na le potso, araba imeile e fela. Rona le setlhopha re fano.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Mothei, Gadit",
  },
  st: {
    subject: "O kene. Lehokela la hao la molekane wa Gadit ke lena 🤝",
    greeting: "Re thabela ho o amohela Lenaneong la Balekane la Gadit 🤝",
    opening: "Tsohle tseo o di hlokang ho qala ke tsena. Gadit ke bukantswe e bohlale, e bolokehileng bakeng sa bana, ka dipuo tse fetang 30, e nang le mehlala, ditshwantsho le bukana ya hae e thusang ngwana ho utlwisisa mantswe ka nnete.",
    noteUnderLink: "Motho e mong le e mong ya ngodisang mme a lefa ka lona o balelwa wena ka bo yona. Lehokela ha le ke le bontsha lebitso la hao.",
    commissionLine: "Khomishene ya hao: {pctY1}% ya tefo e nngwe le e nngwe selemong sa pele, {pctAfter}% ka mora moo ha feela lelapa le ntse le dula.",
    commissionExplain: "Ka mohlala, lelapa le le leng le kenang moralong wa Family mme le dula selemo le lekana ho feta {year1} ho wena. Mme ha feela lelapa leo le ntse le ngodisitse, rona ba Gadit re tswela pele ho o lefa khomishene ka ngodiso ya lona, kgwedi ka mora kgwedi. Hase tefo ya hang feela, ke lekeno le tswelang pele.",
    year1Est: "$60",
    dashboardNote: "O ka bona ho tobetsa, dingodiso le moputso moo hang hang. Ha ho hlokahale ho kena, leqephe la taolo ke la hao feela.",
    tipsHeader: "Dintho tse 3 tse o thusang ho phatlalatsa taba",
    tip1: "E bue moo batswadi ba seng ba o mamela teng. Sehlopheng sa WhatsApp, posong, moqoqong wa lekunutu.",
    tip2: "Bohloko boo motswadi e mong le e mong a bo tsebang: ngwana o kopana le lentswe leo a sa le utlwisiseng mme o a nyahama. Gadit e mo thusa ho utlwisisa a le mong, ka puo ya hae.",
    tip3: "Ho na le tsela ya mahala ya ho qala, kahoo ho bonolo ho e kgothaletsa ntle le tshitiso.",
    closing: "Potso efe kapa efe, araba imeile ena feela. Nna le sehlopha re teng.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Mothehi, Gadit",
  },
  ts: {
    subject: "Mi nghenile. Hi leyi linki ya n'wina ya mutirhisani wa Gadit 🤝",
    greeting: "Hi tsaka ku va na n'wina eka Nongonoko wa Vatirhisani wa Gadit 🤝",
    opening: "Hi leswi hinkwaswo leswi mi swi lavaka leswaku mi sungula. Gadit i dikixinari ya vutlhari leyi hlayisekeke eka vana hi tindzimi ta 30+, yi ri na swikombiso, swifaniso na buku ya marito ya munhu hi yexe leyi pfunaka n'wana ku twisisa marito hakunene.",
    noteUnderLink: "Un'wana na un'wana loyi a tsarisaka a hakela ha yona u hlayeriwa n'wina hi ku tiendlela. Linki a yi tshuki yi kombisa vito ra n'wina.",
    commissionLine: "Khomixini ya n'wina: {pctY1}% ya ku hakela kun'wana na kun'wana hi lembe ro sungula, {pctAfter}% endzhaku ka sweswo loko ndyangu wa ha ri kona.",
    commissionExplain: "Xikombiso, ndyangu wun'we lowu ngenaka eka pulani ya Family wu tshama lembe wu ringana ku tlula {year1} eka n'wina. Naswona loko ndyangu wolowo wa ha tsarisile, hina va Gadit hi ya emahlweni hi mi hakela khomixini eka mbhaliso wa wona, n'hweti endzhaku ka n'hweti. A hi ku hakeriwa kan'we ntsena, i mali leyi yaka emahlweni.",
    year1Est: "$60",
    dashboardNote: "Mi nga vona ku thinta, ku tsarisa na mali leyi mi yi kumaka kwalaho hi nkarhi wa xiviri. A ku laveki ku nghena, dashibodo i ya n'wina ntsena.",
    tipsHeader: "Swilo swinharhu leswi mi pfunaka ku hangalasa mahungu",
    tip1: "Yi boxeni laha vatswari va se va mi yingisaka kona. Ntlawa wa WhatsApp, poso, bulo ra munhu hi yexe.",
    tip2: "Xiphiqo lexi mutswari un'wana na un'wana a xi tivaka: n'wana u hlangana na rito leri a nga ri twisisiki kutani a hela matimba. Gadit yi n'wi pfuna ku twisisa a ri yexe, hi ririmi ra yena.",
    tip3: "Ku na ndlela ya mahala yo sungula, hikwalaho swa olova ku yi bumabumela handle ka xihingakanyo.",
    closing: "Xivutiso xin'wana na xin'wana, hlamulani imeyili leyi ntsena. Ntlawa na mina hi kona.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Musunguri, Gadit",
  },
  ss: {
    subject: "Sewungenile. Naku lilinki lakho lemlingani we-Gadit 🤝",
    greeting: "Kuhle kakhulu kuba nawe eLuhlelweni Lwebalingani be-Gadit 🤝",
    opening: "Naku konkhe lokudzingako kute ucale. Gadit isichazamagama lesihlakaniphile, lesiphephile kubantfwana ngetilwimi letingetulu kwa-30, lesinetibonelo, titfombe nencwadzi yemagama lesita umntfwana kutsi acondze emagama ngempela.",
    noteUnderLink: "Wonkhe umuntfu lobhalisa futsi akhokhe ngalo ubalelwa wena ngekwako. Lilinki alilikhombisi libito lakho.",
    commissionLine: "Ikhomishini yakho: {pctY1}% wayo yonkhe inkhokhelo emnyakeni wekucala, {pctAfter}% ngemuva kwaloko uma nje umndeni usahlala.",
    commissionExplain: "Sibonelo, umndeni munye lojoyina lihlelo le-Family futsi uhlale umnyaka ubalulekile kuwe ngetulu kwa-{year1}. Futsi uma nje lowo mndeni usabhalisile, tsine ku-Gadit sichubeka sikukhokhela ikhomishini ekubhaliseni kwawo, inyanga ngemuva kwenyanga. Akusiyo inkhokhelo yinye nje, yimali lechubekako.",
    year1Est: "$60",
    dashboardNote: "Lapho ungabona kucindzetelwa, kubhalisa nenzuzo khona lapho. Akudzingeki kungena, libhodi ngelakho wedvwa.",
    tipsHeader: "Tintfo leti-3 letikusita usakate lendzaba",
    tip1: "Kukhulume lapho batali sebavele bakulalela khona. Licembu le-WhatsApp, kuposta, ingcoco yemuntfu ngamunye.",
    tip2: "Inkinga wonkhe umtali layatiko: umntfwana uhlangana neligama langalicondzi bese uyaphela emandla. Gadit imvumela kutsi acondze ayedvwa, ngelulwimi lwakhe.",
    tip3: "Kunendlela yamahhala yekucala, ngako kulula kuyincoma ngaphandle kwesivimbelo.",
    closing: "Nobe ngumuphi umbuto, phendvula nje lemeyili. Licembu lilapha.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Umsunguli, Gadit",
  },
  ve: {
    subject: "No dzhena. Hevhu ndi vhukwamani haṋu ha mushumisani wa Gadit 🤝",
    greeting: "Ri takala u vha naṋi kha Mbekanyamushumo ya Vhashumisani ya Gadit 🤝",
    opening: "Hezwi ndi zwoṱhe zwine na zwi ṱoḓa uri ni thome. Gadit ndi bugu ya maipfi ya vhuṱali, yo tsireledzeaho kha vhana nga nyambo dza 30+, i na tsumbo, zwifanyiso na bugu ya muṋe ine ya thusa ṅwana u pfesesa maipfi vhukuma.",
    noteUnderLink: "Muthu muṅwe na muṅwe ane a ḓiṅwalisa a badela nga vhukwamani uhu u ṋewa inwi nga u ḓiitela. Vhukwamani a vhu sumbedzi dzina ḽaṋu.",
    commissionLine: "Khomishini yaṋu: {pctY1}% ya mbadelo iṅwe na iṅwe kha ṅwaha wa u thoma, {pctAfter}% nga murahu tshifhinga tshoṱhe tshine muṱa wa dzula.",
    commissionExplain: "Tsumbo, muṱa muthihi une wa dzhena kha pulane ya Family nahone wa dzula ṅwaha u ni ṋea u fhira {year1}. Nahone tshifhinga tshoṱhe tshine muṱa uyo wa dzula wo ḓiṅwalisa, riṋe ra Gadit ri bvela phanḓa ri tshi ni badela khomishini kha ṅwaliso wawo, ṅwedzi nga ṅwedzi. A si mbadelo ya luthihi, ndi mbuelo ine ya bvela phanḓa.",
    year1Est: "$60",
    dashboardNote: "Ni nga vhona u kwama, u ḓiṅwalisa na mbuelo henefho zwi tshi khou itea. A hu ṱoḓei u dzhena, tshikirini ndi tsha tshiphiri tshaṋu.",
    tipsHeader: "Zwithu zwiraru zwine zwa ni thusa u phaḓaladza mafhungo",
    tip1: "Zwi ambeni hune vhabebi vha ni thetshelesa hone. Tshigwada tsha WhatsApp, phosiṱi, nyambedzano ya muthu.",
    tip2: "Vhuṱungu vhune mubebi muṅwe na muṅwe a vhu ḓivha: ṅwana u ṱangana na ipfi ḽine a sa ḽi pfesese a litsha. Gadit i vha thusa u pfesesa vhone vhaṋe, nga luambo lwavho.",
    tip3: "Hu na nḓila ya mahala ya u thoma, ngauralo zwi a leluwa u themendela hu si na tshithivheli.",
    closing: "Mbudziso iṅwe na iṅwe, fhindulani imeiḽi iyi. Nṋe na tshigwada ri hone.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Muthomi, Gadit",
  },
  nr: {
    subject: "Ungenile. Nansi ilinki yakho yomlingani we-Gadit 🤝",
    greeting: "Kuhle ukuba nawe eHlelweni Lwabalingani be-Gadit 🤝",
    opening: "Nakhu koke okutlhogako bona uthome. I-Gadit sisihlathululimezwi esihlakaniphileko nesiphephileko kubantwana ngamalimi angaphezu kwa-30, sinezibonelo, izithombe nebhuku lamezwi lomuntu ngamunye elisiza umntwana bona azwisise amezwi ngamambala.",
    noteUnderLink: "Woke umuntu obhalisako begodu abhadele ngayo ubalelwa kuwe ngokuzenzakalela. Ilinki ayikhe yatjengisa ibizo lakho.",
    commissionLine: "Ikhomitjhini yakho: {pctY1}% yembhadelo ngayinye emnyakeni wokuthoma, {pctAfter}% ngemva kwalokho isikhathi soke umndeni usahlala.",
    commissionExplain: "Isibonelo, umndeni munye ojoyina ihlelo le-Family begodu uhlale umnyaka ufanele ngaphezu kwa-{year1} kuwe. Begodu isikhathi soke umndeni loyo usabhalisile, thina e-Gadit siragela phambili sikubhadela ikhomitjhini ekubhaliseleni kwawo, inyanga ngenyanga. Ayisiyo mbhadelo wakanye kwaphela, yimali eragela phambili.",
    year1Est: "$60",
    dashboardNote: "Ungabona ukuqhwarhaza, ukubhalisa nenzuzo lapho ngesikhathi sinye. Akutlhogeki ukungena, ideshibhodi ngeyakho kwaphela.",
    tipsHeader: "Izinto ezi-3 ezikusiza ukusabalalisa ilizwi",
    tip1: "Kutjho lapho ababelethi sele bakulalela khona. Esiqhemeni se-WhatsApp, ethunyelweni, ekukhulumisaneni komuntu ngamunye.",
    tip2: "Ubuhlungu woke umbelethi abaziko: umntwana uhlangana nelizwi angalizwisisiko bese ayayeka. I-Gadit imsiza bona azwisise yedwa, ngelimi lakhe.",
    tip3: "Kunendlela yamahala yokuthoma, ngalokho kulula ukuyincoma kungekho okuvimbako.",
    closing: "Nanyana ngimuphi umbuzo, phendula i-imeyili le nje. Mina nethimba sikhona.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Umsunguli, Gadit",
  },
  vi: {
    subject: "Bạn đã tham gia. Đây là liên kết đối tác Gadit của bạn 🤝",
    greeting: "Thật vui khi có bạn trong Chương trình Đối tác Gadit 🤝",
    opening: "Đây là mọi thứ bạn cần để bắt đầu. Gadit là cuốn từ điển thông minh, an toàn cho trẻ em với hơn 30 ngôn ngữ, có ví dụ, hình ảnh và sổ tay cá nhân giúp trẻ thật sự hiểu từ ngữ.",
    noteUnderLink: "Mọi người đăng ký và thanh toán qua liên kết này đều tự động được ghi nhận cho bạn. Liên kết không bao giờ hiển thị tên của bạn.",
    commissionLine: "Hoa hồng của bạn: {pctY1}% mỗi khoản thanh toán trong năm đầu, sau đó {pctAfter}% chừng nào gia đình còn ở lại.",
    commissionExplain: "Ví dụ, một gia đình tham gia gói Family và ở lại một năm mang lại cho bạn hơn {year1}. Và chừng nào gia đình đó còn đăng ký, chúng tôi tại Gadit tiếp tục trả hoa hồng cho bạn từ gói của họ, tháng này qua tháng khác. Không phải khoản trả một lần, mà là thu nhập tiếp diễn.",
    year1Est: "$60",
    dashboardNote: "Tại đó bạn xem được lượt nhấp, lượt đăng ký và thu nhập theo thời gian thực. Không cần đăng nhập, bảng điều khiển là riêng tư của bạn.",
    tipsHeader: "3 điều giúp bạn lan tỏa",
    tip1: "Nhắc đến Gadit ở nơi phụ huynh vốn đã lắng nghe bạn. Một nhóm WhatsApp, một bài đăng, một cuộc trò chuyện riêng.",
    tip2: "Nỗi lo mà phụ huynh nào cũng biết: trẻ gặp một từ không hiểu và bỏ cuộc. Gadit giúp trẻ tự hiểu, bằng ngôn ngữ của mình.",
    tip3: "Có cách bắt đầu miễn phí, nên rất dễ giới thiệu mà không có rào cản nào.",
    closing: "Có câu hỏi gì, bạn chỉ cần trả lời email này. Đội ngũ của chúng tôi luôn ở đây.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Nhà sáng lập, Gadit",
  },
  fil: {
    subject: "Kasali ka na. Narito ang Gadit partner link mo 🤝",
    greeting: "Masaya kaming kasama ka sa Gadit Partner Program 🤝",
    opening: "Narito ang lahat ng kailangan mo para magsimula. Ang Gadit ay isang matalino at ligtas na diksiyonaryo para sa mga bata sa 30+ na wika, may mga halimbawa, larawan at personal na notebook na tumutulong sa bata na talagang maunawaan ang mga salita.",
    noteUnderLink: "Lahat ng mag-sign up at magbayad dito ay awtomatikong maikukredito sa iyo. Hindi kailanman ipinapakita ng link ang pangalan mo.",
    commissionLine: "Ang komisyon mo: {pctY1}% ng bawat bayad sa unang taon, {pctAfter}% pagkatapos habang nananatili ang pamilya.",
    commissionExplain: "Halimbawa, ang isang pamilyang sumali sa Family plan at nanatili nang isang taon ay may halagang higit sa {year1} para sa iyo. At habang naka-subscribe ang pamilyang iyon, patuloy ka naming binabayaran sa Gadit ng komisyon mula sa subscription nila, buwan-buwan. Hindi isang beses na bayad, kundi kitang nagpapatuloy.",
    year1Est: "$60",
    dashboardNote: "Makikita mo roon ang mga click, sign-up at kita nang real time. Hindi kailangang mag-log in, pribado sa iyo ang dashboard.",
    tipsHeader: "3 bagay na tutulong sa iyong ikalat ito",
    tip1: "Banggitin ito kung saan nakikinig na sa iyo ang mga magulang. Isang WhatsApp group, isang post, isang personal na usapan.",
    tip2: "Ang problemang alam ng bawat magulang: nakakita ang bata ng salitang hindi niya maintindihan at sumuko. Tinutulungan siya ng Gadit na umunawa nang mag-isa, sa sarili niyang wika.",
    tip3: "May libreng paraan para magsimula, kaya madali itong irekomenda nang walang hadlang.",
    closing: "Kung may tanong, sagutin lang ang email na ito. Narito ang aming team para sa iyo.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Founder, Gadit",
  },
  af: {
    subject: "Jy is in. Hier is jou Gadit-vennootskakel 🤝",
    greeting: "Wonderlik om jou in die Gadit Vennootprogram te hê 🤝",
    opening: "Hier is alles wat jy nodig het om te begin. Gadit is 'n slim, kindveilige woordeboek in 30+ tale, met voorbeelde, prente en 'n persoonlike notaboek wat 'n kind help om woorde werklik te verstaan.",
    noteUnderLink: "Elkeen wat daardeur inteken en betaal, word outomaties aan jou toegeskryf. Die skakel wys nooit jou naam nie.",
    commissionLine: "Jou kommissie: {pctY1}% van elke betaling in die eerste jaar, daarna {pctAfter}% solank die gesin bly.",
    commissionExplain: "Byvoorbeeld, een gesin wat by die Family-plan aansluit en 'n jaar bly, is meer as {year1} vir jou werd. En solank daardie gesin ingeteken bly, betaal ons by Gadit jou steeds kommissie op hul intekening, maand na maand. Nie 'n eenmalige uitbetaling nie, maar inkomste wat aanhou.",
    year1Est: "$60",
    dashboardNote: "Jy kan daar klikke, intekeninge en verdienste intyds sien. Geen aanmelding nodig nie, die paneelbord is privaat vir jou.",
    tipsHeader: "3 dinge wat jou help om die woord te versprei",
    tip1: "Noem dit waar ouers reeds na jou luister. 'n WhatsApp-groep, 'n plasing, 'n persoonlike gesprek.",
    tip2: "Die pyn wat elke ouer ken: 'n kind kry 'n woord wat hy of sy nie verstaan nie en gee op. Gadit laat die kind self verstaan, in hul eie taal.",
    tip3: "Daar is 'n gratis manier om te begin, so dit is maklik om sonder enige hindernis aan te beveel.",
    closing: "Enige vraag, antwoord net op hierdie e-pos. Ons span is hier vir jou.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Stigter, Gadit",
  },
  sw: {
    subject: "Umejiunga. Hiki hapa kiungo chako cha mshirika wa Gadit 🤝",
    greeting: "Tunafurahi kuwa nawe katika Mpango wa Washirika wa Gadit 🤝",
    opening: "Hapa kuna kila kitu unachohitaji ili kuanza. Gadit ni kamusi mahiri na salama kwa watoto katika lugha 30+, yenye mifano, picha na daftari binafsi linalomsaidia mtoto kuelewa maneno kwa kweli.",
    noteUnderLink: "Kila anayejisajili na kulipa kupitia kiungo hiki anahesabiwa kwako moja kwa moja. Kiungo hakionyeshi jina lako kamwe.",
    commissionLine: "Kamisheni yako: {pctY1}% ya kila malipo katika mwaka wa kwanza, kisha {pctAfter}% kwa muda wote familia inapobaki.",
    commissionExplain: "Kwa mfano, familia moja inayojiunga na mpango wa Family na kubaki mwaka mmoja ina thamani ya zaidi ya {year1} kwako. Na kwa muda wote familia hiyo inapoendelea na usajili, sisi wa Gadit tunaendelea kukulipa kamisheni kwa usajili wao, mwezi baada ya mwezi. Si malipo ya mara moja, bali mapato yanayoendelea.",
    year1Est: "$60",
    dashboardNote: "Huko unaweza kuona mibofyo, usajili na mapato kwa wakati halisi. Hakuna haja ya kuingia, dashibodi ni yako binafsi.",
    tipsHeader: "Mambo 3 yanayokusaidia kueneza habari",
    tip1: "Litaje mahali ambapo wazazi tayari wanakusikiliza. Kikundi cha WhatsApp, chapisho, mazungumzo ya ana kwa ana.",
    tip2: "Tatizo analolijua kila mzazi: mtoto anakutana na neno asiloelewa na kukata tamaa. Gadit inamwezesha kuelewa mwenyewe, kwa lugha yake.",
    tip3: "Kuna njia ya bure ya kuanza, kwa hiyo ni rahisi kupendekeza bila kizuizi chochote.",
    closing: "Swali lolote, jibu tu barua pepe hii. Timu yetu iko hapa kwa ajili yako.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Mwanzilishi, Gadit",
  },
  "zh-CN": {
    subject: "加入成功，这是你的 Gadit 合作伙伴链接 🤝",
    greeting: "欢迎加入 Gadit 合作伙伴计划 🤝",
    opening: "开始所需的一切都在这里。Gadit 是一款聪明、对孩子安全的词典，支持 30+ 种语言，配有例句、图片和个人单词本，帮助孩子真正理解每个词。",
    noteUnderLink: "每位通过它注册并付费的人都会自动记在你名下。链接中永远不会显示你的名字。",
    commissionLine: "你的佣金：第一年每笔付款的 {pctY1}%，之后只要这个家庭继续订阅，就是 {pctAfter}%。",
    commissionExplain: "例如，一个加入 Family 方案并留存一年的家庭，能为你带来超过 {year1} 的收益。只要这个家庭继续订阅，我们 Gadit 就会每个月持续为他们的订阅向你支付佣金。这不是一次性报酬，而是持续的收入。",
    year1Est: "$60",
    dashboardNote: "你可以在那里实时查看点击、注册和收益。无需登录，控制台仅你本人可见。",
    tipsHeader: "帮你传播的 3 个方法",
    tip1: "在家长已经信任你的地方提起它。一个 WhatsApp 群、一篇帖子、一次私下聊天。",
    tip2: "每位家长都熟悉的痛点：孩子遇到一个不懂的词，就放弃了。Gadit 让孩子用自己的语言，自己读懂。",
    tip3: "可以免费开始，所以推荐起来毫无门槛。",
    closing: "有任何问题，直接回复这封邮件即可。我们的团队随时在这里。",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Gadit 创始人",
  },
  "zh-TW": {
    subject: "加入成功，這是你的 Gadit 合作夥伴連結 🤝",
    greeting: "歡迎加入 Gadit 合作夥伴計畫 🤝",
    opening: "開始所需的一切都在這裡。Gadit 是一款聰明、對孩子安全的字典，支援 30+ 種語言，附有例句、圖片和個人單字本，幫助孩子真正理解每個詞。",
    noteUnderLink: "每位透過它註冊並付費的人都會自動記在你名下。連結中永遠不會顯示你的名字。",
    commissionLine: "你的佣金：第一年每筆付款的 {pctY1}%，之後只要這個家庭繼續訂閱，就是 {pctAfter}%。",
    commissionExplain: "例如，一個加入 Family 方案並留下一年的家庭，能為你帶來超過 {year1} 的收益。只要這個家庭繼續訂閱，我們 Gadit 就會每個月持續為他們的訂閱向你支付佣金。這不是一次性報酬，而是持續的收入。",
    year1Est: "$60",
    dashboardNote: "你可以在那裡即時查看點擊、註冊和收益。無需登入，控制台僅限你本人查看。",
    tipsHeader: "幫你推廣的 3 個方法",
    tip1: "在家長已經信任你的地方提起它。一個 WhatsApp 群組、一篇貼文、一次私下聊天。",
    tip2: "每位家長都熟悉的痛點：孩子遇到一個看不懂的詞，就放棄了。Gadit 讓孩子用自己的語言，自己讀懂。",
    tip3: "可以免費開始，所以推薦起來毫無門檻。",
    closing: "有任何問題，直接回覆這封郵件即可。我們的團隊隨時都在。",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Gadit 創辦人",
  },
  ko: {
    subject: "가입이 완료되었습니다. Gadit 파트너 링크를 보내드립니다 🤝",
    greeting: "Gadit 파트너 프로그램에 함께해 주셔서 반갑습니다 🤝",
    opening: "시작에 필요한 모든 것을 준비했습니다. Gadit은 30개 이상의 언어를 지원하는 똑똑하고 어린이에게 안전한 사전으로, 예문과 그림, 그리고 아이가 단어를 제대로 이해하도록 돕는 개인 단어장이 있습니다.",
    noteUnderLink: "이 링크로 가입하고 결제한 모든 분은 자동으로 내 실적으로 인정됩니다. 링크에는 이름이 절대 표시되지 않습니다.",
    commissionLine: "수수료: 첫해에는 모든 결제의 {pctY1}%, 이후에는 가족이 구독을 유지하는 동안 {pctAfter}%입니다.",
    commissionExplain: "예를 들어 Family 요금제에 가입해 1년 동안 이용한 한 가족은 {year1} 이상의 수익이 됩니다. 그리고 그 가족이 구독을 유지하는 한, 저희 Gadit은 매달 해당 구독에 대한 수수료를 계속 지급합니다. 한 번으로 끝나는 보상이 아니라 계속 이어지는 수입입니다.",
    year1Est: "$60",
    dashboardNote: "그곳에서 클릭, 가입, 수익을 실시간으로 확인할 수 있습니다. 로그인할 필요 없으며, 대시보드는 본인만 볼 수 있습니다.",
    tipsHeader: "널리 알리는 데 도움이 되는 3가지",
    tip1: "부모님들이 이미 귀 기울이는 곳에서 소개해 주세요. WhatsApp 그룹, 게시물, 개인적인 대화 등.",
    tip2: "모든 부모가 아는 고민, 아이가 모르는 단어를 만나면 포기해 버리는 것. Gadit은 아이가 자기 언어로 스스로 이해하도록 돕습니다.",
    tip3: "무료로 시작하는 방법이 있어서 부담 없이 추천하기 쉽습니다.",
    closing: "궁금한 점이 있으면 이 이메일에 회신만 해 주세요. 저희 팀이 언제나 함께합니다.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Gadit 창립자",
  },
  th: {
    subject: "เข้าร่วมเรียบร้อย นี่คือลิงก์พาร์ทเนอร์ Gadit ของคุณ 🤝",
    greeting: "ยินดีต้อนรับสู่โปรแกรมพาร์ทเนอร์ Gadit 🤝",
    opening: "นี่คือทุกอย่างที่คุณต้องใช้เพื่อเริ่มต้น Gadit คือพจนานุกรมอัจฉริยะที่ปลอดภัยสำหรับเด็กใน 30+ ภาษา พร้อมตัวอย่าง รูปภาพ และสมุดคำศัพท์ส่วนตัวที่ช่วยให้เด็กเข้าใจคำศัพท์ได้อย่างแท้จริง",
    noteUnderLink: "ทุกคนที่สมัครและชำระเงินผ่านลิงก์นี้จะถูกนับเป็นของคุณโดยอัตโนมัติ ลิงก์จะไม่แสดงชื่อของคุณเลย",
    commissionLine: "ค่าคอมมิชชันของคุณ: {pctY1}% ของทุกการชำระเงินในปีแรก จากนั้น {pctAfter}% ตราบเท่าที่ครอบครัวยังเป็นสมาชิก",
    commissionExplain: "ตัวอย่างเช่น ครอบครัวหนึ่งที่สมัครแพ็กเกจ Family และอยู่ครบหนึ่งปี มีค่าสำหรับคุณมากกว่า {year1} และตราบเท่าที่ครอบครัวนั้นยังเป็นสมาชิก เราที่ Gadit จะจ่ายค่าคอมมิชชันจากการสมัครสมาชิกของพวกเขาให้คุณต่อไปทุกเดือน ไม่ใช่การจ่ายครั้งเดียว แต่เป็นรายได้ที่ต่อเนื่อง",
    year1Est: "$60",
    dashboardNote: "คุณดูคลิก การสมัคร และรายได้ได้แบบเรียลไทม์ ไม่ต้องล็อกอิน แดชบอร์ดเป็นของคุณเท่านั้น",
    tipsHeader: "3 สิ่งที่ช่วยให้คุณบอกต่อได้",
    tip1: "พูดถึงในที่ที่พ่อแม่รับฟังคุณอยู่แล้ว เช่น กลุ่ม WhatsApp โพสต์ หรือการคุยส่วนตัว",
    tip2: "ปัญหาที่พ่อแม่ทุกคนรู้ดี คือเด็กเจอคำที่ไม่เข้าใจแล้วก็ถอดใจ Gadit ช่วยให้เด็กเข้าใจได้ด้วยตัวเอง ในภาษาของตัวเอง",
    tip3: "มีวิธีเริ่มต้นฟรี จึงแนะนำได้ง่ายโดยไม่มีอุปสรรค",
    closing: "มีคำถามใดๆ ตอบกลับอีเมลนี้ได้เลย ทีมของเราพร้อมช่วยเหลือเสมอ",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "ผู้ก่อตั้ง Gadit",
  },
  bn: {
    subject: "আপনি যুক্ত হয়েছেন। এই যে আপনার Gadit পার্টনার লিংক 🤝",
    greeting: "Gadit পার্টনার প্রোগ্রামে আপনাকে পেয়ে আমরা আনন্দিত 🤝",
    opening: "শুরু করতে যা যা দরকার, সব এখানে। Gadit হলো 30+ ভাষায় একটি স্মার্ট, শিশুদের জন্য নিরাপদ অভিধান, উদাহরণ, ছবি আর একটি ব্যক্তিগত নোটবুকসহ, যা শিশুকে শব্দ সত্যিই বুঝতে সাহায্য করে।",
    noteUnderLink: "এর মাধ্যমে যে-ই সাইন আপ করে পেমেন্ট করেন, তা স্বয়ংক্রিয়ভাবে আপনার নামে গণ্য হয়। লিংকে কখনো আপনার নাম দেখায় না।",
    commissionLine: "আপনার কমিশন: প্রথম বছরে প্রতিটি পেমেন্টের {pctY1}%, এরপর পরিবারটি যতদিন থাকে ততদিন {pctAfter}%।",
    commissionExplain: "যেমন, Family প্ল্যানে যোগ দিয়ে এক বছর থাকা একটি পরিবার আপনার জন্য {year1}-এর বেশি মূল্যবান। আর সেই পরিবার যতদিন সাবস্ক্রাইব করা থাকে, আমরা Gadit থেকে তাদের সাবস্ক্রিপশনের ওপর মাসের পর মাস আপনাকে কমিশন দিয়ে যাই। এককালীন পেমেন্ট নয়, চলতে থাকা আয়।",
    year1Est: "$60",
    dashboardNote: "সেখানে আপনি ক্লিক, সাইন আপ আর আয় রিয়েল টাইমে দেখতে পাবেন। লগইনের দরকার নেই, ড্যাশবোর্ড শুধু আপনার জন্য।",
    tipsHeader: "প্রচারে সাহায্য করে এমন 3টি বিষয়",
    tip1: "যেখানে অভিভাবকেরা আগে থেকেই আপনার কথা শোনেন, সেখানে এটি উল্লেখ করুন। একটি WhatsApp গ্রুপ, একটি পোস্ট, একটি ব্যক্তিগত আলাপ।",
    tip2: "যে কষ্ট প্রত্যেক অভিভাবক জানেন: শিশু একটি না-বোঝা শব্দে আটকে যায় আর হাল ছেড়ে দেয়। Gadit তাকে নিজের ভাষায়, নিজে নিজে বুঝতে দেয়।",
    tip3: "বিনামূল্যে শুরু করার উপায় আছে, তাই কোনো বাধা ছাড়াই সুপারিশ করা সহজ।",
    closing: "কোনো প্রশ্ন থাকলে শুধু এই ইমেইলের উত্তর দিন। আমাদের টিম আপনার পাশে আছে।",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "প্রতিষ্ঠাতা, Gadit",
  },
  da: {
    subject: "Du er med. Her er dit Gadit-partnerlink 🤝",
    greeting: "Dejligt at have dig med i Gadit Partnerprogram 🤝",
    opening: "Her er alt, hvad du behøver for at komme i gang. Gadit er en smart, børnesikker ordbog på 30+ sprog med eksempler, billeder og en personlig notesbog, der hjælper et barn med virkelig at forstå ord.",
    noteUnderLink: "Alle, der tilmelder sig og betaler via det, krediteres dig automatisk. Linket viser aldrig dit navn.",
    commissionLine: "Din provision: {pctY1}% af hver betaling det første år, derefter {pctAfter}% så længe familien bliver.",
    commissionExplain: "For eksempel er én familie, der tilmelder sig Family-planen og bliver et år, mere end {year1} værd for dig. Og så længe familien forbliver abonnent, bliver vi hos Gadit ved med at betale dig provision af deres abonnement, måned efter måned. Ikke en engangsudbetaling, men en indkomst der fortsætter.",
    year1Est: "$60",
    dashboardNote: "Der kan du se klik, tilmeldinger og indtjening i realtid. Intet login nødvendigt, dashboardet er kun for dig.",
    tipsHeader: "3 ting, der hjælper dig med at sprede budskabet",
    tip1: "Nævn det der, hvor forældre allerede lytter til dig. En WhatsApp-gruppe, et opslag, en personlig snak.",
    tip2: "Den smerte, alle forældre kender: et barn støder på et ord, det ikke forstår, og giver op. Gadit lader barnet forstå selv, på sit eget sprog.",
    tip3: "Der er en gratis måde at starte på, så det er let at anbefale uden nogen barriere.",
    closing: "Har du spørgsmål, så svar bare på denne e-mail. Vores team er her for dig.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Stifter, Gadit",
  },
  hu: {
    subject: "Bent vagy. Itt a Gadit partnerlinked 🤝",
    greeting: "Örülünk, hogy csatlakoztál a Gadit Partnerprogramhoz 🤝",
    opening: "Itt van minden, amire az induláshoz szükséged van. A Gadit egy okos, gyerekek számára biztonságos szótár 30+ nyelven, példákkal, képekkel és egy személyes füzettel, amely segít a gyereknek igazán megérteni a szavakat.",
    noteUnderLink: "Mindenki, aki ezen keresztül regisztrál és fizet, automatikusan a te javadra számít. A link soha nem mutatja a neved.",
    commissionLine: "A jutalékod: az első évben minden fizetés {pctY1}%-a, utána {pctAfter}%, amíg a család marad.",
    commissionExplain: "Például egy család, amely csatlakozik a Family csomaghoz és egy évig marad, több mint {year1} értéket jelent neked. És amíg ez a család előfizető marad, mi a Gaditnál hónapról hónapra tovább fizetjük neked a jutalékot az előfizetésük után. Nem egyszeri kifizetés, hanem folyamatos bevétel.",
    year1Est: "$60",
    dashboardNote: "Ott valós időben láthatod a kattintásokat, regisztrációkat és bevételeket. Nem kell bejelentkezni, az irányítópult csak a tiéd.",
    tipsHeader: "3 dolog, ami segít terjeszteni",
    tip1: "Említsd meg ott, ahol a szülők már most is figyelnek rád. Egy WhatsApp-csoportban, egy bejegyzésben, egy személyes beszélgetésben.",
    tip2: "A fájdalom, amit minden szülő ismer: a gyerek egy számára érthetetlen szóba ütközik, és feladja. A Gadit segít neki, hogy magától megértse, a saját nyelvén.",
    tip3: "Ingyenesen is el lehet kezdeni, így akadály nélkül könnyű ajánlani.",
    closing: "Bármi kérdésed van, csak válaszolj erre az e-mailre. A csapatunk itt van neked.",
    signatureName: "Gadi Ben Lavi",
    signatureRole: "Alapító, Gadit",
  },
};

/** Short UI labels rendered around the injected blocks (links, code,
 *  dashboard button), per language. Kept separate from the editable
 *  WelcomeLangConfig so the admin editor stays focused on the message. */
type WelcomeLabels = {
  linkLabel: string; codeLabel: string; ctaLabel: string; linksHint: string;
  productGeneral: string; productFamilies: string; productSchools: string;
};
const WELCOME_LABELS: Record<string, WelcomeLabels> = {
  he: { linkLabel: "הקישורים שלך", codeLabel: "קוד השותף שלך", ctaLabel: "פתיחת האזור האישי", linksHint: "קישור לכל מוצר. אפשר לשתף כל אחד בנפרד, בכל שפה מהאזור האישי.", productGeneral: "Gadit (כללי)", productFamilies: "למשפחות", productSchools: "לבתי ספר" },
  en: { linkLabel: "Your links", codeLabel: "Your partner code", ctaLabel: "Open your dashboard", linksHint: "One link per product. Share whichever fits, in any language from your dashboard.", productGeneral: "Gadit (general)", productFamilies: "Families", productSchools: "Schools" },
  nl: {
    linkLabel: "Jouw links",
    codeLabel: "Jouw partnercode",
    ctaLabel: "Open je dashboard",
    linksHint: "Eén link per product. Deel wat past, in elke taal vanuit je dashboard.",
    productGeneral: "Gadit (algemeen)",
    productFamilies: "Families",
    productSchools: "Scholen",
  },
  ar: {
    linkLabel: "روابطك",
    codeLabel: "رمز الشريك الخاص بك",
    ctaLabel: "افتح لوحة التحكم الخاصة بك",
    linksHint: "رابط واحد لكل منتج. شارك ما يناسبك، بأي لغة من لوحة التحكم الخاصة بك.",
    productGeneral: "Gadit (عام)",
    productFamilies: "العائلات",
    productSchools: "المدارس",
  },
  ru: {
    linkLabel: "Ваши ссылки",
    codeLabel: "Ваш партнёрский код",
    ctaLabel: "Открыть панель",
    linksHint: "Одна ссылка на продукт. Делитесь той, что подходит, на любом языке из вашей панели.",
    productGeneral: "Gadit (общий)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  es: {
    linkLabel: "Tus enlaces",
    codeLabel: "Tu código de socio",
    ctaLabel: "Abre tu panel",
    linksHint: "Un enlace por producto. Comparte el que mejor encaje, en cualquier idioma desde tu panel.",
    productGeneral: "Gadit (general)",
    productFamilies: "Familias",
    productSchools: "Colegios",
  },
  pt: {
    linkLabel: "Seus links",
    codeLabel: "Seu código de parceiro",
    ctaLabel: "Abrir seu painel",
    linksHint: "Um link por produto. Compartilhe o que fizer mais sentido, em qualquer idioma, direto do seu painel.",
    productGeneral: "Gadit (geral)",
    productFamilies: "Famílias",
    productSchools: "Escolas",
  },
  fr: {
    linkLabel: "Vos liens",
    codeLabel: "Votre code partenaire",
    ctaLabel: "Ouvrir votre tableau de bord",
    linksHint: "Un lien par produit. Partagez celui qui convient, dans n'importe quelle langue depuis votre tableau de bord.",
    productGeneral: "Gadit (général)",
    productFamilies: "Familles",
    productSchools: "Écoles",
  },
  de: {
    linkLabel: "Deine Links",
    codeLabel: "Dein Partner-Code",
    ctaLabel: "Dein Dashboard öffnen",
    linksHint: "Ein Link pro Produkt. Teile den passenden, in jeder Sprache aus deinem Dashboard.",
    productGeneral: "Gadit (allgemein)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  cs: {
    linkLabel: "Vaše odkazy",
    codeLabel: "Váš partnerský kód",
    ctaLabel: "Otevřít přehled",
    linksHint: "Jeden odkaz na produkt. Sdílejte ten, který se hodí, v jakémkoli jazyce ze svého přehledu.",
    productGeneral: "Gadit (obecně)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  sk: {
    linkLabel: "Vaše odkazy",
    codeLabel: "Váš partnerský kód",
    ctaLabel: "Otvoriť nástenku",
    linksHint: "Jeden odkaz na produkt. Zdieľajte ten, ktorý sa hodí, v ktoromkoľvek jazyku zo svojej nástenky.",
    productGeneral: "Gadit (všeobecné)",
    productFamilies: "Rodiny",
    productSchools: "Školy",
  },
  it: {
    linkLabel: "I tuoi link",
    codeLabel: "Il tuo codice partner",
    ctaLabel: "Apri la tua dashboard",
    linksHint: "Un link per ogni prodotto. Condividi quello che preferisci, in qualsiasi lingua, dalla tua dashboard.",
    productGeneral: "Gadit (generale)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  ja: {
    linkLabel: "あなたのリンク",
    codeLabel: "あなたのパートナーコード",
    ctaLabel: "ダッシュボードを開く",
    linksHint: "商品ごとに 1 つのリンクがあります。ダッシュボードから、合うものをどの言語でも共有してください。",
    productGeneral: "Gadit (一般)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  hi: {
    linkLabel: "आपके links",
    codeLabel: "आपका पार्टनर code",
    ctaLabel: "अपना dashboard खोलें",
    linksHint: "हर product के लिए एक link। जो भी सही लगे उसे साझा करें, अपने dashboard से किसी भी भाषा में।",
    productGeneral: "Gadit (सामान्य)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  am: {
    linkLabel: "ሊንኮችህ",
    codeLabel: "የአጋርነት ኮድህ",
    ctaLabel: "ዳሽቦርድህን ክፈት",
    linksHint: "ለእያንዳንዱ ምርት አንድ ሊንክ። የሚስማማህን, ከዳሽቦርድህ በማንኛውም ቋንቋ አጋራ።",
    productGeneral: "Gadit (አጠቃላይ)",
    productFamilies: "Families",
    productSchools: "Schools",
  },
  uk: {
    linkLabel: "Ваші посилання",
    codeLabel: "Ваш партнерський код",
    ctaLabel: "Відкрити панель",
    linksHint: "Одне посилання на продукт. Діліться тим, що підходить, будь-якою мовою з вашої панелі.",
    productGeneral: "Gadit (загальний)",
    productFamilies: "Сім'ї",
    productSchools: "Школи",
  },
  tr: {
    linkLabel: "Bağlantıların",
    codeLabel: "Ortak kodun",
    ctaLabel: "Panonu aç",
    linksHint: "Her ürün için bir bağlantı. Uygun olanı, panondan istediğin dilde paylaş.",
    productGeneral: "Gadit (genel)",
    productFamilies: "Aileler",
    productSchools: "Okullar",
  },
  pl: {
    linkLabel: "Twoje linki",
    codeLabel: "Twój kod partnerski",
    ctaLabel: "Otwórz panel",
    linksHint: "Jeden link na produkt. Udostępnij ten, który pasuje, w dowolnym języku z panelu.",
    productGeneral: "Gadit (ogólny)",
    productFamilies: "Rodziny",
    productSchools: "Szkoły",
  },
  fa: {
    linkLabel: "لینک‌های شما",
    codeLabel: "کد همکاری شما",
    ctaLabel: "باز کردن داشبورد",
    linksHint: "برای هر محصول یک لینک. هرکدام مناسب بود، به هر زبانی از داشبورد خود به اشتراک بگذارید.",
    productGeneral: "Gadit (عمومی)",
    productFamilies: "خانواده‌ها",
    productSchools: "مدارس",
  },
  id: {
    linkLabel: "Link kamu",
    codeLabel: "Kode partnermu",
    ctaLabel: "Buka dasbormu",
    linksHint: "Satu link per produk. Bagikan yang cocok, dalam bahasa apa pun dari dasbormu.",
    productGeneral: "Gadit (umum)",
    productFamilies: "Keluarga",
    productSchools: "Sekolah",
  },
  el: {
    linkLabel: "Οι σύνδεσμοί σου",
    codeLabel: "Ο κωδικός συνεργάτη σου",
    ctaLabel: "Άνοιξε τον πίνακά σου",
    linksHint: "Ένας σύνδεσμος ανά προϊόν. Μοιράσου όποιον ταιριάζει, σε οποιαδήποτε γλώσσα από τον πίνακά σου.",
    productGeneral: "Gadit (γενικό)",
    productFamilies: "Οικογένειες",
    productSchools: "Σχολεία",
  },
  zu: {
    linkLabel: "Izixhumanisi zakho",
    codeLabel: "Ikhodi yakho yozakwethu",
    ctaLabel: "Vula ideshibhodi yakho",
    linksHint: "Isixhumanisi esisodwa ngomkhiqizo ngamunye. Yabelana ngesifanele, nganoma yiluphi ulimi kusukela kudeshibhodi yakho.",
    productGeneral: "Gadit (jikelele)",
    productFamilies: "Imindeni",
    productSchools: "Izikole",
  },
  xh: { linkLabel: "Iilinki zakho", codeLabel: "Ikhowudi yakho yeqabane", ctaLabel: "Vula ibhodi yakho", linksHint: "Ilinki enye kwimveliso nganye. Yabelana ngaleyo ifanelekileyo, nangaluphi na ulwimi kwibhodi yakho.", productGeneral: "Gadit (ngokubanzi)", productFamilies: "Iintsapho", productSchools: "Izikolo" },
  nso: { linkLabel: "Dilinki tša gago", codeLabel: "Khoutu ya gago ya molekane", ctaLabel: "Bula letlakala la gago la taolo", linksHint: "Linki e tee ya setšweletšwa se sengwe le se sengwe. Abelana ye e loketšego, ka polelo efe goba efe go tšwa letlakaleng la gago la taolo.", productGeneral: "Gadit (ka kakaretšo)", productFamilies: "Malapa", productSchools: "Dikolo" },
  tn: { linkLabel: "Dikgolagano tsa gago", codeLabel: "Khoutu ya gago ya molekane", ctaLabel: "Bula lebota la gago", linksHint: "Kgolagano e le nngwe mo setlhagiswing sengwe le sengwe. Abelana e e tshwanetseng, ka puo nngwe le nngwe go tswa mo lebotong la gago.", productGeneral: "Gadit (kakaretso)", productFamilies: "Malapa", productSchools: "Dikolo" },
  st: { linkLabel: "Dihokelo tsa hao", codeLabel: "Khoutu ya hao ya molekane", ctaLabel: "Bula leqephe la hao la taolo", linksHint: "Lehokela le le leng bakeng sa sehlahiswa ka seng. Arolelana le tsamaisanang, ka puo efe kapa efe ho tswa leqepheng la hao la taolo.", productGeneral: "Gadit (kakaretso)", productFamilies: "Malapa", productSchools: "Dikolo" },
  ts: { linkLabel: "Tilinki ta n'wina", codeLabel: "Khodi ya n'wina ya mutirhisani", ctaLabel: "Pfula dashibodo ya n'wina", linksHint: "Linki yin'we eka xitirhisiwa xin'wana na xin'wana. Avelanani leyi fambelanaka, hi ririmi rin'wana na rin'wana ku suka eka dashibodo ya n'wina.", productGeneral: "Gadit (hinkwayo)", productFamilies: "Mindyangu", productSchools: "Swikolo" },
  ss: { linkLabel: "Emalinki akho", codeLabel: "Ikhodi yakho yemlingani", ctaLabel: "Vula libhodi lakho", linksHint: "Lilinki linye kumkhicito ngamunye. Yabelana ngalelo lelifanele, nganobe nguluphi lulwimi kusuka elibhodini lakho.", productGeneral: "Gadit (lokuvamile)", productFamilies: "Imindeni", productSchools: "Tikolwa" },
  ve: { linkLabel: "Vhukwamani haṋu", codeLabel: "Khoudu yaṋu ya mushumisani", ctaLabel: "Vulani tshikirini tshaṋu", linksHint: "Vhukwamani vhuthihi kha tshibveledzwa tshiṅwe na tshiṅwe. Kovhekanyani vhune ha tshimbilelana, nga luambo luṅwe na luṅwe u bva kha tshikirini tshaṋu.", productGeneral: "Gadit (ya vhoṱhe)", productFamilies: "Miṱa", productSchools: "Zwikolo" },
  nr: { linkLabel: "Amalinki wakho", codeLabel: "Ikhowudi yakho yomlingani", ctaLabel: "Vula ideshibhodi yakho", linksHint: "Ilinki yinye yomkhiqizo ngamunye. Abelana ngefanelako, nanyana ngiliphi ilimi edeshibhodini yakho.", productGeneral: "Gadit (okujayelekileko)", productFamilies: "Imindeni", productSchools: "Schools" },
  vi: {
    linkLabel: "Liên kết của bạn",
    codeLabel: "Mã đối tác của bạn",
    ctaLabel: "Mở bảng điều khiển",
    linksHint: "Mỗi sản phẩm một liên kết. Chia sẻ liên kết phù hợp, bằng bất kỳ ngôn ngữ nào từ bảng điều khiển của bạn.",
    productGeneral: "Gadit (chung)",
    productFamilies: "Gia đình",
    productSchools: "Trường học",
  },
  fil: {
    linkLabel: "Ang mga link mo",
    codeLabel: "Ang partner code mo",
    ctaLabel: "Buksan ang dashboard mo",
    linksHint: "Isang link bawat produkto. Ibahagi ang angkop, sa anumang wika mula sa dashboard mo.",
    productGeneral: "Gadit (pangkalahatan)",
    productFamilies: "Mga pamilya",
    productSchools: "Mga paaralan",
  },
  af: {
    linkLabel: "Jou skakels",
    codeLabel: "Jou vennootkode",
    ctaLabel: "Maak jou paneelbord oop",
    linksHint: "Een skakel per produk. Deel wat pas, in enige taal vanaf jou paneelbord.",
    productGeneral: "Gadit (algemeen)",
    productFamilies: "Gesinne",
    productSchools: "Skole",
  },
  sw: {
    linkLabel: "Viungo vyako",
    codeLabel: "Msimbo wako wa mshirika",
    ctaLabel: "Fungua dashibodi yako",
    linksHint: "Kiungo kimoja kwa kila bidhaa. Shiriki kinachofaa, kwa lugha yoyote kutoka kwenye dashibodi yako.",
    productGeneral: "Gadit (jumla)",
    productFamilies: "Familia",
    productSchools: "Shule",
  },
  "zh-CN": {
    linkLabel: "你的链接",
    codeLabel: "你的推荐码",
    ctaLabel: "打开你的控制台",
    linksHint: "每个产品一个链接。选择合适的分享，可在控制台中切换任意语言。",
    productGeneral: "Gadit（通用）",
    productFamilies: "家庭",
    productSchools: "学校",
  },
  "zh-TW": {
    linkLabel: "你的連結",
    codeLabel: "你的推薦碼",
    ctaLabel: "開啟你的控制台",
    linksHint: "每個產品一個連結。選擇合適的分享，可在控制台中切換任何語言。",
    productGeneral: "Gadit（通用）",
    productFamilies: "家庭",
    productSchools: "學校",
  },
  ko: {
    linkLabel: "내 링크",
    codeLabel: "내 파트너 코드",
    ctaLabel: "대시보드 열기",
    linksHint: "제품마다 링크가 하나씩 있습니다. 알맞은 링크를 공유하세요. 대시보드에서 어떤 언어로든 가능합니다.",
    productGeneral: "Gadit (일반)",
    productFamilies: "가족",
    productSchools: "학교",
  },
  th: {
    linkLabel: "ลิงก์ของคุณ",
    codeLabel: "โค้ดพาร์ทเนอร์ของคุณ",
    ctaLabel: "เปิดแดชบอร์ดของคุณ",
    linksHint: "หนึ่งลิงก์ต่อหนึ่งผลิตภัณฑ์ แชร์ลิงก์ที่เหมาะสม ในภาษาใดก็ได้จากแดชบอร์ดของคุณ",
    productGeneral: "Gadit (ทั่วไป)",
    productFamilies: "ครอบครัว",
    productSchools: "โรงเรียน",
  },
  bn: {
    linkLabel: "আপনার লিংক",
    codeLabel: "আপনার পার্টনার কোড",
    ctaLabel: "আপনার ড্যাশবোর্ড খুলুন",
    linksHint: "প্রতিটি পণ্যের জন্য একটি লিংক। যেটি মানানসই সেটি শেয়ার করুন, ড্যাশবোর্ড থেকে যেকোনো ভাষায়।",
    productGeneral: "Gadit (সাধারণ)",
    productFamilies: "পরিবার",
    productSchools: "স্কুল",
  },
  da: {
    linkLabel: "Dine links",
    codeLabel: "Din partnerkode",
    ctaLabel: "Åbn dit dashboard",
    linksHint: "Ét link pr. produkt. Del det, der passer, på ethvert sprog fra dit dashboard.",
    productGeneral: "Gadit (generelt)",
    productFamilies: "Familier",
    productSchools: "Skoler",
  },
  hu: {
    linkLabel: "A linkjeid",
    codeLabel: "A partnerkódod",
    ctaLabel: "Irányítópult megnyitása",
    linksHint: "Termékenként egy link. Oszd meg azt, amelyik illik, bármilyen nyelven az irányítópultodról.",
    productGeneral: "Gadit (általános)",
    productFamilies: "Családok",
    productSchools: "Iskolák",
  },
};

function esc(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Wrap runs of Latin letters / digits / currency / percent in a Unicode
// First-Strong Isolate (U+2068 … U+2069 PDI) so the RTL bidi algorithm
// doesn't scramble "72 ₪", "$60", "30%", "Gadit", or the colon before them
// when they sit inside Hebrew/Arabic text (Gadi 2026-08-16: partner emails
// read out of order for RTL readers). Run on RAW text BEFORE escaping, so
// the isolate marks never land inside an HTML entity. ":" is deliberately
// left out of the run so it stays anchored in the RTL flow.
function isolateLtr(s: string): string {
  return s.replace(
    /[A-Za-z0-9$₪€£][A-Za-z0-9$₪€£%@/._\- ]*[A-Za-z0-9$₪€£%]|[A-Za-z0-9$₪€£%]/g,
    (m) => `⁨${m}⁩`,
  );
}

type Vars = { name: string; pctY1: number; pctAfter: number; year1: string; code: string; link: string };

function applyVars(s: string, v: Vars, rtl = false): string {
  // Inject raw values first, isolate LTR runs (for RTL), THEN escape — so
  // isolation sees clean text and escaping never splits an isolate.
  const injected = s
    .replace(/\{name\}/g, v.name || "")
    .replace(/\{pctY1\}/g, String(v.pctY1))
    .replace(/\{pctAfter\}/g, String(v.pctAfter))
    .replace(/\{year1\}/g, v.year1 || "")
    .replace(/\{code\}/g, v.code)
    .replace(/\{link\}/g, v.link);
  return esc(rtl ? isolateLtr(injected) : injected);
}

function applyVarsHtml(s: string, v: Vars, rtl = false): string {
  return applyVars(s, v, rtl).replace(/\r\n/g, "\n").replace(/\n/g, "<br>");
}

type WelcomePartner = Pick<Partner, "code" | "name" | "email" | "dashboardToken" | "rateYearOne" | "rateLifetime">;

/** Pure builder — used both to send and to preview. */
export function buildWelcomeEmail(
  partner: WelcomePartner,
  lang: string,
  cfg: WelcomeConfig,
): { subject: string; html: string } {
  const rtl = lang === "he" || lang === "ar" || lang === "fa";
  const c = cfg[lang] ?? cfg.en;
  const L = WELCOME_LABELS[lang] ?? WELCOME_LABELS.en;
  const pctY1 = Math.round((partner.rateYearOne ?? DEFAULT_RATE_YEAR_ONE) * 100);
  const pctAfter = Math.round((partner.rateLifetime ?? DEFAULT_RATE_LIFETIME) * 100);
  // The primary {link} token in the body points to the FAMILIES landing,
  // not the general homepage (Gadi 2026-08-13: partners sell Families +
  // Schools, so no general Gadit link anywhere).
  const link = `${SITE}/${lang}/families/landing?ref=${partner.code}`;
  // Per-product referral links (general Gadit, Families landing, Schools
  // landing). RefCapture attributes ?ref on any page, so a partner who
  // wants to sell Family shares the Families link directly (Gadi
  // 2026-08-05). Links match the email language; other languages are in
  // the dashboard.
  const linkPrefix = `/${lang}`; // always named, English too (an unprefixed link opens in the visitor's saved language)
  // Families + Schools only (Gadi 2026-08-13): these are the products we
  // want partners to sell, so the general Gadit link was dropped from the
  // welcome email (and the portal).
  const productLinks = [
    { label: L.productFamilies, url: `${SITE}${linkPrefix}/families/landing?ref=${partner.code}` },
    { label: L.productSchools, url: `${SITE}${linkPrefix}/schools/landing?ref=${partner.code}` },
    // Individuals last (Gadi 2026-10-20).
    { label: PRODUCT_INDIVIDUALS[lang] ?? PRODUCT_INDIVIDUALS.en, url: `${SITE}${linkPrefix}/individuals/landing?ref=${partner.code}` },
  ];
  const linksHint = L.linksHint;
  // The purchase host: a phone with the app installed opens www links in the
  // app, where the partner area cannot open (Maayan, 2026-10-22).
  const dash = `${PAY_ORIGIN}/partner/dashboard?t=${partner.dashboardToken}`;
  // {year1} = the PARTNER's first-year commission from one Family-plan
  // customer, NOT the customer's spend (Gadi 2026-08-02: the text says
  // "worth to YOU"). Basis: Family monthly annualized (₪19.90×12 ≈ 240,
  // $5.99×12 ≈ 72) × the partner's own year-one rate. So 25% → ₪60, a
  // founder's 30% → ₪72. Always correct per partner, per currency.
  const ils = lang === "he" || lang === "ru";
  const annualSpend = ils ? 240 : 72;
  const y1Amount = Math.round((partner.rateYearOne ?? DEFAULT_RATE_YEAR_ONE) * annualSpend);
  const year1 = ils ? `${y1Amount} ₪` : `$${y1Amount}`;
  const vars: Vars = { name: partner.name, pctY1, pctAfter, year1, code: partner.code, link };

  const linkLabel = L.linkLabel;
  const codeLabel = L.codeLabel;
  const cta = L.ctaLabel;
  // Body + signature isolate LTR runs for RTL; the subject line does not
  // (mail clients bidi-order subjects themselves, and stray isolate marks
  // can show as boxes in some subject renderers).
  const t = (s: string) => applyVars(s, vars, rtl);
  const tb = (s: string) => applyVarsHtml(s, vars, rtl);
  // The earned tier and the first paying customer bonus, in money (Gadi 2026-10-18).
  const oc = offerCopy(lang);
  const ov = offerValues(lang, partner.rateYearOne ?? DEFAULT_RATE_YEAR_ONE, partner.rateLifetime ?? DEFAULT_RATE_LIFETIME);
  // The e-mail speaks to ONE partner in Hebrew, in a singular that reads the
  // same for a man and a woman (Gadi 2026-10-20); the public page keeps the
  // plural.
  const heOne = lang === "he"
    ? { tier: "הבאת {n} לקוחות משלמים? העמלה אחרי השנה הראשונה עולה ל-15% לכל החיים.", bonus: "והלקוח המשלם הראשון שלך עד {date} מביא לך גם בונוס של {bonus}." }
    : null;
  // A partner who already has the earned rate (or more) is not promised it
  // again: since 2026-11-28 every partner starts at 15% after the first year.
  const alreadyEarned = (partner.rateLifetime ?? 0) >= EARNED_LIFETIME_RATE;
  const offerHtml = [
    alreadyEarned ? "" : fillOffer(heOne?.tier ?? oc.publicTier, ov),
    firstSaleBonusActive() ? fillOffer(heOne?.bonus ?? oc.publicBonus, ov) : "",
  ].filter(Boolean).map((line) => `<div style="font-size:14px;color:#374151;margin-top:8px;">${esc(line)}</div>`).join("");
  const dir = rtl ? "rtl" : "ltr";
  const align = rtl ? "right" : "left";

  const subject = applyVars(c.subject, vars, false).replace(/&amp;/g, "&").replace(/\s*\n\s*/g, " ");

  const tips = [c.tip1, c.tip2, c.tip3].filter((x) => x && x.trim());
  const tipsHtml = tips.length
    ? `<div style="margin:22px 0 4px;font-weight:700;font-size:15px;">${t(c.tipsHeader)}</div>
       <ol style="margin:8px 0 0;padding-inline-start:20px;">${tips.map((tp) => `<li style="margin:0 0 8px;font-size:14.5px;line-height:1.6;">${tb(tp)}</li>`).join("")}</ol>`
    : "";

  const html = `<!DOCTYPE html><html dir="${dir}"><body style="margin:0;padding:28px 12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:${EMAIL_BG};color:#111827;">
  <div dir="${dir}" style="max-width:${EMAIL_CARD_MAX}px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #E1EAE7;overflow:hidden;">
    ${emailHeaderHtml()}
    <div dir="${dir}" style="padding:30px 36px 24px;font-size:16px;line-height:1.7;text-align:${align};">
      <div style="font-size:22px;font-weight:700;color:#111827;margin:0 0 16px;">${t(c.greeting)}</div>
      <p style="margin:0 0 18px;">${tb(c.opening)}</p>

      <div style="font-size:13px;color:#6B7280;margin:0 0 4px;">${linkLabel}</div>
      <div style="font-size:12.5px;color:#9CA3AF;margin:0 0 12px;">${linksHint}</div>
      ${productLinks.map((p) => `
      <div style="margin:0 0 12px;">
        <div style="font-size:12px;font-weight:700;color:#374151;margin:0 0 3px;">${p.label}</div>
        <a href="${p.url}" style="font-size:14px;font-weight:600;color:#0EA5A5;word-break:break-all;">${p.url}</a>
      </div>`).join("")}
      <div style="font-size:12.5px;color:#9CA3AF;margin:0 0 18px;">${tb(c.noteUnderLink)}</div>

      <div style="font-size:13px;color:#6B7280;margin:0 0 6px;">${codeLabel}</div>
      <div style="font-size:22px;font-weight:800;letter-spacing:2px;margin:0 0 20px;">${esc(partner.code)}</div>

      <div style="background:rgba(14,165,165,0.08);border-radius:12px;padding:16px;margin:0 0 18px;">
        <div style="font-weight:700;margin:0 0 6px;">${tb(c.commissionLine)}</div>
        <div style="font-size:14px;color:#374151;">${tb(c.commissionExplain)}</div>
        ${offerHtml}
      </div>

      <div style="text-align:center;margin:20px 0 8px;">
        <a href="${dash}" style="display:inline-block;background:#0EA5A5;color:#fff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">${cta}</a>
      </div>
      <div style="font-size:12.5px;color:#9CA3AF;margin:0 0 4px;text-align:center;">${tb(c.dashboardNote)}</div>

      ${tipsHtml}

      <p style="margin:24px 0 0;font-size:14.5px;">${tb(c.closing)}</p>
      <p style="margin:16px 0 0;font-size:14.5px;font-weight:700;">${t(c.signatureName)}</p>
      <p style="margin:2px 0 0;font-size:13px;color:#6B7280;">${t(c.signatureRole)}</p>
    </div>
  </div>
</body></html>`;

  return { subject, html };
}

/** Load the (merged-with-defaults) welcome-email config from Firestore. */
export async function loadWelcomeConfig(): Promise<WelcomeConfig> {
  try {
    const snap = await getAdminDb().collection("partnerConfig").doc("welcomeEmail").get();
    const d = snap.data();
    if (!d) return DEFAULT_WELCOME_CONFIG;
    const merged: WelcomeConfig = {};
    for (const lng of Object.keys(DEFAULT_WELCOME_CONFIG)) {
      merged[lng] = { ...DEFAULT_WELCOME_CONFIG[lng], ...((d[lng] as Partial<WelcomeLangConfig>) ?? {}) };
    }
    return merged;
  } catch {
    return DEFAULT_WELCOME_CONFIG;
  }
}

/** The welcome / "here's your link" email. Reads the editable config, sends. */
export async function sendPartnerWelcome(partner: WelcomePartner, lang: string) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) return;
  try {
    const cfg = await loadWelcomeConfig();
    const { subject, html } = buildWelcomeEmail(partner, lang, cfg);
    await sendMail({ from: "Gadit <notify@gadit.app>", to: partner.email, subject, html });
    // Record it on the partner, so "did they ever get the welcome?" has an answer
    // (Resend keeps only about 30 days of history). Gadi 2026-10-23.
    try {
      const snap = await getAdminDb().collection("partners").where("code", "==", partner.code).limit(1).get();
      if (!snap.empty) await snap.docs[0].ref.update({ welcomeSentAt: new Date().toISOString() });
    } catch { /* best-effort */ }
  } catch (e) {
    console.warn("[partner-email] welcome send failed (non-blocking):", e);
  }
}
