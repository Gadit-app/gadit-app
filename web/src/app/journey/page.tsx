import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { JourneyClient } from "./JourneyClient";

/** /journey: a profile's word cards (the index). Private, not indexed, not linked yet.
 *  /journey?demo=1 shows a sample index with nothing read or saved. */
const PAGE_META: Metadata = { title: "My cards, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function JourneyRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <JourneyClient demo={demo === "1"} />;
}
