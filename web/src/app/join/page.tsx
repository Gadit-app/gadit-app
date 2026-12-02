import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { JoinClient } from "./JoinClient";

const PAGE_META: Metadata = {
  title: "Join a family, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function JoinRoute() {
  return <JoinClient />;
}
