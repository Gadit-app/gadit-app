import type { Metadata } from "next";
import { shareMetadata } from "@/lib/landing-metadata";
import { SelfPacedClient } from "./SelfPacedClient";

/**
 * /schools/self-paced: the Schools page for schools where every learner
 * studies alone at their own pace and looks words up on a tablet (Gadi
 * 2026-12-02). English only, not linked and not indexed until Gadi approves
 * the wording.
 */
/** The link preview says what this page is (Gadi 2026-12-02). */
const SELF_PACED_OG = {
  en: {
    title: "Gadit for Learning Centers · Learners look up any word on their own",
    description: "For learning centers, where every learner studies at their own pace. A learner types a word on a tablet and gets a clear definition at their level, with examples and a picture. Then they go back to their work.",
  },
};

export function generateMetadata(): Promise<Metadata> {
  return shareMetadata(SELF_PACED_OG, { noindex: true });
}

export default function SchoolsSelfPacedRoute() {
  return <SelfPacedClient />;
}
