import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { TesterPayClient } from "./TesterPayClient";

/** /tester: a game tester's monthly pay (Gadi 2026-11-02). */
const PAGE_META: Metadata = {
  title: "My monthly pay, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function Page() {
  return <TesterPayClient />;
}
