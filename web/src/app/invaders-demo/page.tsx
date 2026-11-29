// LOCAL ONLY, never committed: both doors with fixed demo data, for the local check.
import { InvadersClient } from "../invaders/InvadersClient";
import data from "./data.json";
import type { ApiData } from "../invaders/InvadersClient";
import type { NqData } from "../invaders/NiqqudDoor";

export default function Page() {
  return <InvadersClient demo={data.words as unknown as ApiData} nqDemo={data.niqqud as unknown as NqData} />;
}
