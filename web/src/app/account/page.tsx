import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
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

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("account", PAGE_META);
}

export default function AccountRoute() {
  return <AccountPage />;
}
