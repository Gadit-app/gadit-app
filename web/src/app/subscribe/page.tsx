import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { SubscribeClient } from "./SubscribeClient";

const PAGE_META: Metadata = {
  title: "Gadit plans",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

/** App Store plans in the iOS app (SubscribeClient). */
export default function SubscribePage() {
  return <SubscribeClient />;
}
