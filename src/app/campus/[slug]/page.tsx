import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CampusView from "@/components/CampusView";
import { KIND_LABEL } from "@/lib/campus";
import { loadCampus } from "@/lib/campusData";

// The weekly lists change at most every few minutes (station_weekly is refreshed from the live window).
export const revalidate = 300;
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await loadCampus((await params).slug);
  if (!d) return { title: "Campus not found", robots: { index: false } };
  const { campus, summary } = d;
  const where = [campus.city, campus.state].filter(Boolean).join(", ");
  return {
    title: `${campus.name}: the species we live with`,
    description: `${summary.total} species heard on the ${KIND_LABEL[campus.kind].toLowerCase()} grounds of ${campus.name}${where ? `, ${where}` : ""}, from its own recording station. Part of Campus Chorus on Wildlife Network.`,
    alternates: { canonical: `/campus/${campus.slug}` },
    robots: campus.status === "live" ? undefined : { index: false, follow: true },
  };
}

// Live and sample campuses only. Admins preview drafts at /admin/campus/<slug>, so this page never reads cookies and stays cached.
export default async function CampusPage({ params }: Props) {
  const d = await loadCampus((await params).slug);
  if (!d) notFound();
  return <CampusView d={d} />;
}
