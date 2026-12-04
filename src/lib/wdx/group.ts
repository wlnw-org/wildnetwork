// WDX 0.5 group (SPEC 3.1): a groupId is unique within one deployment of one producing system, and a group
// counts at most once per taxon. These helpers apply that rule in code; SQL rollups count
// DISTINCT COALESCE('g|' || deployment_id || '|' || group_id, event_id) within each species (rollups.ts, siteReport.ts).

interface Groupable {
  eventId?: string;
  eventStart?: string;
  deployment?: { deploymentId?: string };
  source?: { system?: string };
  detection?: { scientificName?: string; confidence?: number; individualCount?: number };
  group?: { groupId?: string };
}

/** The key one counted detection is known by: the group (scoped to system + deployment) plus taxon, or null when ungrouped. */
export function groupKey(e: Groupable): string | null {
  const g = e.group?.groupId;
  if (!g) return null;
  return `g|${e.source?.system ?? ""}|${e.deployment?.deploymentId ?? ""}|${g}|${e.detection?.scientificName ?? ""}`;
}

/**
 * One event per taxon per group: the earliest member stands for the group, with the highest confidence and
 * the highest individualCount seen in it. Ungrouped events pass through unchanged, in their original order.
 */
export function collapseGroups<T extends Groupable>(events: T[]): T[] {
  const out: T[] = [];
  const byKey = new Map<string, number>();
  for (const e of events) {
    const k = groupKey(e);
    if (k === null) { out.push(e); continue; }
    const i = byKey.get(k);
    if (i === undefined) { byKey.set(k, out.length); out.push(e); continue; }
    const kept = out[i];
    const first = (e.eventStart ?? "") < (kept.eventStart ?? "") ? e : kept;
    const conf = [kept.detection?.confidence, e.detection?.confidence].filter((c): c is number => typeof c === "number");
    const counts = [kept.detection?.individualCount, e.detection?.individualCount].filter((c): c is number => typeof c === "number");
    out[i] = {
      ...first,
      detection: {
        ...first.detection,
        ...(conf.length ? { confidence: Math.max(...conf) } : {}),
        ...(counts.length ? { individualCount: Math.max(...counts) } : {}),
      },
    };
  }
  return out;
}
