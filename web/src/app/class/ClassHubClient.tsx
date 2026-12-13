"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useHref } from "@/lib/href";
import { ToolPage } from "@/components/design/ToolPage";
import { ClassHub } from "@/components/classroom/ClassHub";
import { CLASSROOM_LOGIN_PATH } from "@/lib/classroom-account";

/** /class: the hub of the school's classroom computers, also open to the
 *  principal (2026-12-13). Signed out, it leads to the computer sign-in. */
export function ClassHubClient() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const href = useHref();
  useEffect(() => {
    if (!loading && !user) router.replace(href(CLASSROOM_LOGIN_PATH));
  }, [loading, user, router, href]);
  return (
    <ToolPage active="class" width={1080}>
      <ClassHub />
    </ToolPage>
  );
}
