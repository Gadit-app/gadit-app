import type { Metadata } from "next";
import { SchoolGuideClient } from "./SchoolGuideClient";

export const metadata: Metadata = {
  title: "Gadit, מדריך לצוות בית הספר",
  robots: { index: false, follow: false },
};

/** The staff guide, open to teachers without an account (Gadi 2026-12-28). */
export default function Page() {
  return <SchoolGuideClient />;
}
