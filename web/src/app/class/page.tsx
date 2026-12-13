import type { Metadata } from "next";
import { ClassHubClient } from "./ClassHubClient";

export const metadata: Metadata = {
  title: "Gadit, in class",
  robots: { index: false, follow: false },
};

/** The "בכיתה" hub of a school's classroom computers (2026-12-13). */
export default function Page() {
  return <ClassHubClient />;
}
