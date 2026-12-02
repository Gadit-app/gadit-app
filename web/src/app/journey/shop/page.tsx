import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { ShopClient } from "./ShopClient";

/** /journey/shop: looks for the child's runner, paid with the coins of the known words. Private, not indexed. */
const PAGE_META: Metadata = { title: "The shop, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function ShopRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <ShopClient demo={demo === "1"} />;
}
