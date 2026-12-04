import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskToJoin, JoinRequests } from "@/components/JoinPanel";
import ProjectAdmin from "@/components/ProjectAdmin";
import ProjectReportForm from "@/components/ProjectReportForm";
import ProjectReportView from "@/components/ProjectReportView";
import ResearchSignIn from "@/components/ResearchSignIn";
import { getSession, orcidUrl } from "@/lib/orcid";
import { NEEDS, getProject, joinState, pendingRequests, projectMembers } from "@/lib/projects";
import { linkableDatasets, projectReport, spotlightChoices } from "@/lib/projectReport";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getProject((await params).id);
  if (!p) return { title: "Project not found" };
  return { title: `${p.title} (project)`, description: ((p.report_published && p.about) || p.question).slice(0, 200), alternates: { canonical: `/projects/${p.id}` } };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await getProject((await params).id);
  if (!p) notFound();
  const target = { project: p.id };
  const [me, members] = await Promise.all([getSession(), projectMembers(p.id)]);
  const isOwner = me?.orcid === p.owner, isMember = members.some((m) => m.orcid === me?.orcid);
  const state = me ? await joinState(target, me.orcid) : null;
  const requests = isOwner ? await pendingRequests(target) : [];
  // The report: everyone once published, the owner and collaborators before that.
  const showReport = p.report_published || isOwner || isMember;
  const [report, linkable] = await Promise.all([
    showReport ? projectReport(p).catch(() => null) : null,
    isOwner ? linkableDatasets(p).catch(() => []) : [],
  ]);
  const hasReport = !!report && !!(p.about || p.methods || p.results || p.stakeholders || report.totals || report.spotlight || report.datasets.length || report.study);
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <nav className="text-sm text-slate-400"><Link href="/projects" className="text-cyan-400 hover:underline">Projects</Link></nav>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100">{p.title}</h1>
        <p className="mt-1 text-sm text-slate-400">{[p.species, p.region, `posted ${p.created}`, !p.open && "closed to new people"].filter(Boolean).join(" · ")}</p>
        <p className="mt-4 whitespace-pre-line">{p.question}</p>
        <p className="mt-4"><span className="text-slate-400">Looking for:</span> {p.needs.map((n) => NEEDS[n] ?? n).join(", ")}</p>
        {p.study_id && <p className="mt-2"><span className="text-slate-400">Live data:</span> <Link href={`/studies/${p.study_id}`} className="text-cyan-400 hover:underline">{p.study_title}</Link></p>}
        <p className="mt-2 text-sm">
          Kept by <a href={orcidUrl(p.owner)} className="text-cyan-400 hover:underline">{p.owner_name}</a>
          {members.map((m) => <span key={m.orcid}>, <a href={orcidUrl(m.orcid)} className="text-cyan-400 hover:underline">{m.name}</a></span>)}.
        </p>
        {report && hasReport && <ProjectReportView p={p} r={report} draft={!p.report_published} />}
        <div className="mt-8"><ResearchSignIn next={`/projects/${p.id}`} /></div>
        {!me && p.open && <p className="mt-2 text-sm text-slate-400"><a href={`/api/auth/orcid?next=/projects/${p.id}`} className="text-cyan-400 hover:underline">Sign in with ORCID</a> to ask to join (ORCID is a free ID for researchers).</p>}
        {me && !isOwner && !isMember && (p.open || state?.request) && <AskToJoin target={target} request={state?.request ?? null} hasEmail={!!state?.hasEmail} />}
        {isOwner && <JoinRequests requests={requests} hasEmail={!!state?.hasEmail} />}
        {me && (isOwner || isMember) && <ProjectAdmin id={p.id} owner={isOwner} open={p.open} myOrcid={me.orcid} />}
        {isOwner && report && (
          <details className="mt-4 rounded-lg border border-cyan-400/20 bg-cyan-400/5 p-4" open={!hasReport}>
            <summary className="cursor-pointer font-semibold text-slate-100">Project page: write the report and link your datasets</summary>
            <ProjectReportForm id={p.id} datasets={linkable} species={spotlightChoices(report)}
              initial={{ about: p.about, methods: p.methods, results: p.results, stakeholders: p.stakeholders, spotlight: p.spotlight,
                published: p.report_published, datasets: report.datasets.map((d) => d.id) }} />
          </details>
        )}
      </div>
    </main>
  );
}
