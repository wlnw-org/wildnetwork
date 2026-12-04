import Link from "next/link";
import type { ReactNode } from "react";
import HeroImage from "@/components/HeroImage";
import { TR } from "@/components/TR";
import WeeklyBars from "@/components/WeeklyBars";
import { LICENSES } from "@/lib/datasets";
import type { Project } from "@/lib/projects";
import type { ProjectReport, SpeciesLine } from "@/lib/projectReport";
import { methodSentences } from "@/lib/projectStats";
import { speciesSlug } from "@/lib/site";

const H2 = "mt-8 mb-2 text-xl font-semibold text-slate-100";
const fmt = (n: number) => n.toLocaleString("en");
const name = (s: Pick<SpeciesLine, "scientific_name" | "vernacular">) => s.vernacular ?? s.scientific_name;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** The published view of a project: a short report built from the owner's text and the project's live datasets. */
export default function ProjectReportView({ p, r, draft }: { p: Project; r: ProjectReport; draft: boolean }) {
  const live = r.datasets.filter((d) => d.status === "live");
  const checks = live.reduce((a, d) => (d.checks ? { passed: a.passed + d.checks.passed + d.checks.unchecked, confirmed: a.confirmed + d.checks.confirmed,
    left: a.left + d.checks.flagged + d.checks.rejected, any: true } : a), { passed: 0, confirmed: 0, left: 0, any: false });
  const from = r.axis[0], to = r.axis.at(-1);
  const sp = r.spotlight;
  return (
    <section className="mt-8 border-t border-white/10 pt-6">
      {draft && <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-200"><TR k="Draft: only you and your collaborators can see this report. Tick **Show this report to everyone** below to publish it." /></p>}

      {p.about && <><h2 className={H2}><TR k="About" /></h2><p className="whitespace-pre-line">{p.about}</p></>}

      {(r.totals || r.study) && (
        <>
          <h2 className={H2}><TR k="In numbers" /></h2>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {r.totals && <>
              <Figure label={<TR k="Species recorded" />} value={fmt(r.totals.species)} />
              <Figure label={<TR k="Records" />} value={fmt(r.totals.records)} />
              <Figure label={<TR k="Recording sites" />} value={fmt(r.totals.sites)} />
              {r.totals.first && <Figure label={<TR k="Dates" />} value={<TR k="{from} to {to}" v={{ from: r.totals.first, to: r.totals.last ?? r.totals.first }} />} small />}
            </>}
            {r.study && r.study.cells > 0 && <Figure label={<TR k="Areas watched in the last 12 weeks" />} value={`${r.study.watchedCells} / ${r.study.cells}`} />}
          </dl>
        </>
      )}

      {p.results && <><h2 className={H2}><TR k="Key results" /></h2><p className="whitespace-pre-line">{p.results}</p></>}

      {r.activity.length > 0 && from && to && (
        <>
          <h2 className={H2}><TR k="Activity per species" /></h2>
          <p className="mb-3 text-sm text-slate-400"><TR k="Records per week, {from} to {to}. Each row is scaled to that species' busiest week." v={{ from, to }} /></p>
          <ul className="space-y-2">
            {r.activity.map((s) => (
              <li key={s.scientific_name} className="grid grid-cols-[minmax(8rem,12rem)_1fr_4rem] items-center gap-3 text-sm">
                <Link href={`/species/${speciesSlug(s.scientific_name)}`} className="truncate hover:text-cyan-300" title={s.scientific_name}>{name(s)}</Link>
                <WeeklyBars weeks={s.weeks ?? []} label={`${name(s)}: ${fmt(s.n)} records, ${from} to ${to}`} />
                <span className="text-right tabular-nums text-slate-400">{fmt(s.n)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {sp && (
        <>
          <h2 className={H2}><TR k="Species spotlight" /></h2>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            {sp.media?.imageUrl && (
              <figure className="mb-3">
                <HeroImage src={sp.media.imageUrl} alt={`${name(sp)} (${sp.scientific_name})`} className="max-h-72 w-full rounded-md bg-slate-900 object-contain" />
                {(sp.media.attribution || sp.media.license) && <figcaption className="mt-1 text-xs text-slate-400"><TR k="Image: {credit}" v={{ credit: [sp.media.attribution, sp.media.license].filter(Boolean).join(", ") }} /></figcaption>}
              </figure>
            )}
            <h3 className="text-lg font-semibold text-slate-100">
              <Link href={`/species/${speciesSlug(sp.scientific_name)}`} className="hover:text-cyan-300">{name(sp)}</Link>
              {sp.vernacular && <i className="ml-2 text-sm font-normal text-slate-400">{sp.scientific_name}</i>}
            </h3>
            {sp.media?.extract && <p className="mt-1 text-sm text-slate-300">{sp.media.extract.length > 400 ? `${sp.media.extract.slice(0, 400).replace(/\s+\S*$/, "")}...` : sp.media.extract}</p>}
            <p className="mt-3 text-sm text-slate-400">
              {sp.from === "datasets"
                ? <TR k="{n} records in this project's datasets. Records per week:" v={{ n: fmt(sp.n) }} />
                : <TR k="{n} records in the study area over the last year. Records per week:" v={{ n: fmt(sum(sp.weeks)) }} />}
            </p>
            <WeeklyBars weeks={sp.weeks} height={56} className="mt-2 text-slate-400" label={`${name(sp)}: records per week, ${sp.axis[0]} to ${sp.axis.at(-1)}`} />
            <p className="mt-1 flex justify-between text-xs text-slate-500"><span>{sp.axis[0]}</span><span>{sp.axis.at(-1)}</span></p>
          </div>
        </>
      )}

      {(p.methods || live.length > 0) && (
        <>
          <h2 className={H2}><TR k="Methods" /></h2>
          {p.methods && <p className="whitespace-pre-line">{p.methods}</p>}
          {methodSentences(live).map((m, i) => <p key={i} className="mt-2"><TR k={m.k} v={m.v} /></p>)}
          {live.length > 0 && <p className="mt-2"><TR k="Every record was compared with other records of the same species nearby at the same time of year. Records that did not fit were left out unless a reviewer confirmed them." /></p>}
          {checks.any && <p className="mt-2 text-sm text-slate-400"><TR k="{passed} records passed the checks, {confirmed} were confirmed by a reviewer and {left} were left out." v={{ passed: fmt(checks.passed), confirmed: fmt(checks.confirmed), left: fmt(checks.left) }} /></p>}
        </>
      )}

      {p.stakeholders && <><h2 className={H2}><TR k="Stakeholders" /></h2><p className="whitespace-pre-line">{p.stakeholders}</p></>}

      {r.study && r.study.top.length > 0 && (
        <>
          <h2 className={H2}><TR k="Most recorded in the study area, last 8 weeks" /></h2>
          <p className="mb-2 text-sm"><Link href={`/studies/${r.study.id}`} className="text-cyan-400 hover:underline">{r.study.title}</Link></p>
          <ul className="columns-1 text-sm sm:columns-2">
            {r.study.top.map((s) => (
              <li key={s.scientific_name} className="break-inside-avoid py-0.5">
                <Link href={`/species/${speciesSlug(s.scientific_name)}`} className="hover:text-cyan-300">{name(s)}</Link>
                <span className="text-slate-400"> · {fmt(s.n)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {r.species.length > r.activity.length && (
        <details className="mt-6">
          <summary className="cursor-pointer text-slate-200"><TR k="All species in the datasets" /></summary>
          <ul className="mt-2 columns-1 text-sm sm:columns-2">
            {r.species.map((s) => (
              <li key={s.scientific_name} className="break-inside-avoid py-0.5">
                <Link href={`/species/${speciesSlug(s.scientific_name)}`} className="hover:text-cyan-300">{name(s)}</Link>
                <span className="text-slate-400"> · {fmt(s.n)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {r.hidden > 0 && (
        <p className="mt-4 rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-slate-300">
          <TR k="**Locations hidden for protected species.** Protected species counted but not named here: {n}." v={{ n: r.hidden }} />
        </p>
      )}

      {r.datasets.length > 0 && (
        <>
          <h2 className={H2}><TR k="The data" /></h2>
          <ul className="text-sm">
            {r.datasets.map((d) => (
              <li key={d.id} className="py-0.5">
                <Link href={`/datasets/${d.id}`} className="text-cyan-400 hover:underline">{d.title}</Link>
                <span className="text-slate-400"> · {LICENSES[d.license] ?? d.license}{d.status !== "live" && <> · <TR k="not counted yet" /></>}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-slate-400"><TR k="Each dataset has its own page with a citation and a download of its records." /></p>
        </>
      )}
    </section>
  );
}

function Figure({ label, value, small }: { label: ReactNode; value: ReactNode; small?: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className={`${small ? "text-sm" : "text-2xl"} font-semibold tabular-nums text-slate-100`}>{value}</dd>
    </div>
  );
}
