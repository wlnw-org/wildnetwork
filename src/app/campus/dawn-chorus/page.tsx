import type { Metadata } from "next";
import Link from "next/link";
import DawnView, { DawnHowTo } from "@/components/DawnView";
import { dawnDays, dawnDay, dawnResultsFor, todayIst } from "@/lib/dawnChorus";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Dawn Chorus Day: every campus listens at sunrise",
  alternates: { canonical: "/campus/dawn-chorus" },
  description: "One morning when every Campus Chorus school and college listens to the dawn chorus together, with a live feed and a leaderboard of species heard.",
};

const main = "flex-1 bg-slate-950 text-slate-300";
const wrap = "mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed";

export default async function DawnChorusPage() {
  const days = await dawnDays();
  const today = todayIst();
  // The next published day from today on, else the most recent one.
  const next = [...days].reverse().find((d) => d.day >= today) ?? days[0];
  if (!next) {
    return (
      <main className={main}><div className={wrap}>
        <p className="text-sm"><Link href="/campus" className="text-cyan-400 hover:underline">Campus Chorus</Link></p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-100 sm:text-4xl">Dawn Chorus Day</h1>
        <p className="mt-3">One morning when every Campus Chorus campus listens to the dawn chorus together. The next date will be announced here.</p>
        <DawnHowTo />
      </div></main>
    );
  }
  const d = await dawnDay(next.day);
  const upcoming = next.day > today;
  const results = upcoming || !d ? null : await dawnResultsFor(next.day, d.results);
  const past = days.filter((x) => x.day !== next.day && x.day < today);
  return (
    <main className={main}><div className={wrap}>
      <DawnView day={next} results={results} upcoming={upcoming} />
      {past.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold text-slate-100">Earlier mornings</h2>
          <ul className="mt-3 space-y-1">{past.map((x) => <li key={x.day}><Link href={`/campus/dawn-chorus/${x.day}`} className="text-cyan-400 hover:underline">{x.title}, {x.day}</Link></li>)}</ul>
        </>
      )}
    </div></main>
  );
}
