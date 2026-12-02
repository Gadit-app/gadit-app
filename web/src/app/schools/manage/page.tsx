import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { SchoolsClient } from "../SchoolsClient";

/**
 * /schools/manage — paying-owner-only dashboard for the Schools
 * subscription. Lives here (not at /schools) because /schools is now
 * the public marketing landing page; the dashboard moved to /manage
 * to keep the landing URL clean for SEO and cold outreach.
 *
 * Anonymous and non-school visitors who land here get the same gate
 * the client renders (a soft "you need Schools to manage classrooms"
 * message with a link back to /pricing).
 */
const PAGE_META: Metadata = {
  title: "Schools, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function SchoolsManageRoute() {
  return <SchoolsClient />;
}
