"use client";

import { SchoolsGlobalLanding } from "../SchoolsGlobalLanding";
import enSelfPaced from "../i18n/en-self-paced";

/** The self-paced Schools page: English only until the wording is approved. */
export function SelfPacedClient() {
  return <SchoolsGlobalLanding copy={enSelfPaced} lang="en" selfPaced />;
}
