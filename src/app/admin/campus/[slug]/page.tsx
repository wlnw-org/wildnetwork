import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CampusView from "@/components/CampusView";
import { isCampusAdmin, loadCampus } from "@/lib/campusData";

export const metadata: Metadata = { title: "Campus preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Admin preview of any campus page, drafts included. */
export default async function CampusPreview({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await isCampusAdmin())) notFound();
  const d = await loadCampus((await params).slug, true);
  if (!d) notFound();
  return <CampusView d={d} />;
}
