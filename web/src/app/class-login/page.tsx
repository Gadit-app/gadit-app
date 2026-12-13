import type { Metadata } from "next";
import { ClassLoginClient } from "./ClassLoginClient";

export const metadata: Metadata = {
  title: "Gadit, classroom computer sign-in",
  robots: { index: false, follow: false },
};

/** Signing in a classroom computer with a code from the school dashboard (2026-12-13). */
export default function Page() {
  return <ClassLoginClient />;
}
