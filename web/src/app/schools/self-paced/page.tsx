import type { Metadata } from "next";
import { shareMetadata } from "@/lib/landing-metadata";
import { SCHOOLS_OG } from "../page";
import { SelfPacedClient } from "./SelfPacedClient";

/**
 * /schools/self-paced: the Schools page for schools where every learner
 * studies alone at their own pace and looks words up on a tablet (Gadi
 * 2026-12-02). English only, not linked and not indexed until Gadi approves
 * the wording.
 */
export function generateMetadata(): Promise<Metadata> {
  return shareMetadata(SCHOOLS_OG, { noindex: true });
}

export default function SchoolsSelfPacedRoute() {
  return <SelfPacedClient />;
}
