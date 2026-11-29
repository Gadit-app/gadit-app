import type { Metadata } from "next";
import { PartnersClient } from "./PartnersClient";
import { shareMetadata, type ShareCopy } from "@/lib/landing-metadata";

const PARTNERS_OG: Record<string, ShareCopy> = {
  he: { title: "תוכנית השותפים של Gadit · להרוויח על כל מנוי", description: "אפשר לשתף את הלינק האישי ולהרוויח עמלה על כל מנוי חדש: 30% בשנה הראשונה, 15% לכל החיים. ההצטרפות חינם." },
  en: { title: "Gadit Partner Program · Earn on every subscription", description: "Share your personal link and earn recurring commission on every new subscriber: 30% in year one, 15% for life. Free to join." },
  ar: { title: "برنامج شركاء Gadit · اربح على كل اشتراك", description: "شارك رابطك الشخصي واربح عمولة على كل مشترك جديد: 30% في السنة الأولى، 15% مدى الحياة. الانضمام مجاني." },
  ru: { title: "Партнёрская программа Gadit · Зарабатывайте на каждой подписке", description: "Делитесь личной ссылкой и получайте комиссию с каждого нового подписчика: 30% в первый год, 15% пожизненно. Участие бесплатно." },
  es: { title: "Programa de Socios de Gadit · Gana con cada suscripción", description: "Comparte tu enlace personal y gana comisión recurrente por cada nuevo suscriptor: 30% el primer año, 15% de por vida. Únete gratis." },
  pt: { title: "Programa de Parceiros da Gadit · Ganhe em cada assinatura", description: "Compartilhe seu link pessoal e ganhe comissão recorrente por cada novo assinante: 30% no primeiro ano, 15% para sempre. Participe grátis." },
  fr: { title: "Programme Partenaires de Gadit · Gagnez sur chaque abonnement", description: "Partagez votre lien personnel et gagnez une commission récurrente sur chaque nouvel abonné : 30% la première année, 15% à vie. Adhésion gratuite." },
  de: { title: "Gadit Partnerprogramm · Verdiene an jedem Abo", description: "Teile deinen persönlichen Link und verdiene wiederkehrende Provision für jeden neuen Abonnenten: 30% im ersten Jahr, 15% auf Lebenszeit. Kostenlos beitreten." },
  cs: { title: "Partnerský program Gadit · Vydělávejte na každém předplatném", description: "Sdílejte svůj osobní odkaz a získejte opakovanou provizi za každého nového předplatitele: 30% v prvním roce, 15% navždy. Registrace zdarma." },
  sk: { title: "Partnerský program Gadit · Zarábajte na každom predplatnom", description: "Zdieľajte svoj osobný odkaz a získajte opakovanú províziu za každého nového predplatiteľa: 30% v prvom roku, 15% navždy. Registrácia zdarma." },
  it: { title: "Programma Partner di Gadit · Guadagna su ogni abbonamento", description: "Condividi il tuo link personale e guadagna una commissione ricorrente per ogni nuovo abbonato: 30% il primo anno, 15% a vita. Iscrizione gratuita." },
  ja: { title: "Gadit パートナープログラム · すべてのサブスクリプションで報酬を", description: "個人リンクを共有して、新規登録者ごとに継続報酬を獲得。初年度30%、以降は生涯15%。参加は無料です。" },
  hi: { title: "Gadit पार्टनर प्रोग्राम · हर सब्सक्रिप्शन पर कमाएं", description: "अपना निजी लिंक साझा करें और हर नए सब्सक्राइबर पर आवर्ती कमीशन कमाएं: पहले साल 30%, जीवन भर 15%. शामिल होना मुफ्त है।" },
  am: { title: "የGadit አጋር ፕሮግራም · በእያንዳንዱ ደንበኝነት ገቢ ያግኙ", description: "የግል አገናኝዎን ያጋሩ እና በእያንዳንዱ አዲስ ደንበኛ ተደጋጋሚ ኮሚሽን ያግኙ፦ በመጀመሪያው ዓመት 30%, ለዘላለም 15%. መቀላቀል ነጻ ነው።" },
  uk: { title: "Партнерська програма Gadit · Заробляйте на кожній підписці", description: "Діліться своїм персональним посиланням і отримуйте регулярну комісію за кожного нового підписника: 30% у перший рік, 15% назавжди. Приєднання безкоштовне." },
  tr: { title: "Gadit Ortaklık Programı · Her abonelikten kazanın", description: "Kişisel bağlantınızı paylaşın ve her yeni abone için yinelenen komisyon kazanın: ilk yıl 30%, ömür boyu 15%. Katılım ücretsiz." },
  pl: { title: "Program Partnerski Gadit · Zarabiaj na każdej subskrypcji", description: "Udostępnij swój osobisty link i zarabiaj powtarzalną prowizję za każdego nowego subskrybenta: 30% w pierwszym roku, 15% na zawsze. Dołączenie jest darmowe." },
  fa: { title: "برنامه همکاری Gadit · از هر اشتراک درآمد کسب کنید", description: "لینک شخصی خود را به اشتراک بگذارید و برای هر مشترک جدید کمیسیون مکرر دریافت کنید: 30% در سال اول، 15% مادام‌العمر. عضویت رایگان است." },
  id: { title: "Program Mitra Gadit · Hasilkan dari setiap langganan", description: "Bagikan tautan pribadi Anda dan dapatkan komisi berulang untuk setiap pelanggan baru: 30% di tahun pertama, 15% seumur hidup. Gratis untuk bergabung." },
  nl: { title: "Gadit Partnerprogramma · Verdien aan elk abonnement", description: "Deel je persoonlijke link en verdien terugkerende commissie voor elke nieuwe abonnee: 30% in het eerste jaar, 15% voor het leven. Gratis deelname." },
  el: { title: "Πρόγραμμα Συνεργατών Gadit · Κέρδισε από κάθε συνδρομή", description: "Μοιράσου τον προσωπικό σου σύνδεσμο και κέρδισε επαναλαμβανόμενη προμήθεια από κάθε νέο συνδρομητή: 30% τον πρώτο χρόνο, 15% για πάντα. Η συμμετοχή είναι δωρεάν." },
  zu: { title: "Uhlelo Lozakwethu lwe-Gadit · Zuza kukho konke ukubhalisa", description: "Yabelana ngesixhumanisi sakho somuntu siqu futhi uzuze ikhomishani ebuyayo kuwo wonke umbhalisi omusha: 30% onyakeni wokuqala, 15% impilo yonke. Ukujoyina kumahhala." },
  xh: { title: "Inkqubo yamaQabane e-Gadit · Fumana imali kuwo wonke umrhumo", description: "Yabelana ngelinki yakho kwaye ufumane ikhomishini ephindaphindwayo kuwo wonke umbhalisi omtsha: 30% kunyaka wokuqala, 15% ubomi bonke. Ukujoyina kusimahla." },
  nso: { title: "Lenaneo la Balekane la Gadit · Hwetša tšhelete peeletšong ye nngwe le ye nngwe", description: "Abelana linki ya gago gomme o hwetše khomišene ye e boelelwago mongwadišing yo mongwe le yo mongwe yo moswa: 30% ngwageng wa mathomo, 15% bophelo ka moka. Go tsena ke mahala." },
  tn: { title: "Lenaneo la Balekane la Gadit · Kuna mo ikwadisong nngwe le nngwe", description: "Abelana kgolagano ya gago mme o kune komishene e e boelelang mo moikwadising mongwe le mongwe yo moša: 30% mo ngwageng wa ntlha, 15% ka botshelo jotlhe. Go tsena ke mahala." },
  st: { title: "Lenaneo la Balekane la Gadit · Fumana moputso ngodisong e nngwe le e nngwe", description: "Arolelana lehokela la hao mme o fumane khomishene e iphetang ka bangodisi ba batjha kaofela: 30% selemong sa pele, 15% bophelo bohle. Ho kena ke mahala." },
  ts: { title: "Nongonoko wa Vatirhisani wa Gadit · Kumani mali eka mbhaliso wun'wana na wun'wana", description: "Avelanani linki ya n'wina kutani mi kuma khomixini leyi vuyelelaka eka mutsarisi un'wana na un'wana lowuntshwa: 30% hi lembe ro sungula, 15% vutomi hinkwabyo. Ku nghena i mahala." },
  ss: { title: "Luhlelo Lwebalingani be-Gadit · Tfola imali kuko konkhe kubhalisa", description: "Yabelana ngelilinki lakho futsi utfole ikhomishini leyiphindzaphindzwako kuye wonkhe umbhalisi lomusha: 30% emnyakeni wekucala, 15% kuze kube phakadze. Kujoyina kumahhala." },
  ve: { title: "Mbekanyamushumo ya Vhashumisani ya Gadit · Wanani tshelede kha ṅwaliso muṅwe na muṅwe", description: "Kovhekanyani vhukwamani haṋu ni wane khomishini ine ya dzula i tshi vhuya kha muṅwalisi muṅwe na muṅwe muswa: 30% kha ṅwaha wa u thoma, 15% vhutshilo hoṱhe. U dzhena ndi mahala." },
  nr: { title: "Uhlelo Lwabalingani be-Gadit · Zuza ekubhaliseleni ngakunye", description: "Abelana ngelinki yakho bese uzuza ikhomitjhini ephindaphindwako kumbhaliseli omutjha ngamunye: 30% emnyakeni wokuthoma, 15% ipilo yoke. Ukujoyina kumahala." },
  vi: { title: "Chương trình Đối tác Gadit · Kiếm tiền từ mỗi gói đăng ký", description: "Chia sẻ liên kết cá nhân của bạn và nhận hoa hồng định kỳ từ mỗi người đăng ký mới: 30% trong năm đầu, 15% trọn đời. Tham gia miễn phí." },
  fil: { title: "Gadit Partner Program · Kumita sa bawat subscription", description: "Ibahagi ang personal mong link at kumita ng paulit-ulit na komisyon sa bawat bagong subscriber: 30% sa unang taon, 15% habambuhay. Libre ang pagsali." },
  af: { title: "Gadit Vennootprogram · Verdien op elke intekening", description: "Deel jou persoonlike skakel en verdien herhalende kommissie op elke nuwe intekenaar: 30% in die eerste jaar, 15% lewenslank. Gratis om aan te sluit." },
  sw: { title: "Mpango wa Washirika wa Gadit · Pata mapato kwa kila usajili", description: "Shiriki kiungo chako binafsi na upate kamisheni inayojirudia kwa kila msajili mpya: 30% mwaka wa kwanza, 15% maisha yote. Kujiunga ni bure." },
  "zh-CN": { title: "Gadit 合作伙伴计划 · 每笔订阅都有收益", description: "分享你的专属链接，每位新订阅用户都为你带来持续佣金：第一年 30%，之后终身 15%。免费加入。" },
  "zh-TW": { title: "Gadit 合作夥伴計畫 · 每筆訂閱都有收益", description: "分享你的專屬連結，每位新訂閱者都為你帶來持續佣金：第一年 30%，之後終身 15%。免費加入。" },
  ko: { title: "Gadit 파트너 프로그램 · 모든 구독에서 수익을", description: "개인 링크를 공유하고 새 구독자마다 반복 수수료를 받으세요. 첫해 30%, 이후 평생 15%. 가입은 무료입니다." },
  th: { title: "โปรแกรมพาร์ทเนอร์ Gadit · รับรายได้จากทุกการสมัครสมาชิก", description: "แชร์ลิงก์ส่วนตัวของคุณและรับค่าคอมมิชชันต่อเนื่องจากสมาชิกใหม่ทุกคน: 30% ในปีแรก และ 15% ตลอดไป สมัครฟรี" },
  bn: { title: "Gadit পার্টনার প্রোগ্রাম · প্রতিটি সাবস্ক্রিপশনে আয় করুন", description: "আপনার ব্যক্তিগত লিংক শেয়ার করুন এবং প্রতিটি নতুন সাবস্ক্রাইবারের জন্য নিয়মিত কমিশন পান: প্রথম বছরে 30%, আজীবন 15%। যোগ দেওয়া বিনামূল্যে।" },
  da: { title: "Gadit Partnerprogram · Tjen på hvert abonnement", description: "Del dit personlige link og tjen tilbagevendende provision på hver ny abonnent: 30% det første år, 15% på livstid. Gratis at deltage." },
  hu: { title: "Gadit Partnerprogram · Keress minden előfizetésen", description: "Oszd meg a személyes linkedet, és kapj ismétlődő jutalékot minden új előfizető után: 30% az első évben, 15% egy életen át. A csatlakozás ingyenes." },
};

/**
 * /partners — the native partner (affiliate) program marketing + signup
 * page, modelled on yooniz.com/partners. Runs in parallel with the older
 * Affonso surface at /affiliates for now (Gadi 2026-07-30).
 */
export function generateMetadata(): Promise<Metadata> {
  return shareMetadata(PARTNERS_OG);
}

export default function PartnersRoute() {
  return <PartnersClient />;
}
