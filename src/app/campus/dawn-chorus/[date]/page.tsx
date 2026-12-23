import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DawnView from "@/components/DawnView";
import { dawnDay, dawnResultsFor, todayIst } from "@/lib/dawnChorus";

export const revalidate = 60;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }): Promise<Metadata> {
  const d = await dawnDay((await params).date);
  if (!d) return { title: "Dawn Chorus Day", robots: { index: false } };
  return { title: `${d.title}, ${d.day}`, alternates: { canonical: `/campus/dawn-chorus/${d.day}` }, description: `Species heard by Campus Chorus schools and colleges on the morning of ${d.day}.` };
}

/** One Dawn Chorus Day, kept as a permanent results page. */
export default async function DawnChorusDate({ params }: { params: Promise<{ date: string }> }) {
  const d = await dawnDay((await params).date);
  if (!d) notFound();
  const upcoming = d.day > todayIst();
  const results = upcoming ? null : await dawnResultsFor(d.day, d.results);
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <DawnView day={d} results={results} upcoming={upcoming} />
      </div>
    </main>
  );
}
