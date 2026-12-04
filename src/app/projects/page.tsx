import type { Metadata } from "next";
import Link from "next/link";
import DirectoryMap from "@/components/DirectoryMap";
import { DIRECTORY_MIN, bigEnough, type DirectoryPoint } from "@/lib/directory";
import { projectTotals } from "@/lib/directoryData";
import { NEEDS, listProjects } from "@/lib/projects";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects",
  description: "Open wildlife research questions looking for collaborators: ecology, species identification, field recordings, local knowledge, statistics and code.",
  alternates: { canonical: "/projects" },
};

export default async function Projects({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  const active = need && need in NEEDS ? need : undefined;
  const [rows, totals] = await Promise.all([listProjects(active), projectTotals()]);
  // On the map: a published report and enough records of its own (src/lib/directory.ts). Everyone else is listed only.
  const onMap = new Set(rows.filter((p) => p.report_published && totals[p.id]?.point && bigEnough(totals[p.id].records)).map((p) => p.id));
  const points: DirectoryPoint[] = rows.filter((p) => onMap.has(p.id)).map((p) => ({
    ...totals[p.id].point!, kind: "project", title: p.title, href: `/projects/${p.id}`, records: totals[p.id].records,
  }));
  const fmt = (n: number) => n.toLocaleString("en-GB");
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm ${on ? "border-cyan-400 text-cyan-300" : "border-white/15 text-slate-400 hover:border-white/30"}`;
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <nav className="text-sm text-slate-400"><Link href="/research" className="text-cyan-400 hover:underline">Research</Link> / Projects</nav>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-100">Projects</h1>
          <Link href="/projects/new" className="rounded-md bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400">Post a project</Link>
        </div>
        <p className="mt-3">Questions that researchers want help with. The first ones are starter questions from the Wildlife Network team. Ask to join one, or post your own (signing in uses ORCID, a free researcher ID).</p>
        {points.length > 0 && (
          <section aria-labelledby="projects-map">
            <h2 id="projects-map" className="sr-only">Projects on the map</h2>
            <DirectoryMap points={points} />
            <p className="mt-2 text-sm text-slate-400">
              {points.length === 1 ? "1 project is" : `${fmt(points.length)} projects are`} on the map: those with a public report and at least {fmt(DIRECTORY_MIN.RECORDS)} records of their own.
              {rows.length > points.length && ` The other ${fmt(rows.length - points.length)} are listed below with their totals.`} Each dot is the middle of a project&apos;s records, never closer than its datasets allow, and protected species are left out.
            </p>
          </section>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/projects" className={chip(!active)}>All</Link>
          {Object.entries(NEEDS).map(([k, v]) => <Link key={k} href={`/projects?need=${k}`} className={chip(active === k)}>{v}</Link>)}
        </div>
        {rows.length === 0 ? (
          <p className="mt-6 rounded-lg border border-white/10 bg-white/5 p-4">Nothing here yet. <Link href="/projects/new" className="text-cyan-400 hover:underline">Post the first one</Link>.</p>
        ) : (
          <ul className="mt-6 space-y-2">
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="block rounded-lg border border-white/10 bg-white/5 px-4 py-3 hover:border-cyan-400/50">
                  <span className="block font-medium text-slate-100">{p.title}{!p.open && <span className="ml-2 text-sm font-normal text-slate-400">closed</span>}</span>
                  <span className="block text-sm text-slate-400">Looking for: {p.needs.map((n) => NEEDS[n] ?? n).join(", ")}</span>
                  <span className="block text-sm text-slate-400">{[p.species, p.region, p.owner_name, p.created].filter(Boolean).join(" · ")}</span>
                  {totals[p.id]?.records > 0 && (
                    <span className="block text-sm text-slate-400">
                      {fmt(totals[p.id].records)} records, {fmt(totals[p.id].species)} species, {totals[p.id].datasets === 1 ? "1 dataset" : `${totals[p.id].datasets} datasets`}
                      {onMap.has(p.id) && <span className="ml-2 text-cyan-300">on the map</span>}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
