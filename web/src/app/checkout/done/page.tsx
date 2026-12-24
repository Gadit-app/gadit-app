import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-titles";
import { Suspense } from "react";
import DoneClient from "./DoneClient";

/**
 * /checkout/done — Stripe return_url target for the in-app Payment
 * Element flow. Reads redirect_status from the query and routes the
 * user to the right home (family/schools/general). Account
 * provisioning itself happens in the webhook, not here.
 */

const PAGE_META: Metadata = {
  title: "Checkout | Gadit",
  robots: { index: false, follow: false },
};

/** The tab title and link preview, in the visitor's UI language (2026-12-25). */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("checkout", PAGE_META);
}

export default function CheckoutDonePage() {
  return (
    <Suspense fallback={null}>
      <DoneClient />
    </Suspense>
  );
}
