import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import DawnCountdown from "@/components/DawnCountdown";
import { DAWN, type DawnDay, type DawnResults } from "@/lib/dawnChorus";

const long = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const hhmm = (iso: string, tz: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz });

/** How to take part, shown before the day. */
export function DawnHowTo() {
  return (
    <>
      <h2 className="mt-10 text-xl font-semibold text-slate-100">How to take part</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li>Keep your campus station running the night before, with power and internet. Check it on your station page.</li>
        <li>Students listen outside from {DAWN.studentsFrom} to {DAWN.studentsTo} local time and note what they hear. The station listens from {DAWN.from} to {DAWN.to}.</li>
        <li>Watch this page: every campus&apos;s detections appear in one live feed, with a leaderboard of species heard that morning.</li>
        <li>Afterwards the results stay here for good, so you can compare next year.</li>
      </ol>
      <p className="mt-3 text-sm text-slate-400">Not a Campus Chorus campus yet? <Link href="/campus#register" className="text-cyan-400 hover:underline">Register your campus</Link>.</p>
    </>
  );
}

export default function DawnView({ day, results, upcoming }: { day: DawnDay; results: DawnResults | null; upcoming: boolean }) {
  const where = results?.allIndia ? "across India" : "across all campuses";
  return (
    <>
      <p className="text-sm"><Link href="/campus" className="text-cyan-400 hover:underline">Campus Chorus</Link> · <Link href="/campus/dawn-chorus" className="text-cyan-400 hover:underline">Dawn Chorus Day</Link></p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-100 sm:text-4xl">{day.title}</h1>
      <p className="mt-2 text-slate-400">{long(day.day)}, {DAWN.from} to {DAWN.to} local time at each campus</p>
      {upcoming ? (
        <>
          <DawnCountdown day={day.day} />
          <DawnHowTo />
        </>
      ) : !results ? (
        <p className="mt-6 text-slate-400">The results for this morning were not kept.</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-4">
              <p className="text-3xl font-semibold text-slate-100 sm:text-4xl">{results.total}</p>
              <p className="mt-1 text-sm text-slate-300">species heard {where} this morning</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-3xl font-semibold text-slate-100 sm:text-4xl">{results.campuses.length}</p>
              <p className="mt-1 text-sm text-slate-400">{results.campuses.length === 1 ? "campus listening" : "campuses listening"}</p>
            </div>
          </div>
          {!results.stored && <AutoRefresh />}
          {!results.stored && <p className="mt-2 text-xs text-slate-500">Live: this page updates every minute until the morning is over everywhere.</p>}

          <h2 className="mt-10 text-xl font-semibold text-slate-100">Leaderboard</h2>
          {results.campuses.length === 0 ? <p className="mt-2 text-slate-400">No campus has reported yet.</p> : (
            <ol className="mt-3 space-y-2">
              {results.campuses.map((c, i) => (
                <li key={c.slug} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-white/10 bg-white/5 p-3">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="mr-2 text-slate-500">{i + 1}.</span>
                    <Link href={`/campus/${c.slug}`} className="font-medium text-cyan-400 hover:underline">{c.name}</Link>
                    <span className="text-sm text-slate-400"> · {[c.city, c.state].filter(Boolean).join(", ")}</span>
                  </span>
                  <span className="text-sm text-slate-200">{c.species} species{c.protectedSpecies ? ` (${c.protectedSpecies} protected, not named)` : ""}</span>
                </li>
              ))}
            </ol>
          )}

          {results.feed.length > 0 && (
            <>
              <h2 className="mt-10 text-xl font-semibold text-slate-100">{results.stored ? "What was heard" : "Live feed"}</h2>
              <ul className="mt-3 divide-y divide-white/5 rounded-lg border border-white/10 bg-white/[0.03]">
                {results.feed.map((r, i) => (
                  <li key={`${r.t}-${i}`} className="flex flex-wrap items-baseline gap-x-3 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 text-slate-100 [overflow-wrap:anywhere]">{r.sci ? r.common ?? <i>{r.sci}</i> : <span className="text-slate-400">A protected species (not named)</span>}</span>
                    <Link href={`/campus/${r.slug}`} className="text-xs text-slate-400 hover:text-cyan-300">{r.campus}</Link>
                    <span className="text-xs text-slate-500">{hhmm(r.t, results.campuses.find((c) => c.slug === r.slug)?.tz ?? DAWN.defaultTz)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
