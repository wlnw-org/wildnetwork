import { sql } from "@/lib/db";
import { sameOrigin } from "@/lib/orcid";
import { CAMPUS_STATUSES, KINDS, REG_STATUSES, cleanSlug, mascotError, stationRefs } from "@/lib/campus";
import { campusSpecies, isCampusAdmin } from "@/lib/campusData";
import { loadStations, nameable } from "@/lib/stations";

const no = (error: string, status = 400) => Response.json({ error }, { status, headers: { "cache-control": "private, no-store" } });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * /admin/campus actions (maintainer only, fresh ORCID sign-in, same origin). Body:
 * { action: "status", id, status } sets a registration's status;
 * { action: "save", id?, registrationId?, name, slug, kind, city, state, website, about, stations, status } creates or edits a campus;
 * { action: "mascot", id, sci (empty clears), name, note } sets the mascot (one of the campus's own named species);
 * { action: "dawn", day, title } creates or renames a Dawn Chorus Day; { action: "dawnPublish", day, published } shows or hides it.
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
    if (["dawn-chorus"].includes(slug)) return no(`The slug "${slug}" is reserved.`);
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
  if (b.action === "mascot") {
    if (!Number.isInteger(b.id)) return no("Bad campus.");
    const sci = text(b.sci, 120);
    if (!sci) {
      await sql`UPDATE campuses SET mascot_sci = NULL, mascot_name = NULL, mascot_note = NULL WHERE id = ${b.id as number}`;
      return Response.json({ ok: true });
    }
    const [c] = await sql<{ station_ids: string[] }[]>`SELECT station_ids FROM campuses WHERE id = ${b.id as number}`;
    if (!c) return no("No such campus.", 404);
    const stations = await loadStations(c.station_ids);
    const own = (await campusSpecies(stations.map((s) => s.id))).species.map((s) => s.sci);
    const err = mascotError(sci, own, (n) => !nameable(n));
    if (err) return no(err);
    await sql`UPDATE campuses SET mascot_sci = ${sci}, mascot_name = ${text(b.name, 60) || null}, mascot_note = ${text(b.note, 280) || null} WHERE id = ${b.id as number}`;
    return Response.json({ ok: true });
  }

  if (b.action === "dawn" || b.action === "dawnPublish") {
    const day = text(b.day, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) return no("Pick a date.");
    if (b.action === "dawn") {
      const title = text(b.title, 120) || "Dawn Chorus Day";
      await sql`INSERT INTO dawn_chorus_days (day, title) VALUES (${day}, ${title}) ON CONFLICT (day) DO UPDATE SET title = EXCLUDED.title`;
    } else {
      await sql`UPDATE dawn_chorus_days SET published = ${b.published === true} WHERE day = ${day}`;
    }
    return Response.json({ ok: true });
  }

  return no("Unknown action.");
}
