import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { gamePageTitle } from "@/lib/journey/page-titles";
import { InvadersClient } from "./InvadersClient";

/** /invaders: מילים פולשות, in English The Impostor Words (Gadi 2026-11-24). Testers and the admin only for now; not linked yet. */
const PAGE_META: Metadata = {
  title: "The Impostor Words, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02), in the visitor's language (2026-12-24). */
export async function generateMetadata(): Promise<Metadata> {
  return sharePage({ ...PAGE_META, title: await gamePageTitle("invaders", await resolveShareLang()) });
}

export default function Page() {
  return <InvadersClient />;
}
