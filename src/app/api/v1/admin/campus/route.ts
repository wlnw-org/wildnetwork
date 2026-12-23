import { sql } from "@/lib/db";
import { sameOrigin } from "@/lib/orcid";
import { CAMPUS_STATUSES, KINDS, REG_STATUSES, cleanSlug, stationRefs } from "@/lib/campus";
import { isCampusAdmin } from "@/lib/campusData";
import { loadStations } from "@/lib/stations";

const no = (error: string, status = 400) => Response.json({ error }, { status, headers: { "cache-control": "private, no-store" } });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * /admin/campus actions (maintainer only, fresh ORCID sign-in, same origin). Body:
 * { action: "status", id, status } sets a registration's status;
 * { action: "save", id?, registrationId?, name, slug, kind, city, state, website, about, stations, status } creates or edits a campus.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return no("Wrong origin.", 403);
  if (!(await isCampusAdmin())) return no("Sign in again as the maintainer.", 403);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return no("Body must be JSON."); }

  if (b.action === "status") {
    if (!REG_STATUSES.includes(b.status as never) || !Number.isInteger(b.id)) return no("Bad status.");
    await sql`UPDATE campus_registrations SET status = ${b.status as string} WHERE id = ${b.id as number}`;
    return Response.json({ ok: true });
  }

  if (b.action === "save") {
    const name = text(b.name, 150), slug = cleanSlug(text(b.slug, 80) || name);
    const kind = KINDS.includes(b.kind as never) ? (b.kind as string) : null;
    const status = CAMPUS_STATUSES.includes(b.status as never) ? (b.status as string) : null;
    const about = text(b.about, 600) || null, website = text(b.website, 200) || null;
    if (!name || !slug || !kind || !status) return no("Name, slug, kind and status are needed.");
    if (website && !/^https?:\/\/[^\s]+\.[^\s]+$/.test(website)) return no("The website should start with https://");
    const asked = stationRefs(text(b.stations, 2000));
    const found = await loadStations(asked);
    const missing = asked.filter((id) => !found.some((s) => s.id === id));
    if (missing.length) return no(`No public station page for: ${missing.join(", ")}. Check the id, or whether it is a test station.`);
    const ids = found.map((s) => s.id);
    const row = { name, slug, kind, city: text(b.city, 80) || null, state: text(b.state, 80) || null, website, about, station_ids: ids, status };
    const id = Number.isInteger(b.id) ? (b.id as number) : null;
    try {
      const [saved] = id
        ? await sql<{ id: number; slug: string }[]>`UPDATE campuses SET ${sql(row)} WHERE id = ${id} RETURNING id, slug`
        : await sql<{ id: number; slug: string }[]>`INSERT INTO campuses ${sql(row)} RETURNING id, slug`;
      if (!saved) return no("No such campus.", 404);
      if (Number.isInteger(b.registrationId)) await sql`UPDATE campus_registrations SET campus_id = ${saved.id} WHERE id = ${b.registrationId as number}`;
      return Response.json({ ok: true, id: saved.id, slug: saved.slug, stations: ids });
    } catch (e) {
      return no(/unique/i.test(String(e)) ? `The slug "${slug}" is taken.` : "Could not save.");
    }
  }
  return no("Unknown action.");
}
