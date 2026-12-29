"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useHref } from "@/lib/href";
import { ToolPage } from "@/components/design/ToolPage";
import { StaffGuide } from "@/components/school/StaffGuide";
import { SCHOOL_GUIDE_OPEN } from "@/lib/school-guide";
import { PREVIEW_LOCAL } from "@/lib/preview-games";

/** /school-guide: the staff guide as a short course, for teachers (no
 *  account needed) and anyone the principal sends the link to. Until Gadi
 *  approves it, only ?preview=1 shows it; anyone else goes home. */
export function SchoolGuideClient() {
  const router = useRouter();
  const href = useHref();
  const [allowed, setAllowed] = useState<boolean | null>(SCHOOL_GUIDE_OPEN || PREVIEW_LOCAL ? true : null);

  useEffect(() => {
    if (allowed !== null) return;
    const ok = new URLSearchParams(window.location.search).get("preview") === "1";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the address
    setAllowed(ok);
    if (!ok) router.replace(href("/"));
  }, [allowed, router, href]);

  if (!allowed) return null;
  return (
    <ToolPage active="schools" width={960}>
      <StaffGuide who="teacher" />
    </ToolPage>
  );
}
