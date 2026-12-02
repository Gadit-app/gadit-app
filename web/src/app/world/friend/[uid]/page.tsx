import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { FriendWorld } from "../../FriendWorld";

/** /world/friend/<uid>: an approved friend's world, read only (Gadi 2026-11-01). */
const PAGE_META: Metadata = {
  title: "Word Worlds, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function Page({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  return <FriendWorld uid={uid} />;
}
