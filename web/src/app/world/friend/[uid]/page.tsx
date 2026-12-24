import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { FriendWorld } from "../../FriendWorld";

/** /world/friend/<uid>: an approved friend's world, read only (Gadi 2026-11-01). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("world", PAGE_META);
}

export default async function Page({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  return <FriendWorld uid={uid} />;
}
