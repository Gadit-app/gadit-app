import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { AccountPage } from "./AccountClient";

/**
 * /account — profile + subscription dashboard.
 *
 * Signed-in only (any tier). Anonymous users see the login modal.
 * Indexed: false — no value to search engines.
 */
const PAGE_META: Metadata = {
  title: "Account, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default function AccountRoute() {
  return <AccountPage />;
}
