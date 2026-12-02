import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { CatchClient } from "./CatchClient";

/** /catch: Letter Fireflies (Gadi 2026-11-02), open to every player. */
const PAGE_META: Metadata = {
  title: "Letter Fireflies, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function Page() {
  return <CatchClient />;
}
