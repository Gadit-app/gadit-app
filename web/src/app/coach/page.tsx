import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { CoachClient } from "./CoachClient";

/**
 * /coach — a coach's students. A parent grants a coach access to a specific
 * child (in /family); the coach signs in here with that email and enters the
 * child's profile to add words during a lesson. All gating is server-side
 * (the grant), matched by the coach's verified email.
 */
const PAGE_META: Metadata = {
  title: "Coach, Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("coach", PAGE_META);
}

export default function CoachRoute() {
  return <CoachClient />;
}
