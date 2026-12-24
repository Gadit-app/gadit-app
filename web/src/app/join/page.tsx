import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { JoinClient } from "./JoinClient";

const PAGE_META: Metadata = {
  title: "Join a family, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("join", PAGE_META);
}

export default function JoinRoute() {
  return <JoinClient />;
}
