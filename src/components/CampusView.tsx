import Link from "next/link";
import CopyBlock from "@/components/CopyBlock";
import { AudioProvider, LiveStrip, PlayButton } from "@/components/CampusAudio";
import StreamTools from "@/components/StreamTools";
import { LastHeard } from "@/components/StationFeed";
import { GROUP_LABEL, KIND_LABEL, LEVELS, MONTH_REASON } from "@/lib/campus";
import { currentWeek, type CampusData, type CampusSpecies } from "@/lib/campusData";
import { SITE, speciesSlug } from "@/lib/site";

/** A campus page (/campus/<slug>, and the admin preview of drafts). Never shows people: no teacher or student details. */
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Big({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <p className="text-3xl font-semibold text-slate-100 sm:text-4xl">{n.toLocaleString()}</p>
      <p className="mt-1 text-sm text-slate-400">{label}</p>
    </div>
  );
}

type Photo = { url: string; credit: string | null; license: string | null; page: string | null };

function PhotoCredit({ photo }: { photo?: Photo }) {
  if (!photo?.credit) return null;
  return (
    <p className="text-[10px] text-slate-500 [overflow-wrap:anywhere]">
      Photo: {photo.page ? <a href={photo.page} className="hover:underline">{photo.credit}</a> : photo.credit}{photo.license ? ` (${photo.license})` : ""}
    </p>
  );
}

function SpeciesCard({ s, photo, isNew, slug }: { s: CampusSpecies; photo?: Photo; isNew: boolean; slug: string }) {
  return (
    <li className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
      <Link href={`/species/${speciesSlug(s.sci)}`} className="block hover:bg-white/5">
        <div className="relative aspect-[4/3] bg-slate-900">
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo.url} alt={s.name ?? s.sci} width={400} height={300} loading="lazy" className="h-full w-full object-cover" />
            : <div className="flex h-full items-center justify-center text-xs text-slate-600">No picture yet</div>}
          {isNew && <span className="absolute left-2 top-2 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-semibold text-slate-950">New this week</span>}
        </div>
        <div className="p-3">
          <p className="font-medium text-slate-100 [overflow-wrap:anywhere]">{s.name ?? <i>{s.sci}</i>}</p>
          {s.name && <p className="text-xs italic text-slate-400 [overflow-wrap:anywhere]">{s.sci}</p>}
          <p className="mt-2 text-xs text-slate-400">First heard {day(s.first)}</p>
          <p className="text-xs text-slate-400">Heard in {s.weeks} {s.weeks === 1 ? "week" : "weeks"}</p>
        </div>
      </Link>
      <div className="space-y-1.5 px-3 pb-3">
        <PlayButton target={{ kind: "campus", slug }} sci={s.sci} label={s.name ?? s.sci} />
        <PhotoCredit photo={photo} />
      </div>
    </li>
  );
}

/** A highlighted species (mascot, bird of the month): photo, title lines, play button. */
function Feature({ kicker, title, sub, sci, photo, slug, children }: { kicker: string; title: string; sub: string; sci: string; photo?: Photo; slug: string; children?: React.ReactNode }) {
  const italic = title === sci; // no common name known: the scientific name, in italics
  return (
    <div className="flex gap-4 rounded-2xl border border-cyan-400/30 bg-cyan-400/5 p-4">
      <Link href={`/species/${speciesSlug(sci)}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-900 sm:h-28 sm:w-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photo.url} alt={title} width={112} height={112} className="h-full w-full object-cover" /> : null}
      </Link>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-xs uppercase tracking-widest text-cyan-300">{kicker}</p>
        <p className={`text-lg font-semibold leading-tight text-slate-100 [overflow-wrap:anywhere] ${italic ? "italic" : ""}`}>{title}</p>
        <p className="text-sm text-slate-400 [overflow-wrap:anywhere]">{sub}</p>
        {children}
        <PlayButton target={{ kind: "campus", slug }} sci={sci} label={title} />
        <PhotoCredit photo={photo} />
      </div>
    </div>
  );
}

export default function CampusView({ d }: { d: CampusData }) {
  const { campus, stations, list, summary, photos, feed, newest, month, mascotFacts } = d;
  const nameOf = (sci: string) => list.species.find((s) => s.sci === sci)?.name ?? null;
  const week = currentWeek();
  const where = [campus.city, campus.state].filter(Boolean).join(", ");
  const { level, next, needed } = summary.level;
  const fresh = list.species.filter((s) => s.first === week);
  const groups = [...new Set(list.species.map((s) => s.grp))];
  const url = `${SITE}/campus/${campus.slug}`;
  const shareText = `This week ${campus.name} heard ${summary.birdsThisWeek} bird species. See the species we live with at wlnw.org/campus/${campus.slug} #CampusChorus`;
  const levelIndex = level ? LEVELS.findIndex((l) => l.key === level.key) : -1;
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <AudioProvider>
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <p className="text-sm"><Link href="/campus" className="text-cyan-400 hover:underline">Campus Chorus</Link></p>
        {campus.status === "sample" && (
          <p role="note" className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            Sample page. This is what a school or college page looks like, made from a real Wildlife Network station. <Link href="/campus#register" className="underline">Register your campus</Link> to get your own.
          </p>
        )}
        {campus.status === "draft" && (
          <p role="note" className="mt-4 rounded-lg border border-slate-500/30 bg-slate-500/10 p-3 text-sm text-slate-200">Draft: only admins can see this page.</p>
        )}

        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-100 [overflow-wrap:anywhere] sm:text-4xl">{campus.name}</h1>
            <p className="mt-2 text-slate-400">{KIND_LABEL[campus.kind]}{where ? ` · ${where}` : ""}</p>
            {campus.website && <p className="mt-1 text-sm"><a href={campus.website} className="text-cyan-400 hover:underline [overflow-wrap:anywhere]" rel="noreferrer">{campus.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a></p>}
          </div>
          <div className={`shrink-0 rounded-2xl border p-4 text-center sm:w-52 ${level ? "border-cyan-400/40 bg-cyan-400/10" : "border-white/10 bg-white/5"}`}>
            {level ? (
              <>
                <p className="text-xs uppercase tracking-widest text-cyan-300">Level {levelIndex + 1} of {LEVELS.length}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-100">{level.name}</p>
                <p className="mt-1 text-xs text-slate-400">{next ? `${needed} more species to ${next.name}` : "The highest level"}</p>
              </>
            ) : (
              <>
                <p className="text-xs uppercase tracking-widest text-slate-400">On the way to</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{next?.name}</p>
                <p className="mt-1 text-xs text-slate-400">{needed} more species</p>
              </>
            )}
          </div>
        </div>

        <LiveStrip target={{ kind: "campus", slug: campus.slug }} initial={feed} initialNewest={newest} />

        {(campus.mascot || month) && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {campus.mascot && (
              <Feature kicker="Our campus mascot" title={campus.mascot.name ?? nameOf(campus.mascot.sci) ?? campus.mascot.sci}
                sub={[campus.mascot.name ? nameOf(campus.mascot.sci) ?? campus.mascot.sci : null,
                  mascotFacts ? `heard in ${mascotFacts.weeksThisYear} ${mascotFacts.weeksThisYear === 1 ? "week" : "weeks"} this year` : null,
                  mascotFacts?.lastWeek ? `last heard the week of ${day(mascotFacts.lastWeek)}` : null].filter(Boolean).join(" · ")}
                sci={campus.mascot.sci} photo={photos[campus.mascot.sci]} slug={campus.slug}>
                {campus.mascot.note && <p className="text-sm italic text-slate-300">&ldquo;{campus.mascot.note}&rdquo;</p>}
              </Feature>
            )}
            {month && (
              <Feature kicker={`Bird of the month · ${new Date().toLocaleString("en-GB", { month: "long", timeZone: "UTC" })}`}
                title={nameOf(month.sci) ?? month.sci} sub={MONTH_REASON[month.reason]} sci={month.sci} photo={photos[month.sci]} slug={campus.slug} />
            )}
          </div>
        )}

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Big n={summary.total} label="species heard since the station started" />
          <Big n={summary.thisWeek} label="species this week" />
          <Big n={summary.newThisWeek} label="new this week" />
          <Big n={summary.weeks} label={summary.weeks === 1 ? "week listening" : "weeks listening"} />
        </div>
        {summary.firstWeek && <p className="mt-2 text-xs text-slate-500">Listening since the week of {day(summary.firstWeek)}. A species counts once the station is confident about it at least once.</p>}

        {campus.about && <p className="mt-8 whitespace-pre-line">{campus.about}</p>}

        {fresh.length > 0 && (
          <>
            <h2 className="mt-10 text-xl font-semibold text-slate-100">New this week</h2>
            <p className="mt-1 text-sm text-slate-400">Heard on campus for the first time this week.</p>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {fresh.map((s) => <SpeciesCard key={s.sci} s={s} photo={photos[s.sci]} isNew slug={campus.slug} />)}
            </ul>
          </>
        )}

        <h2 className="mt-10 text-xl font-semibold text-slate-100">The species we live with</h2>
        {list.species.length === 0 && list.protectedCount === 0 ? (
          <p className="mt-2 text-slate-400">Nothing yet. Species appear here after the station&apos;s first confident detections.</p>
        ) : (
          <p className="mt-1 text-sm text-slate-400">Every species the station has heard with confidence, most often heard first.</p>
        )}
        {groups.map((g) => {
          const rows = list.species.filter((s) => s.grp === g);
          return (
            <section key={g} className="mt-6">
              <h3 className="font-semibold text-slate-100">{GROUP_LABEL[g] ?? "Others"} <span className="font-normal text-slate-500">({rows.length})</span></h3>
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {rows.map((s) => <SpeciesCard key={s.sci} s={s} photo={photos[s.sci]} isNew={s.first === week} slug={campus.slug} />)}
              </ul>
            </section>
          );
        })}
        {list.protectedCount > 0 && (
          <p className="mt-6 rounded-lg border border-white/10 bg-white/5 p-3 text-sm">
            {list.protectedCount} protected {list.protectedCount === 1 ? "species" : "species"}, not named. Some species are at risk from poaching or disturbance, so we count them but never name them against a place. <Link href="/help/site/protected-species" className="text-cyan-400 hover:underline">Why</Link>
          </p>
        )}

        <h2 className="mt-10 text-xl font-semibold text-slate-100">Our {stations.length === 1 ? "station" : "stations"}</h2>
        {stations.length === 0 ? <p className="mt-2 text-slate-400">No station is connected yet.</p> : (
          <ul className="mt-3 space-y-2">
            {stations.map((s) => (
              <li key={s.id} className="rounded-lg border border-white/10 bg-white/5 p-3">
                <Link href={`/stations/${s.slug}`} className="font-medium text-cyan-400 hover:underline [overflow-wrap:anywhere]">{s.name ?? s.id.split(":").slice(1).join(":")}</Link>
                <p className="text-sm text-slate-400"><LastHeard iso={s.lastHeard} /></p>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-10 text-xl font-semibold text-slate-100">Share</h2>
        <p className="mt-1 text-sm text-slate-400">Link to this page:</p>
        <CopyBlock wrap>{url}</CopyBlock>
        <p className="text-sm text-slate-400">Ready to post:</p>
        <CopyBlock wrap>{shareText}</CopyBlock>
        <p className="mt-3">
          <a href={`/campus/${campus.slug}/card`} download={`${campus.slug}-campus-chorus.png`} className="inline-block rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Download this week&apos;s card</a>
        </p>

        <StreamTools base={`/campus/${campus.slug}`} />

        <p className="mt-10 text-sm text-slate-500">
          Campus pages show the species the stations heard, never people. Human speech is filtered on the station itself and is never stored, uploaded or published.
          Station positions are rounded to about 1 km, and teacher and student details are never shown. <Link href="/campus" className="text-cyan-400 hover:underline">About Campus Chorus</Link>
        </p>
      </div>
      </AudioProvider>
    </main>
  );
}
