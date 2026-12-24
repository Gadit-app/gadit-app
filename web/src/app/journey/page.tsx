import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { gamePageTitle } from "@/lib/journey/page-titles";
import { JourneyClient } from "./JourneyClient";

/** /journey: a profile's word cards (the index). Private, not indexed, not linked yet.
 *  /journey?demo=1 shows a sample index with nothing read or saved. */
const PAGE_META: Metadata = { title: "My cards, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02), in the visitor's language (2026-12-24). */
export async function generateMetadata(): Promise<Metadata> {
  return sharePage({ ...PAGE_META, title: await gamePageTitle("index", await resolveShareLang()) });
}

export default async function JourneyRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <JourneyClient demo={demo === "1"} />;
}
