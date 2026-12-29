import type { Metadata } from "next";
import { WatchClient } from "./WatchClient";

export const metadata: Metadata = {
  title: "Gadit, ככה זה עובד",
  robots: { index: false, follow: false },
};

/** Tom's two-minute video for subscribers (Gadi 2026-12-29: people pay and
 *  don't use it because they don't know what they have). The email to every
 *  subscriber links here. */
export default function Page() {
  return <WatchClient />;
}
