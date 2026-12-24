import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { gamePageTitle } from "@/lib/journey/page-titles";
import { ShopClient } from "./ShopClient";

/** /journey/shop: looks for the child's runner, paid with the coins of the known words. Private, not indexed. */
const PAGE_META: Metadata = { title: "The shop, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02), in the visitor's language (2026-12-24). */
export async function generateMetadata(): Promise<Metadata> {
  return sharePage({ ...PAGE_META, title: await gamePageTitle("shop", await resolveShareLang()) });
}

export default async function ShopRoute({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <ShopClient demo={demo === "1"} />;
}
