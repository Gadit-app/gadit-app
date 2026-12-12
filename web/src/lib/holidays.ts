/**
 * The next Jewish holiday (2026-12-12, the Mehadedim scan: holiday pages in
 * every grade; wave 2 of the council's plan). The subjects catalog holds a
 * key-word topic per holiday (the "חגים" card, simple words for the young);
 * this finds the one that is on now or comes within three weeks,
 * from the Hebrew calendar the browser knows (Intl, ca-hebrew), so the
 * games can offer "words for Purim" without a date table to keep up.
 */
type Holiday = { he: string; month: string[]; day: number; days: number; topic: string };
const HOLIDAYS: Holiday[] = [
  { he: "ראש השנה", month: ["Tishri"], day: 1, days: 2, topic: "cur-195b54c641" },
  { he: "סוכות", month: ["Tishri"], day: 15, days: 8, topic: "cur-396b585a73" },
  { he: "חנוכה", month: ["Kislev"], day: 25, days: 8, topic: "cur-d952e7a545" },
  { he: "ט\"ו בשבט", month: ["Shevat"], day: 15, days: 1, topic: "cur-3a80375a6f" },
  { he: "פורים", month: ["Adar", "Adar II"], day: 14, days: 2, topic: "cur-0cda9cebfe" },
  { he: "פסח", month: ["Nisan"], day: 15, days: 7, topic: "cur-6b72b750f9" },
  { he: "יום העצמאות", month: ["Iyar"], day: 5, days: 1, topic: "cur-4843a2c8eb" },
  { he: "שבועות", month: ["Sivan"], day: 6, days: 1, topic: "cur-3a5f4960dd" },
];
const AHEAD = 21;

/** The holiday that is on now or starts within three weeks, with its topic. */
export function nextHoliday(today: Date): { name: string; topic: string } | null {
  let fmt: Intl.DateTimeFormat;
  try { fmt = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric" }); } catch { return null; }
  for (let off = -8; off <= AHEAD; off++) {
    const d = new Date(today.getTime() + off * 86400000);
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    const h = HOLIDAYS.find((x) => x.month.includes(parts.month) && Number(parts.day) === x.day);
    if (h && off + h.days > 0) return { name: h.he, topic: h.topic };
  }
  return null;
}
