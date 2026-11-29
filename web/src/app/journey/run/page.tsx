import type { Metadata } from "next";
import { RunClient } from "./RunClient";

/** /journey/run: the run to the fortress. Private, not indexed, not linked yet.
 *  /journey/run?demo=1 is a sample run with nothing read or saved. */
export const metadata: Metadata = { title: "The road to the fortress, Gadit", robots: { index: false, follow: false } };

export default async function RunRoute({ searchParams }: { searchParams: Promise<{ demo?: string; topic?: string }> }) {
  const { demo, topic } = await searchParams;
  // ?topic=<id>: a run on the words of a topic picked in Games (words by topic); nothing of the journey is read or saved.
  return <RunClient demo={demo === "1"} topic={typeof topic === "string" ? topic.slice(0, 80) : ""} />;
}
