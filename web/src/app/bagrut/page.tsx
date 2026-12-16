import type { Metadata } from "next";
import BagrutClient from "./BagrutClient";

export const metadata: Metadata = {
  title: "הכנה לבגרות בספרות, Gadit",
  description: "קוראים שיר עם ניקוד, לומדים את המילים של שאלות הבגרות, ועונים על שאלות כמו בבחינה, עם בדיקה וניקוד.",
  robots: { index: false, follow: false },
};

export default function BagrutPage() {
  return <BagrutClient />;
}
