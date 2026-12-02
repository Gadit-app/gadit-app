import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { TeacherByCodeClient } from "./TeacherByCodeClient";

/**
 * /t/<CODE> — teacher-by-code classroom insights.
 *
 * Gadi 2026-08-03: teachers have no accounts (the Schools SKU has no
 * student or teacher logins by design). The principal shares this
 * per-classroom link and the teacher sees ONLY their own class's
 * insights — language map, stuck words, a private support signal —
 * with no login. Same Kahoot-style trust model as /c/<CODE>: the code
 * is the key.
 */
const PAGE_META: Metadata = {
  title: "Class insights, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function TeacherByCodeRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <TeacherByCodeClient code={code} />;
}
