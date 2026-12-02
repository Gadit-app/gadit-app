import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { WorldMap } from "./WorldMap";

/** /world: the map of word worlds (Gadi 2026-10-30). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function Page() {
  return <WorldMap />;
}
