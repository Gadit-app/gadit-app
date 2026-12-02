import type { Metadata } from "next";
import { sharePage } from "@/lib/landing-metadata";
import { TeacherClassroomClient } from "./TeacherClassroomClient";

/**
 * /classroom/<id> — teacher view for one classroom.
 *
 * Shows the classroom code prominently (so the teacher can post it on
 * the board), the most recent words searched by the class, and an
 * export option. Only the school owner can open this page — auth
 * gating happens in the client.
 */
const PAGE_META: Metadata = {
  title: "Classroom, Gadit",
  robots: { index: false, follow: false },
};

/** The same title, also as the link preview (2026-12-02). */
export function generateMetadata(): Promise<Metadata> {
  return sharePage(PAGE_META);
}

export default async function ClassroomTeacherRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TeacherClassroomClient classroomId={id} />;
}
