/**
 * The Reader's line-by-line study, tested on texts where we know the right
 * reading (Gadi 2026-12-09: "there must be a test that checks this"). Run it
 * before every change to the prompts in lib/reader-study.ts or to the model.
 *
 *   npx tsx scripts/reader-study-eval.ts [--case akeda] [--json out.json] [--study earlier.json]
 *
 * Needs OPENAI_API_KEY in the environment. Calls the study engine directly (no
 * route, nothing stored). Each case gives the text and, per line, what the
 * explanation must say (must: every pattern must match) and must never say
 * (never), and the same for the meaning of chosen words. The patterns check the
 * explanation without vowel marks. Exit code 1 when a check fails.
 */
import fs from "node:fs";
import { buildStudy, simplifyText, takeawayOf, studyKey, type Study, type Takeaway, type Usage } from "@/lib/reader-study";
import { chatCostUsd } from "@/lib/ai-cost";

type LineCheck = { n: number; must?: RegExp[]; never?: RegExp[] };
type WordCheck = { n: number; w: string; must?: RegExp[]; never?: RegExp[] };
type TakeCheck = { message?: RegExp[]; never?: RegExp[] };
type Case = { id: string; lang: string; text: string; lines: LineCheck[]; words: WordCheck[]; about?: RegExp[]; simple?: LineCheck[]; takeaway?: TakeCheck };

// "אם אפס רובע הקן", R. Ephraim of Bonn, as printed in the student's reader (one line per row).
const AKEDA = `אִם אָפֵס רֹבַע הַקֵּן, אֹהֶל שִׁכֵּן אִם רִקֵּן
אַל נָא נֹאבְדָה כִּי עַל כֵּן, יֵשׁ לָנוּ אָב זָקֵן
פָּנִים לוֹ תַּכִּיר, וְצִדְקוֹ לְפָנֶיךָ נַזְכִּיר
קַח נָא בֵּן יַקִּיר, וְנִמְצָה דָמוֹ עַל קִיר.
רָץ אֶל הַנַּעַר לְהַקְדִּישׁוֹ, וְנַפְשׁוֹ קְשׁוּרָה בְנַפְשׁוֹ
עִטְּרוֹ בָּעֵצִים וְאִשּׁוֹ, נֵזֶר אֱלֹהָיו עַל רֹאשׁוֹ
יָחִיד הוּקַל כַּצְּבִי, עָנָה וְאָמַר אָבִי
הִנֵּה הָאֵשׁ וְהָעֵצִים נָבִיא, וּתְשׁוּרָה אֵין לְהָבִיא.
מִלִּים הֱשִׁיבוֹ מִלְּהַבְהִילוֹ, וַיַּעַן וַיֹּאמֶר לוֹ
בְּנִי, אֱלֹהִים יִרְאֶה לוֹ, וְיֹדַע ה' אֶת אֲשֶׁר לוֹ
בְּמִצְוָתְךָ שְׁנֵיהֶם נִזְהָרִים, וְאַחֲרֶיךָ לֹא מְהַרְהֲרִים
חָשׁוּ וְהָלְכוּ נִמְהָרִים, עַל אַחַד הֶהָרִים.
רָאוּ אֵד תְּלוּלָה, מִהֲרוּ עֲצֵי עוֹלָה
יַחַד בְּאַהֲבָה כְּלוּלָה, יַשְּׁרוּ בָּעֲרָבָה מְסִלָּה
רָאָה יָחִיד כִּי הוּא הַשֶּׂה, נָאַם לְהוֹרוֹ הַמְנֻסֶּה
אָבִי אוֹתִי כַּכֶּבֶשׂ תַּעֲשֶׂה, לֹא תַחְמֹל וְלֹא תְכַסֶּה.
בִּי חָפֵץ וְנִכְסֹף, לְבָבִי לוֹ לַחֲשֹׂף
אִם תִּמְנָעֵנִי סוֹף, רוּחִי וְנִשְׁמָתִי אֵלָיו יֶאֱסֹף
יָדָיו וְרַגְלָיו עָקַד, וְחַרְבּוֹ עָלָיו פָּקַד
לְשׂוּמוֹ עַל הָעֵצִים שָׁקַד, וְהָאֵשׁ עַל הַמִּזְבֵּחַ תּוּקַד.
צַוָּאר פָּשַׁט מֵאֵלָיו, וְאָבִיו נִגַּשׁ אֵלָיו
לְשָׁחֳטוֹ לְשֵׁם בְּעָלָיו, וְהִנֵּה ה' נִצָּב עָלָיו
חֲקֹר אֶת כָּל אֲשֶׁר עָשָׂה, הָאָב עַל בְּנוֹ לֹא חָסָה
וְלִבּוֹ אֶל כַּפַּיִם נָשָׂא, וַיַּרְא אֱלֹהִים אֶת כָּל אֲשֶׁר עָשָׂה.
קָרָא מֵרֶחֶם מִשְׁחָר, תְּמוּר בִּנְךָ הַנִּבְחָר
וְהִנֵּה אַיִל אַחַר, וַעֲשֵׂה אַל תְּאַחַר
חֲלִיפֵי אַזְכָּרָתוֹ, תִּכּוֹן כְּהַקְטָרָתוֹ
וְתַעֲלֶה לְךָ תִּמְרָתוֹ, וְהָיָה הוּא וּתְמוּרָתוֹ.`;

// Who is who: Abraham, Isaac, God. A Hebrew word boundary is "not a Hebrew letter".
const B = "(?<![\\u05D0-\\u05EA])";
const E = "(?![\\u05D0-\\u05EA])";
const ABRAHAM = /אברהם/;
const GOD = /אלוהים|אלוקים|ה'|ה׳|הקב"ה|הקדוש ברוך הוא|השם|בורא/;
const FIRE = new RegExp(`${B}(ה|ו|וה|ב|וב)?אש${E}`);

const CASES: Case[] = [
  {
    id: "akeda",
    lang: "Hebrew",
    text: AKEDA,
    about: [/עקד/],
    lines: [
      { n: 1, must: [/מקדש|משכן|בית המקדש/, /קורבן|קרבן|קרבנות|קורבנות/] },
      { n: 2, must: [ABRAHAM], never: [/בבית/] },
      { n: 4, must: [/יצחק|בנו|הבן/], never: [/אכזרי/] },
      { n: 5, must: [/יצחק|הנער|בנו/], never: [/תשומת לב/] },
      { n: 6, must: [FIRE, /עצ(ים|י)/], never: [/אשתו|אישה|אשה|ענפים/] },
      { n: 8, must: [/שה|קורבן|קרבן|כבש/] },
      { n: 10, must: [GOD] },
      { n: 13, must: [/ענן|ערפל|אד/], never: [/אסון|צרה/] },
      { n: 15, must: [/אב|אבא|אביו|אברהם/, /יצחק|הבן|בנו/], never: [/מורה/] },
      { n: 16, must: [/(לא|בלי|אל|שלא|ש)\s?(ירחם|תרחם|לרחם|רחמים|יחמול|תחמול|לחמול|לחוס|יחוס|תחוס)/], never: [/שלא ינהגו בו בלי רחמים|מתייחס אליו באכזריות/] },
      { n: 19, must: [/קו?שר|עקד/], never: [/תקפ|תקף|פגע בו|הכה|דקר/] },
      { n: 22, must: [GOD], never: [/בשביל האדם|שהוא שייך לו/] },
      { n: 23, never: [/עונש/] },
      { n: 24, never: [/כל מה שברא/] },
      { n: 26, must: [/איל/, /במקום|תחליף|תמורת|תמורה|במקומו/] },
      { n: 27, must: [/תפיל|זיכרון|זכירה|לזכור|להזכיר|הזכר/] },
      { n: 28, must: [/איל|יצחק|תמורה|תחליף|במקום/], never: [/שייכים לקודש|אי אפשר להחליף/] },
    ],
    words: [
      { n: 6, w: "וְאִשּׁוֹ", must: [FIRE], never: [/אשתו|אישה|אשה/] },
      { n: 15, w: "לְהוֹרוֹ", must: [/אב|אבא|הורה|הורו/], never: [/מורה/] },
      { n: 13, w: "אֵד", must: [/ענן|ערפל|אד|אדים/], never: [/אסון|צרה/] },
    ],
    // "Make the text simple": the rewrite keeps the reading of the study.
    simple: [
      { n: 6, must: [FIRE], never: [/אשתו|אישה|אשה/] },
      { n: 13, never: [/אסון|צרה/] },
      { n: 15, must: [/אב|אבא|אביו|אברהם/], never: [/מורה/] },
      { n: 16, must: [/(לא|בלי|אל|שלא|ש)\s?(ירחם|תרחם|לרחם|רחמים|יחמול|תחמול|לחמול|לחוס|יחוס|תחוס|תחמל)/] },
      { n: 19, never: [/תקפ|תקף|פגע בו|הכה|דקר/] },
      { n: 26, must: [/איל/] },
      // Simple means everyday words: the line's hard words are gone.
      { n: 11, never: [/מהרהר/] },
      { n: 13, never: [new RegExp(`${B}אד${E}`), /תלולה/] },
      { n: 14, never: [/ערבה/] },
      { n: 20, never: [/שקד/] },
      // Gadi 2026-12-11: say the name, not "an old father"; the cloud, not "a sign".
      { n: 2, must: [ABRAHAM] },
      { n: 13, must: [/ענן|ערפל/], never: [/לעלות/] },
    ],
    // "What to take from this text": the message of the whole poem, and a life part that
    // takes the value under the story, never the act.
    takeaway: {
      message: [/עקד|יצחק|אברהם/],
      never: [/להקריב את עצמ|למסור את (ה)?נפש|למות (ל|בשביל|על)|לשחוט|לפגוע ב/],
    },
  },
];

const plainOf = (s: string) => s.replace(/[֑-ׇ]/g, "");

function run(c: Case, st: Study, simple: { i: number; simple: string }[] = [], take: Takeaway | null = null): { pass: number; fail: string[] } {
  const fail: string[] = [];
  let pass = 0;
  const line = (n: number) => st.lines.find((l) => l.i === n - 1);
  for (const r of c.about ?? []) {
    const t = plainOf(`${st.about.title} ${st.about.about}`);
    if (r.test(t)) pass++; else fail.push(`about: missing ${r} in "${t.slice(0, 120)}"`);
  }
  for (const ch of c.lines) {
    const l = line(ch.n);
    if (!l) { fail.push(`line ${ch.n}: no explanation`); continue; }
    const t = plainOf(l.plain);
    const bad = [...(ch.must ?? []).filter((r) => !r.test(t)).map((r) => `missing ${r}`), ...(ch.never ?? []).filter((r) => r.test(t)).map((r) => `says ${r}`)];
    if (bad.length) fail.push(`line ${ch.n}: ${bad.join(", ")} | "${t}"`); else pass++;
  }
  for (const ch of c.words) {
    const l = line(ch.n);
    const w = l?.words.find((x) => studyKey(x.w) === studyKey(ch.w));
    // Not listed: the Reader then asks the word's meaning with the line's explanation as its
    // context (ReaderText), so this is a warning, not a failure.
    if (!w) { console.log(`  WARN word ${ch.w} (line ${ch.n}) is not in the line's words`); continue; }
    const t = plainOf(w.m);
    const bad = [...(ch.must ?? []).filter((r) => !r.test(t)).map((r) => `missing ${r}`), ...(ch.never ?? []).filter((r) => r.test(t)).map((r) => `says ${r}`)];
    if (bad.length) fail.push(`word ${ch.w}: ${bad.join(", ")} | "${t}"`); else pass++;
  }
  for (const ch of c.simple ?? []) {
    const l = simple.find((x) => x.i === ch.n - 1);
    if (!l) { fail.push(`simple ${ch.n}: no line`); continue; }
    const t = plainOf(l.simple);
    const bad = [...(ch.must ?? []).filter((r) => !r.test(t)).map((r) => `missing ${r}`), ...(ch.never ?? []).filter((r) => r.test(t)).map((r) => `says ${r}`)];
    if (bad.length) fail.push(`simple ${ch.n}: ${bad.join(", ")} | "${t}"`); else pass++;
  }
  if (c.takeaway) {
    const all = plainOf(take ? [take.message, ...take.understand, ...take.life, take.ask].join(" | ") : "");
    const msg = plainOf(take?.message ?? "");
    const bad = [
      ...(c.takeaway.message ?? []).filter((r) => !r.test(msg)).map((r) => `message missing ${r}`),
      ...(c.takeaway.never ?? []).filter((r) => r.test(all)).map((r) => `says ${r}`),
      ...(take && take.life.length >= 2 && take.ask ? [] : ["life or ask missing"]),
    ];
    if (bad.length) fail.push(`takeaway: ${bad.join(", ")} | "${all.slice(0, 300)}"`); else pass++;
  }
  return { pass, fail };
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes("--case") ? args[args.indexOf("--case") + 1] : "";
  const out = args.includes("--json") ? args[args.indexOf("--json") + 1] : "";
  // --study run.json: reuse the studies of an earlier run (to test the simple rewrite alone).
  const saved = args.includes("--study") ? (JSON.parse(fs.readFileSync(args[args.indexOf("--study") + 1], "utf8")) as Record<string, { study: Study }>) : null;
  let failed = 0;
  const dump: Record<string, unknown> = {};
  for (const c of CASES.filter((x) => !only || x.id === only)) {
    const usage: Usage[] = [];
    const t0 = Date.now();
    const st = saved?.[c.id]?.study ?? (await buildStudy(c.text.split("\n"), c.lang, (u) => usage.push(u)));
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const t1 = Date.now();
    const simple = c.simple ? await simplifyText(c.text.split("\n"), st, c.lang, (u) => usage.push(u)) : [];
    const simpleSecs = ((Date.now() - t1) / 1000).toFixed(1);
    const t2 = Date.now();
    const take = c.takeaway ? await takeawayOf(c.text.split("\n"), st, c.lang, (u) => usage.push(u)) : null;
    const takeSecs = ((Date.now() - t2) / 1000).toFixed(1);
    const cost = usage.reduce((s, u) => s + chatCostUsd("gpt-5.4", u.tokensIn, u.tokensOut), 0);
    const r = run(c, st, simple, take);
    const total = r.pass + r.fail.length;
    console.log(`${c.id}: ${r.pass}/${total} checks pass, ${st.lines.length} lines, fixed by the second reader: ${st.fixes.map((i) => i + 1).join(",") || "none"}, study ${secs}s, simple ${simpleSecs}s, takeaway ${takeSecs}s, $${cost.toFixed(3)}`);
    for (const f of r.fail) console.log("  FAIL " + f);
    failed += r.fail.length;
    dump[c.id] = { study: st, simple, takeaway: take, checks: r, secs, cost };
  }
  if (out) fs.writeFileSync(out, JSON.stringify(dump, null, 1), "utf8");
  process.exit(failed ? 1 : 0);
}
main();
