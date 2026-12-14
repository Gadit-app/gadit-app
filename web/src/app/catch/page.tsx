import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { catchCopy } from "./catch-i18n";
import { CatchClient } from "./CatchClient";

/** /catch: Letter Fireflies (Gadi 2026-11-02), open to every player. */
const PAGE_META: Metadata = {
  title: "Letter Fireflies, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02); in the interface's language, the game's own name (QA 2026-12-14). */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await resolveShareLang();
  return sharePage(lang === "en" ? PAGE_META : { ...PAGE_META, title: `${catchCopy(lang).title}, Gadit` });
}

export default function Page() {
  return <CatchClient />;
}
