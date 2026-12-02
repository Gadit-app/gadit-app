import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { notFound } from "next/navigation";
import { isWorldId } from "@/lib/world/worlds";
import { WorldClient } from "../WorldClient";

/** /world/<id>: one world of the world game (Gadi 2026-10-30). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isWorldId(id)) notFound();
  return <WorldClient worldId={id} />;
}
