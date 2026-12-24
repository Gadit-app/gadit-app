import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { DuelJoinClient } from "./DuelJoinClient";

/**
 * /duel/<CODE> — the link a player sends to invite someone to a Word Duel
 * (Gadi 2026-10-11). Any signed-in account can join, Basic included.
 */
const PAGE_META: Metadata = {
  title: "Word Duel, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("duel", PAGE_META);
}

export default async function DuelRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DuelJoinClient code={code.replace(/\D/g, "").slice(0, 6)} />;
}
