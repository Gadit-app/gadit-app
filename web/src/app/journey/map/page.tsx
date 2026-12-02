import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { MapClient } from "./MapClient";

/** /journey/map: the islands of the journey, the monsters met and the trees of the known words. Private, not indexed.
 *  /journey/map?demo=1 is a sample map with nothing read or saved. */
const PAGE_META: Metadata = { title: "My map, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function MapRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <MapClient demo={demo === "1"} />;
}
