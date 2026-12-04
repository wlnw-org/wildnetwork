import { sql } from "@/lib/db";
import { getSession, sameOrigin } from "@/lib/orcid";
import { getProject } from "@/lib/projects";
import { linkableDatasets } from "@/lib/projectReport";
import { REPORT_LIMITS, cleanText } from "@/lib/projectStats";
import { isSensitiveName } from "@/lib/sensitiveTaxa";

/**
 * Change a project. Body: { action: "open", on } | { action: "delete" } | { action: "removeMember", orcid }
 * | { action: "report", about, methods, results, stakeholders, spotlight, datasets: string[], published }.
 * Owner only (a member may remove themselves).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const me = await getSession();
  if (!me) return Response.json({ error: "Sign in with ORCID first." }, { status: 401 });
  const p = await getProject((await params).id);
  if (!p) return Response.json({ error: "No such project." }, { status: 404 });
  let b: { action?: string; on?: boolean; orcid?: string; about?: unknown; methods?: unknown; results?: unknown; stakeholders?: unknown;
    spotlight?: unknown; datasets?: unknown; published?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: "Body must be JSON." }, { status: 400 }); }
  if (b.action === "removeMember" && (b.orcid === me.orcid || p.owner === me.orcid)) {
    await sql`DELETE FROM project_members WHERE project_id = ${p.id} AND orcid = ${b.orcid ?? ""}`;
    return Response.json({ ok: true });
  }
  if (p.owner !== me.orcid) return Response.json({ error: "Only the project's owner can do that." }, { status: 403 });
  if (b.action === "open") { await sql`UPDATE projects SET open = ${b.on === true} WHERE id = ${p.id}`; return Response.json({ ok: true }); }
  if (b.action === "report") {
    const spotlight = cleanText(b.spotlight, REPORT_LIMITS.SPOTLIGHT);
    if (spotlight && isSensitiveName(spotlight)) return Response.json({ error: "That species is protected, so it is never named on a public page. Please choose another." }, { status: 400 });
    const wanted = Array.isArray(b.datasets) ? [...new Set(b.datasets.map(String))] : [];
    if (wanted.length > REPORT_LIMITS.DATASETS) return Response.json({ error: `Link up to ${REPORT_LIMITS.DATASETS} datasets.` }, { status: 400 });
    const allowed = new Set((await linkableDatasets(p)).map((d) => d.id));
    if (wanted.some((id) => !allowed.has(id))) return Response.json({ error: "You can link only your own datasets or your collaborators'." }, { status: 400 });
    await sql.begin(async (tx) => {
      await tx`UPDATE projects SET about = ${cleanText(b.about)}, methods = ${cleanText(b.methods)}, results = ${cleanText(b.results)},
        stakeholders = ${cleanText(b.stakeholders)}, spotlight = ${spotlight}, report_published = ${b.published === true} WHERE id = ${p.id}`;
      await tx`DELETE FROM project_datasets WHERE project_id = ${p.id} AND NOT (dataset_id = ANY(${wanted}))`;
      for (const id of wanted) await tx`INSERT INTO project_datasets (project_id, dataset_id) VALUES (${p.id}, ${id}) ON CONFLICT DO NOTHING`;
    });
    return Response.json({ ok: true });
  }
  if (b.action === "delete") { await sql`DELETE FROM projects WHERE id = ${p.id}`; return Response.json({ ok: true }); }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}
