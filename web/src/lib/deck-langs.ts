/**
 * The sales decks in public/decks/ (Gadi 2026-08-18): which languages each one
 * exists in. Families and individuals were added in 8 more languages on
 * 2026-12-26 (the 41-language audit); every other interface language opens the
 * English deck.
 */
export type DeckKey = "schools" | "families" | "individuals";

const FAMILY_DECKS = ["he", "en", "ar", "ru", "es", "fr", "pt", "de", "zu", "sw"];
export const DECK_LANGS: Record<DeckKey, string[]> = {
  schools: ["he", "en"],
  families: FAMILY_DECKS,
  individuals: FAMILY_DECKS,
};

/** The deck's file for this interface language. */
export const deckHref = (key: DeckKey, lang: string): string => `/decks/${key}-${DECK_LANGS[key].includes(lang) ? lang : "en"}.html`;
