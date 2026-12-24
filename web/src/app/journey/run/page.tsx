import type { Metadata } from "next";
import { resolveShareLang, sharePage } from "@/lib/landing-metadata";
import { gamePageTitle } from "@/lib/journey/page-titles";
import { RunClient } from "./RunClient";

/** /journey/run: the run to the fortress. Private, not indexed, not linked yet.
 *  /journey/run?demo=1 is a sample run with nothing read or saved. */
const PAGE_META: Metadata = { title: "The road to the fortress, Gadit", robots: { index: false, follow: false } };

/** The same title, also as the link preview (2026-12-02); in the interface's language (Hebrew QA 2026-12-14, every language 2026-12-24). */
export async function generateMetadata(): Promise<Metadata> {
  return sharePage({ ...PAGE_META, title: await gamePageTitle("run", await resolveShareLang()) });
}

export default async function RunRoute({ searchParams }: { searchParams: Promise<{ demo?: string; topic?: string }> }) {
  const { demo, topic } = await searchParams;
  // ?topic=<id>: a run on the words of a topic picked in Games (words by topic); nothing of the journey is read or saved.
  return <RunClient demo={demo === "1"} topic={typeof topic === "string" ? topic.slice(0, 80) : ""} />;
}
