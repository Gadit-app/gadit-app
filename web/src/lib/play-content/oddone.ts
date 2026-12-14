/**
 * Odd one out (מה לא שייך?, 2026-12-13, the Mehadedim scan: "מה יוצא דופן",
 * "שיוך לקבוצה", "מיון והכללה" in readiness and first grade; wave 3 of the
 * council's plan). Four pictures, three of one group and one of another;
 * then the child names the group of the three.
 *
 * The words are the picture words of the sound games' bank (house-style
 * pictures, niqqud checked against Dicta). Groups that come close in meaning
 * (nature and weather, family and jobs, food and nature, body and family)
 * are never set against each other, so the odd one is never in doubt.
 */
import { soundBankWords, type SoundWord } from "./sounds";

/** The name of each group, as the second question offers it. */
export const GROUP_LABEL: Record<string, string> = {
  animals: "בעלי חיים", food: "אוכל", clothes: "בגדים", transport: "כלי תחבורה", body: "חלקי הגוף",
  family: "בני משפחה", colors: "צבעים", jobs: "מקצועות", home: "דברים בבית", weather: "מזג אוויר ועונות",
  nature: "טבע",
};
// "School" (teachers, pupils, lessons and pencils) and "play" (a ball, a team, a prize) mix kinds; they stay out
// (night QA 2026-12-13: a principal among school things looked like the odd one). So do the words that name a group.
// QA 2026-12-14: words of a topic that are not one of the group (a friend is not family, a wing not an animal,
// a traffic light, a ticket and a trip not vehicles, a pocket not clothes, light and dark not colours, a flat not a thing in the home).
const NOT_A_PICTURE_OF_THE_GROUP = new Set(["משפחה", "הורים", "עבודה", "מקצוע", "בגדים", "ירקות", "פירות", "חיה", "צבע", "גוף", "טבע", "רהיטים", "תחבורה", "מזג אוויר",
  "חבר", "ילד", "ילדה", "כנף", "רמזור", "כרטיס", "טיול", "כיס", "בהיר", "כהה", "דירה"]);
const CLOSE: Array<[string, string]> = [["nature", "weather"], ["family", "jobs"], ["food", "nature"], ["body", "family"]];
const close = (a: string, b: string) => a === b || CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export type OddRound = { pictures: SoundWord[]; odd: string; group: string; labels: string[] };
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function oddRounds(count: number): OddRound[] {
  const words = soundBankWords().filter((w) => GROUP_LABEL[w.topic] && !NOT_A_PICTURE_OF_THE_GROUP.has(w.w));
  const byTopic = new Map<string, SoundWord[]>();
  for (const w of words) byTopic.set(w.topic, [...(byTopic.get(w.topic) ?? []), w]);
  const topics = [...byTopic.keys()].filter((t) => (byTopic.get(t) ?? []).length >= 4);
  const used = new Set<string>();
  const out: OddRound[] = [];
  for (const t of shuffle(topics)) {
    if (out.length >= count) break;
    const three = shuffle((byTopic.get(t) ?? []).filter((w) => !used.has(w.w))).slice(0, 3);
    const oddTopic = shuffle(topics.filter((u) => !close(t, u)))[0];
    const odd = oddTopic ? shuffle((byTopic.get(oddTopic) ?? []).filter((w) => !used.has(w.w)))[0] : undefined;
    if (three.length < 3 || !odd) continue;
    [...three, odd].forEach((w) => used.add(w.w));
    const wrong = shuffle(topics.filter((u) => !close(t, u) && u !== oddTopic)).slice(0, 2).map((u) => GROUP_LABEL[u]);
    out.push({ pictures: shuffle([...three, odd]), odd: odd.w, group: GROUP_LABEL[t], labels: shuffle([GROUP_LABEL[t], ...wrong]) });
  }
  return out;
}
