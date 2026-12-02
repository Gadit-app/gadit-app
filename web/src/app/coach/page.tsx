import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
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

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function CoachRoute() {
  return <CoachClient />;
}
