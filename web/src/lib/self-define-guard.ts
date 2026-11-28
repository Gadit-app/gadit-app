/**
 * A definition never contains the word it defines (Gadi 2026-11-28: "כביכול"
 * came back as "כאילו, כביכול, לפי מה שנאמר או נראה"). The prompt already
 * forbids it (rule #6), and the model still does it in about 4% of entries
 * (1,070 of 25,110 cached single words on that day). So the answer is checked
 * in code: when a meaning, or its text for children, holds the word, one small
 * call rewrites only those sentences. The entry is marked selfChecked, so a
 * word is rewritten at most once, also when the rewrite did not manage.
 */
import { logAiUsage, usageFrom, SMART_MODEL } from "@/lib/ai-cost";

type Meaning = { meaning?: string; examples?: unknown; kidsExplanation?: { explanation?: string } | null };
type Result = { word?: string; suggestedWord?: string | null; uncertain?: boolean; selfChecked?: boolean; meanings?: Meaning[] };
type Spot = { i: number; kids: boolean; text: string };

const norm = (s: string) => (s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const tokens = (s: string) => norm(s).split(/[^\p{L}]+/u).filter(Boolean);

/** The headword forms to look for: what was asked and what the model wrote as
 *  the headword. Single words of three letters or more only: a phrase is not
 *  one token, and "של" or "to" cannot be kept out of a sentence. */
function forms(result: Result, headword: string): string[] {
  const out = new Set<string>();
  for (const w of [headword, result?.word ?? ""]) {
    const t = tokens(String(w));
    if (t.length === 1 && [...t[0]].length >= 3) out.add(t[0]);
  }
  return [...out];
}

/** The part of a sentence that explains. A phrase cited in quotation marks, and
 *  the examples after "כמו" / "למשל" / "such as", show the word in use: there
 *  it has to appear ("כמו בביטוי 'feeling blue'", "כמו טרשת עורקים"), and a
 *  rewrite only made those sentences worse in a 24-entry test (2026-11-28). */
const QUOTED = /'[^']{1,80}'|"[^"]{1,80}"|״[^״]{1,80}״|“[^”]{1,80}”|«[^»]{1,80}»|‘[^’]{1,80}’/g;
const EXAMPLES = /(^|[\s,;:(])(כמו|למשל|לדוגמה|כגון|בצירוף|בביטוי|בצירופים|בביטויים|for example|for instance|such as|as in|e\.g\.)(?=[\s:,])[^.;!?]*/gi;
const explaining = (text: string) => (text || "").replace(QUOTED, " ").replace(EXAMPLES, " ");
const holds = (text: string, fs: string[]) => { const t = tokens(explaining(text)); return fs.some((f) => t.includes(f)); };

/** Where the word sits inside its own definition. Empty for the "not found"
 *  and "not sure" answers, which name the word on purpose. */
export function selfDefiningSpots(result: unknown, headword: string): Spot[] {
  const r = result as Result;
  if (!r || !Array.isArray(r.meanings) || r.uncertain === true || String(r.suggestedWord ?? "").trim()) return [];
  const fs = forms(r, headword);
  if (!fs.length) return [];
  const spots: Spot[] = [];
  r.meanings.forEach((m, i) => {
    const ex = Array.isArray(m?.examples) ? m.examples : [];
    if (!ex.some((e) => String(e ?? "").trim())) return; // a notice, not a definition
    if (typeof m?.meaning === "string" && holds(m.meaning, fs)) spots.push({ i, kids: false, text: m.meaning });
    const k = m?.kidsExplanation?.explanation;
    if (typeof k === "string" && holds(k, fs)) spots.push({ i, kids: true, text: k });
  });
  return spots;
}

export function needsSelfDefineFix(result: unknown, headword: string): boolean {
  return (result as Result)?.selfChecked !== true && selfDefiningSpots(result, headword).length > 0;
}

/** Rewrites the sentences that hold the word. A rewrite is taken only when it
 *  is clean; anything else keeps the sentence as it was. Always selfChecked. */
export async function fixSelfDefining<T>(result: T, headword: string, uiLangName: string, timeoutMs = 12000): Promise<T> {
  const r = result as unknown as Result;
  const spots = selfDefiningSpots(r, headword);
  const checked = { ...(r as object), selfChecked: true } as unknown as T;
  if (!spots.length || !process.env.OPENAI_API_KEY) return checked;
  const fs = forms(r, headword);
  const sys = `You edit dictionary definitions. A definition must not contain the word it defines, nor an inflected form of it: a reader who does not know the word learns nothing from it.
The user gives the word and a numbered list of sentences that contain it. Some are marked [child]: those are written for a young child.
For each sentence decide:
A) The word is used to explain itself ("X is...", "one who X", a list of synonyms that includes X, "a kind of X"). REWRITE the sentence so it says exactly the same thing without the word and without any inflected form of it. Use a synonym or describe the thing. Other, different words may stay even when they are related (for "chloride" the word "chlorine" stays).
B) The word is there only as a cited example of use, or as a proper name of something else, and the sentence would lose real information without it: a fixed phrase given as an example ("as in 'feeling blue'"), a compound name ("omega 3"), a place, person or book with the same name (the language Ugaritic "found in the city Ugarit"). Then return the sentence EXACTLY as it was.
Never cut the word out of a full name: "LeBron James" stays whole, so a sentence that needs the full name is case B (dropping an opening "LeBron is..." is still case A).
Never replace the word with a vague pointer such as "this country", "this word", "such a thing", "that element": if you cannot name the thing in other words, it is case B.
Rules for a rewrite:
- Write in ${uiLangName}, same register, about the same length. Add no facts and drop none.
- Do not open by naming the word. Write the meaning directly.
- A [child] sentence stays in very simple words. Never copy the [child] mark into your answer.
- No dashes (— or –): use a comma or a full stop.
Return JSON only: {"texts": ["...", "..."]}, the same number of sentences in the same order.`;
  const user = `Word: ${r.word || headword}\n${spots.map((s, n) => `${n + 1}. ${s.kids ? "[child] " : ""}${s.text}`).join("\n")}`;
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({ model: SMART_MODEL, reasoning_effort: "low", response_format: { type: "json_object" }, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
    });
    if (!res.ok) return checked;
    const data = await res.json();
    const u = usageFrom(data);
    void logAiUsage({ feature: "self_define_fix", model: SMART_MODEL, tokensIn: u.tokensIn, tokensOut: u.tokensOut });
    const texts = (JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as { texts?: unknown }).texts;
    if (!Array.isArray(texts) || texts.length !== spots.length) return checked;
    const meanings = (r.meanings ?? []).map((m) => ({ ...m }));
    let changed = 0;
    spots.forEach((s, n) => {
      const t = typeof texts[n] === "string" ? (texts[n] as string).replace(/^\s*[\[(](for a )?child[\])]\s*/i, "").trim() : "";
      if (!t || holds(t, fs) || t.length > s.text.length * 2 + 40 || t.length < 8) return;
      if (s.kids) meanings[s.i].kidsExplanation = { ...(meanings[s.i].kidsExplanation ?? {}), explanation: t };
      else meanings[s.i].meaning = t;
      changed++;
    });
    if (changed) console.info(`[define] ${changed} of ${spots.length} self-defining sentence(s) rewritten for "${headword}"`);
    return { ...(r as object), meanings, selfChecked: true } as unknown as T;
  } catch {
    return checked;
  }
}
