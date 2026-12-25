import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { loadStations, stationSlug } from "@/lib/stations";
import { milestones, type Milestones, type WeekRow } from "@/lib/milestones";
import { isSensitiveTaxon } from "@/lib/sensitiveTaxa";
import { hashIp } from "@/lib/auth";
import { clientIp } from "@/lib/devices";
import { getSession } from "@/lib/orcid";
import { CLAIM_COOKIE, CLAIM_DAYS, CLAIMS_PER_HOUR, claimSecret, cleanIds, decodeClaims, encodeClaims, onlineState, pausedForever, type OnlineState } from "@/lib/stationClaims";

/** Server side of /stations/mine: the claimed device ids from the signed cookie, and what the owner sees for each. */

// No secret set: no claims are trusted (claimSecret throws), so the browser holds no stations.
const cookieClaims = async () => { try { return decodeClaims((await cookies()).get(CLAIM_COOKIE)?.value, claimSecret()); } catch { return []; } };

/**
 * This browser's stations, plus (when signed in with ORCID) the ones saved to that iD. Stations added on this browser
 * are saved to the iD as soon as the person is signed in, so the list follows them to any device.
 */
export async function getClaims(): Promise<string[]> {
  const local = await cookieClaims();
  const s = await getSession().catch(() => null);
  if (!s) return local;
  const saved = (await sql<{ device_id: string }[]>`
    SELECT device_id FROM orcid_stations WHERE orcid = ${s.orcid} ORDER BY added_at DESC`).map((r) => r.device_id);
  const missing = local.filter((id) => !saved.includes(id));
  if (missing.length) await saveToAccount(s.orcid, missing);
  return cleanIds([...local, ...saved]);
}

async function saveToAccount(orcid: string, ids: string[]) {
  await sql`INSERT INTO orcid_stations (orcid, device_id)
            SELECT ${orcid}, id FROM devices WHERE id = ANY(${ids}) ON CONFLICT DO NOTHING`;
}

/** Remembers the list on this browser, and keeps the signed-in ORCID iD's saved list the same (added and forgotten). */

/**
 * Counts one key check from this address (wrong keys included, so key checks cannot be used to guess keys).
 * False when the address is over CLAIMS_PER_HOUR.
 */
export async function countClaimAttempt(req: Request): Promise<boolean> {
  const ipHash = hashIp("station-claim", clientIp(req));
  await sql`DELETE FROM station_claim_attempts WHERE at < now() - interval '1 day'`;
  const [{ n }] = await sql<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM station_claim_attempts WHERE ip_hash = ${ipHash} AND at > now() - interval '1 hour'`;
  if (n >= CLAIMS_PER_HOUR) return false;
  await sql`INSERT INTO station_claim_attempts (ip_hash) VALUES (${ipHash})`;
  return true;
}

export const claimCookieOptions = { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: CLAIM_DAYS * 86_400 } as const;

export async function setClaims(ids: string[], forgotten?: string) {
  const s = await getSession().catch(() => null);
  if (s) {
    if (forgotten) await sql`DELETE FROM orcid_stations WHERE orcid = ${s.orcid} AND device_id = ${forgotten}`;
    if (ids.length) await saveToAccount(s.orcid, ids);
  }
  const c = await cookies();
  if (!ids.length) { c.delete(CLAIM_COOKIE); return; }
  c.set(CLAIM_COOKIE, encodeClaims(ids, claimSecret()), claimCookieOptions);
}

export interface MyDevice {
  id: string; name: string; model: string; test: boolean; alertsPausedUntil: string | null; alertsPausedForever: boolean;
  lastHeard: string | null; stationUrl: string | null; health: Record<string, unknown> | null; healthAt: string | null;
  /** online, off (no health report for a while) or never reported. Devices without health reports count as never. */
  state: OnlineState;
  /** Private milestones from the station's weekly species lists (null for test stations and stations not yet sending). */
  milestones: Milestones | null;
}

/** Milestones for one station: its weekly species lists and the arrival dates of its 5 degree area (last ~7 months). */
async function stationMilestones(deploymentId: string): Promise<Milestones | null> {
  const [d] = await sql<{ lat: number; lon: number }[]>`SELECT latitude AS lat, longitude AS lon FROM deployments WHERE id = ${deploymentId}`;
  if (!d) return null;
  const [rows, arrivals] = await Promise.all([
    sql<{ week: string; sci: string; name: string | null }[]>`
      SELECT w.week::text AS week, w.scientific_name AS sci, w.vernacular_name AS name
      FROM station_weekly w LEFT JOIN species_group g USING (scientific_name)
      WHERE w.deployment_id = ${deploymentId} AND COALESCE(g.is_species, true)`,
    sql<{ sci: string; name: string | null; week: string }[]>`
      SELECT scientific_name AS sci, vernacular_name AS name, arrival_week::text AS week FROM phenology
      WHERE cell_lat = ${Math.floor(d.lat / 5) * 5} AND cell_lon = ${Math.floor(d.lon / 5) * 5}
        AND arrival_week >= CURRENT_DATE - 210 AND COALESCE(arrival_support, 1) >= 0.5`,
  ]);
  if (!rows.length) return null;
  const sensitive = (sci: string) => isSensitiveTaxon([sci, sci.split(" ")[0]]);
  const weekRows: WeekRow[] = rows.map((r) => ({ ...r, sensitive: sensitive(r.sci) }));
  return milestones(weekRows, arrivals.filter((a) => !sensitive(a.sci)));
}

export async function loadMyDevices(ids: string[]): Promise<MyDevice[]> {
  if (!ids.length) return [];
  const rows = await sql<{ id: string; name: string; model: string; test: boolean; paused: Date | null; deployment_id: string | null; last_status_at: Date | null; last_test: Date | null; s: Record<string, unknown> | null }[]>`
    SELECT d.id, d.name, d.model, d.test, CASE WHEN d.alerts_paused_until > now() THEN d.alerts_paused_until END AS paused,
           -- Linked when the device last pushed (since 21 Nov 2026); before that, the station of the same source and name.
           COALESCE(d.deployment_id, (SELECT x.id FROM deployments x WHERE x.source_system = d.source_system AND x.name = d.name
                                      ORDER BY x.last_seen DESC LIMIT 1)) AS deployment_id, d.last_status_at, d.last_status AS s,
           (SELECT MAX(event_start) FROM test_events t WHERE t.device_id = d.id) AS last_test
    FROM devices d WHERE d.id = ANY(${ids})`;
  const stations = await loadStations(rows.map((r) => r.deployment_id).filter((x): x is string => !!x)).catch(() => []);
  const ms = await Promise.all(rows.map((r) => (r.deployment_id && !r.test ? stationMilestones(r.deployment_id).catch(() => null) : null)));
  const out = rows.map((r, i) => {
    const st = r.deployment_id ? stations.find((s) => s.id === r.deployment_id) : undefined;
    const heard = [r.last_status_at, r.last_test, st?.lastHeard ? new Date(st.lastHeard) : null]
      .filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    return {
      id: r.id, name: r.name, model: r.model, test: r.test, alertsPausedUntil: r.paused?.toISOString() ?? null, alertsPausedForever: pausedForever(r.paused),
      lastHeard: heard?.toISOString() ?? null, stationUrl: st ? `/stations/${stationSlug(st.id)}` : null,
      health: r.s, healthAt: r.last_status_at?.toISOString() ?? null, state: onlineState(r.last_status_at),
      milestones: ms[i],
    };
  });
  return out.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
