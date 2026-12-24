import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { WorldMap } from "./WorldMap";

/** /world: the map of word worlds (Gadi 2026-10-30). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25; Hebrew since QA 2026-12-14). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("world", PAGE_META);
}

export default function Page() {
  return <WorldMap />;
}
