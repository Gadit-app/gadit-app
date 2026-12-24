import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { notFound } from "next/navigation";
import { isWorldId } from "@/lib/world/worlds";
import { WorldClient } from "../WorldClient";

/** /world/<id>: one world of the world game (Gadi 2026-10-30). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("world", PAGE_META);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isWorldId(id)) notFound();
  return <WorldClient worldId={id} />;
}
