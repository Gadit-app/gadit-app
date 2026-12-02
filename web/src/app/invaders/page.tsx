import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { InvadersClient } from "./InvadersClient";

/** /invaders: מילים פולשות, in English The Impostor Words (Gadi 2026-11-24). Testers and the admin only for now; not linked yet. */
const PAGE_META: Metadata = {
  title: "The Impostor Words, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function Page() {
  return <InvadersClient />;
}
