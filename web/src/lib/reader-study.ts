/**
 * Reading a whole text line by line, in context (Gadi 2026-12-09).
 *
 * The Reader used to explain one sentence at a time with nothing around it.
 * That holds for a news item; for a poem it fails: a 13th-century piyyut on
 * the binding of Isaac came back with "his wife" for אִשּׁוֹ (his fire) and
 * "his teacher" for הוֹרוֹ (his parent), 15 of 28 lines wrong. So a text is now
 * read as a whole first, then explained line by line, then checked:
 *
 *   1. about    what the text is: kind, title, author, era, one short orientation
 *   2. lines    every line explained INSIDE the whole text, with the source of a
 *               quoted verse and the words that mean something special here,
 *               in chunks that run side by side
 *   3. check    a second reader gets the text and the explanations and fixes every
 *               line that does not fit the whole (a wrong person, a reversed
 *               meaning, a word read in its everyday sense)
 *
 * No Firebase here: the route stores and logs, the eval script
 * (scripts/reader-study-eval.ts) calls these functions directly.
 */
import { TEXT_MODEL } from "@/lib/ai-cost";

import type { Study, StudyAbout, StudyLine, StudyWord, Takeaway } from "@/lib/reader-study-shared";
export type { Study, StudyAbout, StudyLine, StudyWord, Takeaway } from "@/lib/reader-study-shared";
export { studyKey } from "@/lib/reader-study-shared";
export type Usage = { feature: string; tokensIn: number; tokensOut: number };

export const STUDY_MAX_LINES = 90;
export const STUDY_MAX_CHARS = 9000;
// Small chunks run side by side: the wait is set by the slowest chunk (Gadi 2026-12-10: "it takes long").
const CHUNK = 3;

type Msg = { role: "system" | "user"; content: string };

async function ask(messages: Msg[], maxOut: number, feature: string, onUsage?: (u: Usage) => void): Promise<Record<string, unknown>> {
  const body = JSON.stringify({
    model: TEXT_MODEL,
    reasoning_effort: "low",
    max_completion_tokens: maxOut,
    response_format: { type: "json_object" },
    messages,
  });
  let last = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body,
    });
    if (!res.ok) { last = "openai_" + res.status; continue; }
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    onUsage?.({ feature, tokensIn: j.usage?.prompt_tokens ?? 0, tokensOut: j.usage?.completion_tokens ?? 0 });
    try {
      return JSON.parse(j.choices?.[0]?.message?.content ?? "") as Record<string, unknown>;
    } catch {
      last = "bad_json";
    }
  }
  throw new Error(last || "study_failed");
}

const str = (v: unknown, max = 600) => (typeof v === "string" ? v.replace(/[–—]/g, ",").trim().slice(0, max) : "");

function numbered(lines: string[]): string {
  return lines.map((l, i) => `[${i + 1}] ${l}`).join("\n");
}

const STYLE = (lang: string) =>
  `Write in ${lang}. Plain words a 13-year-old understands, short sentences, warm and clear like a good teacher. No em dashes or en dashes. Never invent a fact, a name or a source: if you are not sure, leave it out.`;

export async function studyAbout(lines: string[], lang: string, onUsage?: (u: Usage) => void, verified?: string): Promise<StudyAbout> {
  const j = await ask(
    [
      {
        role: "system",
        content:
          `You help a school student who studies a text. Read the whole text and say what it is. Return JSON {"kind": "poem" | "piyyut" | "prayer" | "story" | "article" | "textbook" | "other", "title": "", "author": "", "era": "", "about": "", "literary": true|false}. ` +
          `title, author, era: only when you recognize the text with certainty, else "". about: 2 or 3 short sentences that orient a student before reading: what kind of text, what happens or what it asks for, and the one thing to keep in mind while reading (for example, that it retells a Bible story to ask for mercy). literary: true for poetry, a piyyut, a prayer, a story or any text with figurative language. ` +
          STYLE(lang),
      },
      { role: "user", content: `${verified ? `A teacher's verified overview of this work (follow it, in ${lang}): ${verified}\n\n` : ""}${numbered(lines)}` },
    ],
    700,
    "reader_study_about",
    onUsage,
  );
  return {
    kind: str(j.kind, 30),
    title: str(j.title, 160),
    author: str(j.author, 160),
    era: str(j.era, 80),
    about: str(j.about, 700),
    literary: j.literary === true,
  };
}

function aboutLine(a: StudyAbout): string {
  return [a.kind, a.title, a.author, a.era].filter(Boolean).join(", ") + (a.about ? `. ${a.about}` : "");
}

function parseLines(v: unknown, idx: Set<number>): StudyLine[] {
  const arr = Array.isArray(v) ? v : [];
  const out: StudyLine[] = [];
  for (const x of arr) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const n = Number(o.n);
    if (!Number.isInteger(n) || !idx.has(n - 1)) continue;
    const words = (Array.isArray(o.words) ? o.words : [])
      .map((w) => (w && typeof w === "object" ? { w: str((w as Record<string, unknown>).w, 60), m: str((w as Record<string, unknown>).m, 240) } : null))
      .filter((w): w is StudyWord => !!w && !!w.w && !!w.m)
      .slice(0, 8);
    out.push({ i: n - 1, plain: str(o.plain, 700), source: str(o.source, 300), words });
  }
  return out;
}

const LINE_RULES = (lang: string) =>
  `You help a school student (about 13 to 17) understand a text they study, line by line. You get the WHOLE text, what it is, and the numbers of the lines to explain. Rules:
1. Explain each asked line INSIDE the whole text: who speaks, to whom, what is happening in the story at that point. Never read a line on its own.
2. "plain": what the line says, 1 to 3 short sentences. When the line uses an image, a symbol or a rare old word for a thing, say plainly what it stands for. Name the people the text means (for example Abraham, Isaac, God) instead of "he". Keep the order of events of the text. Say what the line means here, not a general meaning.
3. "source": when the line quotes or echoes a known source (a Bible verse, a prayer, a known saying), the book and chapter and a few words on what it meant there. Else "". Only when you are sure.
4. "words": every word or short phrase of the line a student may not know, or that means something special here: an old form, a word with a suffix (for example בִּנְךָ = your son, דְּבָרוֹ = his word, said in the language you write in), a figure of speech, a name. "w" exactly as written in the line, with its vowel marks; "m" its meaning HERE, a few words in the language you write in: never an English word or an English translation added after it, unless you write in English. At most 6 per line. Words a student surely knows stay out.
5. Old Hebrew poetry, piyyut and prayer often use words in their sense from the Bible, the Temple service or the Mishnah: read them in that sense when the whole text calls for it, and say what the thing was.
6. A hard or old line: give the most likely meaning and do not pretend more certainty than you have.
${STYLE(lang)}
Return JSON {"lines": [{"n": <line number>, "plain": "", "source": "", "words": [{"w": "", "m": ""}]}]} with one item for each asked line, in order.`;

async function explainChunk(all: string[], about: StudyAbout | null, nums: number[], lang: string, onUsage?: (u: Usage) => void, verified?: Map<number, string>): Promise<StudyLine[]> {
  // A teacher's verified reading of a line (lib/reader-gold.ts) is followed, in the asked language.
  const known = nums.filter((n) => verified?.has(n)).map((n) => `[${n + 1}] ${verified?.get(n)}`);
  const j = await ask(
    [
      { role: "system", content: LINE_RULES(lang) },
      { role: "user", content: `${about ? `What the text is: ${aboutLine(about)}\n\n` : ""}The whole text:\n${numbered(all)}\n\nExplain lines: ${nums.map((n) => n + 1).join(", ")}${known.length ? `\n\nA teacher's verified reading of these lines (in Hebrew). Follow it exactly, meaning, source and word meanings, and write it in ${lang}:\n${known.join("\n")}` : ""}` },
    ],
    3200,
    "reader_study_lines",
    onUsage,
  );
  return parseLines(j.lines, new Set(nums));
}

async function checkChunk(all: string[], about: StudyAbout, got: StudyLine[], lang: string, onUsage?: (u: Usage) => void): Promise<StudyLine[]> {
  if (!got.length) return [];
  const shown = got
    .map((l) => `[${l.i + 1}] ${all[l.i]}\nplain: ${l.plain}\nsource: ${l.source || "-"}\nwords: ${l.words.map((w) => `${w.w} = ${w.m}`).join("; ") || "-"}`)
    .join("\n\n");
  const j = await ask(
    [
      {
        role: "system",
        content:
          `You are a strict second reader, a literature teacher who checks another teacher's line notes before a student sees them. You get the whole text, what it is, and the notes for some lines. For each line decide if the note fits the WHOLE text. A note is wrong when it: names the wrong person or thing, reads a word in its everyday sense where the text means something else (for example עַיִן as an eye where the text means a spring of water), reverses a meaning (asks for mercy where the speaker asks for none), tells an event that does not happen in the text, invents or misplaces a source, misses the main point of the line, or gives a word meaning in English (or adds an English translation) when the notes are written in another language. Small wording issues are not errors.\n` +
          `Return JSON {"lines": [{"n": <line number>, "ok": true|false, "problem": "", "plain": "", "source": "", "words": [{"w": "", "m": ""}]}]}, one item per line. For ok:true give only n and ok. For ok:false give the problem in a few words and a full corrected note (plain, source, words) under these rules:\n` +
          LINE_RULES(lang).split("\n").slice(1, -1).join("\n"),
      },
      { role: "user", content: `What the text is: ${aboutLine(about)}\n\nThe whole text:\n${numbered(all)}\n\nThe notes to check:\n${shown}` },
    ],
    3200,
    "reader_study_check",
    onUsage,
  );
  const items = Array.isArray(j.lines) ? (j.lines as Array<Record<string, unknown>>) : [];
  const fixed = parseLines(items.filter((x) => x && x.ok === false), new Set(got.map((l) => l.i)));
  return fixed.filter((l) => l.plain);
}

/** Steps of a study as they finish, so the Reader can show them at once. */
export type StudyHooks = { about?: (a: StudyAbout, lines: number) => void; lines?: (l: StudyLine[]) => void };

/** The whole study of a text: what it is, every line in context, checked. */
export async function buildStudy(sentences: string[], lang: string, onUsage?: (u: Usage) => void, hooks?: StudyHooks, verified?: { about: string; lines: Map<number, string> } | null): Promise<Study> {
  let total = 0;
  const all: string[] = [];
  for (const s of sentences.slice(0, STUDY_MAX_LINES)) {
    if (total + s.length > STUDY_MAX_CHARS) break;
    all.push(s);
    total += s.length;
  }
  const cut = all.length < sentences.length;
  // The overview and the lines start together (Gadi 2026-12-10: faster first
  // lines); every line already sees the whole text, and the second reader,
  // who waits for the overview, checks each line against it.
  const aboutP = studyAbout(all, lang, onUsage, verified?.about);
  const chunks: number[][] = [];
  const asked = all.map((s, i) => ({ s, i })).filter((x) => /\p{L}/u.test(x.s)).map((x) => x.i);
  for (let k = 0; k < asked.length; k += CHUNK) chunks.push(asked.slice(k, k + CHUNK));
  void aboutP.then((a) => hooks?.about?.(a, asked.length)).catch(() => {});
  const done = await Promise.all(
    chunks.map(async (nums) => {
      const got = await explainChunk(all, null, nums, lang, onUsage, verified?.lines).catch(() => [] as StudyLine[]);
      const about = await aboutP;
      const fixes = await checkChunk(all, about, got, lang, onUsage).catch(() => [] as StudyLine[]);
      // A verified line keeps its reading; the second reader does not rewrite it.
      const byI = new Map(fixes.filter((f) => !verified?.lines.has(f.i)).map((f) => [f.i, f]));
      const lines = got.map((l) => byI.get(l.i) ?? l);
      if (lines.length) hooks?.lines?.(lines);
      return { lines, fixed: fixes.map((f) => f.i), checked: got.length > 0 };
    }),
  );
  const about = await aboutP;
  const lines = done.flatMap((d) => d.lines).sort((a, b) => a.i - b.i);
  return { v: 1, about, lines, checked: done.every((d) => d.checked), fixes: done.flatMap((d) => d.fixed).sort((a, b) => a - b), cut };
}

export type ArtScene = { from: number; to: number; caption: string; brief: string };

/** The scenes that illustrate a studied text, at most 8, in the order of the text. */
export async function planScenes(sentences: string[], study: Study, lang: string, onUsage?: (u: Usage) => void): Promise<ArtScene[]> {
  const notes = study.lines.map((l) => `[${l.i + 1}] ${sentences[l.i] ?? ""}\n    ${l.plain}`).join("\n");
  const j = await ask(
    [
      {
        role: "system",
        content:
          `You plan the pictures that help a school student (13 to 17) see a text they study. You get the text with a plain explanation of every line. Split it into 4 to 8 scenes in the order of the text; a scene covers the lines that show one moment or one idea (a poem: about one scene per stanza). For each scene return:
` +
          `"from", "to": its first and last line numbers.
"caption": one or two short sentences in ${lang} that tell the student what the picture shows and what it means in the text. ${STYLE(lang)}
` +
          `"brief": an English brief for the illustrator, 40 to 70 words: who is there, where, what they do, the light and the feeling. Show what the line means, not the words: a metaphor is drawn as its meaning (a crown of wood: the wood carried with honor, softly glowing). Same look for the same person in every scene (say their age, hair, clothes each time). Respectful and modest, gentle, for a school: no violence, no blood, no knife, sword or any weapon anywhere in the picture, no one tied up or hurt, no fire on a person, nothing frightening; for a hard moment draw the moment just after it or a calm symbol of it. No text, letters or numbers in the picture.
` +
          `Return JSON {"scenes": [{"from": 1, "to": 4, "caption": "", "brief": ""}]}.`,
      },
      { role: "user", content: `What the text is: ${aboutLine(study.about)}

The text with its explanations:
${notes}` },
    ],
    2600,
    "reader_art_plan",
    onUsage,
  );
  const max = sentences.length;
  return (Array.isArray(j.scenes) ? j.scenes : [])
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const from = Math.max(1, Math.min(max, Number(o.from) || 1));
      const to = Math.max(from, Math.min(max, Number(o.to) || from));
      return { from: from - 1, to: to - 1, caption: str(o.caption, 400), brief: str(o.brief, 900) };
    })
    .filter((x) => x.caption && x.brief)
    .slice(0, 8);
}

/** "Make the text simple" (Gadi 2026-12-10): the text rewritten line by line in
 *  plain, modern words, in the TEXT's own language (a Hebrew poem in simple
 *  Hebrew), so Gadit stays a reading help and not a translator. Built on the
 *  checked study, so every line keeps the reading the study settled on. */
export async function simplifyText(sentences: string[], study: Study, textLang: string, onUsage?: (u: Usage) => void): Promise<{ i: number; simple: string }[]> {
  const asked = study.lines.map((l) => l.i).filter((i) => /\p{L}/u.test(sentences[i] ?? ""));
  // The note and the meaning of each special word HERE (Gadi 2026-12-10: עֲצֵי עוֹלָה,
  // the wood for the offering, came back as "hurried to go up with the wood").
  const notes = new Map(study.lines.map((l) => [l.i, l.plain + (l.words.length ? `\n    words here: ${l.words.map((w) => `${w.w} = ${w.m}`).join("; ")}` : "")]));
  const chunks: number[][] = [];
  for (let k = 0; k < asked.length; k += 7) chunks.push(asked.slice(k, k + 7));
  const text = sentences.map((s, i) => `[${i + 1}] ${s}${notes.has(i) ? `\n    note: ${notes.get(i)}` : ""}`).join("\n");
  const done = await Promise.all(
    chunks.map(async (nums) => {
      const j = await ask(
        [
          {
            role: "system",
            content:
              `You rewrite a text that a school student studies into simple, modern ${textLang}, line by line, so a 12-year-old reads it easily without a dictionary. You get the whole text, what it is, and a checked note on what each line means. For each asked line write "simple":\n` +
              `1. The meaning the line has in this text (follow the note), the same speaker and the same order of events. A word listed under "words here" has ONLY that meaning in this line: write its meaning in plain words, and never also bring in another sense of the same word or a word that only sounds like it (when "crane" here is the bird, nothing is lifted).\n` +
              `2. Only words a 12-year-old uses every day. Replace EVERY old, rare, poetic or biblical word or phrase with an everyday word, even when the line gets longer; do not keep a hard word from the line and do not keep its old word order. Names stay.\n` +
              `3. Plain full sentences, at most two short ones. Name a person when "he" or "you" would be unclear, and say a person's name instead of a title or a nickname the reader may not know (when "the shepherd boy" means David, write David).\n` +
              `4. When the line quotes someone or gives an order, make clear who speaks to whom (the king says to his servant: ...).\n` +
              `5. Keep the line's strength: never make a person sound crueler, kinder or surer than the line does ("she was strict with him" is not "she was cruel to him"). Say the concrete thing the note names (a river), never a vague word for it (a place).\n` +
              `6. It is the line rewritten, not explained: no "here the poet says", no commentary, no sources. A poem stays a poem: one simple line for each line. Never add anything that is not in the line.\n` +
              `7. No em dashes or en dashes.\n` +
              `Return JSON {"lines": [{"n": <line number>, "simple": ""}]}, one item per asked line.`,
          },
          { role: "user", content: `What the text is: ${aboutLine(study.about)}\n\nThe text with its notes:\n${text}\n\nRewrite lines: ${nums.map((n) => n + 1).join(", ")}` },
        ],
        2000,
        "reader_simple",
        onUsage,
      ).catch(() => ({}) as Record<string, unknown>);
      const idx = new Set(nums);
      return (Array.isArray(j.lines) ? (j.lines as Array<Record<string, unknown>>) : [])
        .map((o) => ({ i: Number(o.n) - 1, simple: str(o.simple, 400) }))
        .filter((x) => idx.has(x.i) && x.simple);
    }),
  );
  return done.flat().sort((a, b) => a.i - b.i);
}

/** "What to take from this text" (Gadi 2026-12-10: "we study in order to use what we
 *  learn"): the text's message, what a student should understand from it, where it
 *  meets their own life today, and one question that asks for their own example.
 *  Built on the checked study, in the interface language. */
export async function takeawayOf(sentences: string[], study: Study, lang: string, onUsage?: (u: Usage) => void): Promise<Takeaway> {
  const notes = study.lines.map((l) => `[${l.i + 1}] ${sentences[l.i] ?? ""}\n    note: ${l.plain}`).join("\n");
  const messages: Msg[] = [
      {
        role: "system",
        content:
          `You help a school student (about 12 to 17) take something real from a text they just studied: we study in order to use what we learn. You get the text, what it is, and a checked note on what every line means. What matters most is how the student can USE it in their own life. Return JSON {"message": "", "life": ["", "", ""], "ask": ""}:\n` +
          `"message": the main message of the WHOLE text in ONE short sentence, at most 30 words, that names what the text is about (its story or subject): what the writer wanted the reader to understand or feel. Build it from the whole text and the notes, not from one line.\n` +
          `"life": the heart of the answer: 3 concrete moments from a student's own life today (school, friends, family, a hard moment, a choice) where they can use this message. Each one is ONE or two short sentences: the moment in a few words, then what to DO there, a real step they could take today. Specific, never a slogan or a moral.\n` +
          `"ask": one open question that asks the student to find an example of the message in their own life.\n` +
          `Rules: Speak of the text's beliefs as the text's ("the poet asks God", "in the story") and never tell the reader what to believe. Take the value under the story, not the act: when a text praises giving up a life, harming someone, dying for a cause or obeying blindly, never offer that as something to do; take the value under it (trust, loyalty, courage, keeping a promise, remembering where you come from), and keep every moment safe and kind. Do not preach: talk like a good teacher with a student. Speak to the reader directly; in Hebrew in the plural (אתם). Every word is in the language you write in: no English word, unless it is quoted from the text. Each item of "life" is a full sentence, never a field name. ` +
          STYLE(lang),
      },
      { role: "user", content: `What the text is: ${aboutLine(study.about)}\n\nThe text with its notes:\n${notes}` },
  ];
  // A broken answer (cut short, a field name in place of a moment, an English
  // word in another language) is asked once more.
  let out: Takeaway = { message: "", understand: [], life: [], ask: "" };
  for (let attempt = 0; attempt < 2; attempt++) {
    const j = await ask(messages, 2400, "reader_takeaway", onUsage);
    const c = cleanTakeaway({ message: str(j.message, 400), understand: [], life: Array.isArray(j.life) ? j.life.map((x: unknown) => str(x, 400)) : [], ask: str(j.ask, 300) }, sentences);
    out = c.takeaway;
    if (c.ok) break;
  }
  return out;
}

/** A field name ("message", "life") came back as one of the life moments,
 *  in isiZulu and in German (found 2026-12-26), and an English word slipped
 *  into a Hebrew question ("lately"). Moments that are a single word go;
 *  the answer is good when 2 moments are left and no stray Latin word sits
 *  in a text written in another script (a word quoted from the text is fine).
 *  Also run on a cached answer, so a bad one is built again. */
export function cleanTakeaway(t: Takeaway, sentences: string[]): { takeaway: Takeaway; ok: boolean } {
  const life = (t.life ?? []).map((x) => (typeof x === "string" ? x.trim() : "")).filter((x) => x && /\s/.test(x) && !/json|message\?/i.test(x)).slice(0, 3);
  const takeaway: Takeaway = { ...t, life };
  const all = [takeaway.message, ...life, takeaway.ask].join(" ");
  const letters = all.match(/\p{L}/gu) ?? [];
  const latin = all.match(/\p{Script=Latin}/gu) ?? [];
  const source = sentences.join(" ").toLowerCase();
  const stray = letters.length > 0 && latin.length / letters.length < 0.5
    && (all.match(/[A-Za-z]{3,}/g) ?? []).some((w) => !source.includes(w.toLowerCase()));
  return { takeaway, ok: !!takeaway.message && life.length >= 2 && !!takeaway.ask && !stray };
}
