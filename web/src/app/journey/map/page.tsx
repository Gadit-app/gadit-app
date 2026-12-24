import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { gamePageTitle } from "@/lib/journey/page-titles";
import { MapClient } from "./MapClient";

/** /journey/map: the islands of the journey, the monsters met and the trees of the known words. Private, not indexed.
 *  /journey/map?demo=1 is a sample map with nothing read or saved. */
const PAGE_META: Metadata = { title: "My map, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02), in the visitor's language (2026-12-24). */
export async function generateMetadata(): Promise<Metadata> {
  return sharePage({ ...PAGE_META, title: await gamePageTitle("map", await resolveShareLang()) });
}

export default async function MapRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <MapClient demo={demo === "1"} />;
}
