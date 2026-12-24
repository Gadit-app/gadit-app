import { loadPack } from "@/lib/lang-pack";
import { JOURNEY_PACK } from "./journey-i18n";
import { INV_PACK } from "@/app/invaders/inv-i18n";

/**
 * The tab title (and link preview) of the journey's pages and The Impostor
 * Words in the visitor's language (Gadi 2026-12-24: every game in every
 * language). Hebrew and English are written here; the other languages read
 * the screen's own title from their copy file. Always "<title>, Gadit".
 */
type Page = "index" | "run" | "map" | "shop" | "invaders";
const HE: Record<Page, string> = { index: "הקלפים שלי", run: "הדרך למבצר", map: "המפה שלי", shop: "החנות", invaders: "מילים פולשות" };
const EN: Record<Page, string> = { index: "My cards", run: "The road to the fortress", map: "My map", shop: "The shop", invaders: "The Impostor Words" };

export async function gamePageTitle(page: Page, lang: string): Promise<string> {
  const name = lang === "he" ? HE[page] : lang === "en" ? EN[page] : await localTitle(page, lang);
  return `${name ?? EN[page]}, Gadit`;
}

async function localTitle(page: Page, lang: string): Promise<string | null> {
  try {
    if (page === "invaders") {
      await loadPack(INV_PACK, lang);
      const t = INV_PACK.data[lang]?.invaders?.title;
      return typeof t === "string" ? t : null;
    }
    await loadPack(JOURNEY_PACK, lang);
    const f = JOURNEY_PACK.data[lang];
    // The map and the shop are named by the links of the cards screen.
    const t = page === "map" ? f?.index?.map : page === "shop" ? f?.index?.shop : f?.[page]?.title;
    return typeof t === "string" ? t : null;
  } catch { return null; }
}
