import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { WorldMap } from "./WorldMap";

/** /world: the map of word worlds (Gadi 2026-10-30). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02); in Hebrew on the Hebrew interface (QA 2026-12-14). */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await resolveShareLang();
  return sharePage(lang === "he" ? { ...PAGE_META, title: "עולמות המילים, Gadit" } : PAGE_META);
}

export default function Page() {
  return <WorldMap />;
}
