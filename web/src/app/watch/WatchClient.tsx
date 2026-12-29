"use client";

import Link from "next/link";
import { ToolPage } from "@/components/design/ToolPage";
import { useHref } from "@/lib/href";

/** The same file as the families landing (public/fam/video), so a fix there
 *  reaches both. Bump with FAM_VIDEO_V in app/families/FamiliesLandingClient.tsx. */
const VIDEO_V = 7;

/** /watch: Tom's video, then straight into Gadit. Hebrew (the video is Hebrew). */
export function WatchClient() {
  const href = useHref();
  return (
    <ToolPage active="home" width={720} title="ככה עובדים עם Gadit" sub="שתי דקות, וכל מה שיש לכם ב-Gadit.">
      <div className="wt-wrap" dir="rtl">
        <video
          className="wt-video"
          src={`/fam/video/parents-he-vertical.mp4?v=${VIDEO_V}`}
          poster={`/fam/video/parents-he-vertical.jpg?v=${VIDEO_V}`}
          controls
          playsInline
          preload="metadata"
          width={720}
          height={1280}
        />
        <div className="wt-actions">
          <Link className="wt-go" href={href("/")}>לפתוח את Gadit</Link>
          <Link className="wt-alt" href={href("/family")}>ללוח ההורים</Link>
        </div>
      </div>
      <style>{`
.wt-wrap{display:flex;flex-direction:column;align-items:center;gap:22px;padding:6px 0 40px}
.wt-video{display:block;width:min(400px,100%,calc(80vh * 9 / 16));aspect-ratio:9/16;height:auto;border-radius:18px;box-shadow:0 18px 50px #0b3b3622;background:#0d1b1a;object-fit:cover}
.wt-actions{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.wt-go,.wt-alt{display:inline-flex;align-items:center;min-height:48px;padding:0 26px;border-radius:999px;font-weight:700;font-size:17px;text-decoration:none}
.wt-go{background:#0EA5A5;color:#fff}
.wt-alt{border:1.5px solid #0EA5A5;color:#0b7d7d;background:transparent}
`}</style>
    </ToolPage>
  );
}
