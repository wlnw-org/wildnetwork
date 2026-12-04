import { tx } from "./body";

/**
 * Pure helpers for the published project page (src/lib/projectReport.ts): the week axis of the activity charts, series on
 * that axis, keeping protected species out of public lists, and the plain sentences that say how records were made.
 */
export const REPORT_LIMITS = { TEXT: 3000, SPOTLIGHT: 120, DATASETS: 10, ACTIVITY_SPECIES: 8, WEEKS: 52, SPECIES_LIST: 40 };

const DAY = 86_400_000;
/** Monday (UTC) of the week holding the day, as YYYY-MM-DD: the same weeks as Postgres date_trunc('week'). */
export function mondayOf(day: string): string {
  const t = Date.parse(`${day.slice(0, 10)}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - dow * DAY).toISOString().slice(0, 10);
}

/** Weeks from the first to the last day, at most `max` of them (the newest are kept). */
export function weekAxis(first: string | null, last: string | null, max: number = REPORT_LIMITS.WEEKS): string[] {
  if (!first || !last) return [];
  const end = Date.parse(`${mondayOf(last)}T00:00:00Z`);
  const start = Math.max(Date.parse(`${mondayOf(first)}T00:00:00Z`), end - (max - 1) * 7 * DAY);
  const out: string[] = [];
  for (let t = start; t <= end; t += 7 * DAY) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** Counts placed on the axis; weeks without records are 0, weeks off the axis are dropped. */
export function onAxis(axis: string[], rows: { week: string; n: number }[]): number[] {
  const at = new Map(axis.map((w, i) => [w, i]));
  const out = axis.map(() => 0);
  for (const r of rows) {
    const i = at.get(r.week.slice(0, 10));
    if (i !== undefined) out[i] += r.n;
  }
  return out;
}

/** Splits a list into what may be named in public and how many protected species were left out. */
export function withoutProtected<T extends { scientific_name: string }>(rows: T[], isProtected: (name: string) => boolean): { shown: T[]; hidden: string[] } {
  const shown: T[] = [], hidden = new Set<string>();
  for (const r of rows) {
    if (isProtected(r.scientific_name)) hidden.add(r.scientific_name);
    else shown.push(r);
  }
  return { shown, hidden: [...hidden] };
}

/** Plain text from the owner: trimmed, line breaks kept, capped. Empty becomes null. */
export function cleanText(v: unknown, max: number = REPORT_LIMITS.TEXT): string | null {
  const s = String(v ?? "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
  return s || null;
}

export interface MethodSource { method: "machine" | "human"; classifier: string | null; min_conf: number }
/**
 * One sentence per way of recording, as a translation key and its values (the keys are listed for `pnpm i18n:body` where
 * they are rendered). Datasets recorded the same way share one sentence.
 */
export function methodSentences(sources: MethodSource[]): { k: string; v?: Record<string, string | number> }[] {
  const seen = new Set<string>(), out: { k: string; v?: Record<string, string | number> }[] = [];
  for (const s of sources) {
    const id = s.method === "human" ? "human" : `${s.classifier ?? ""}|${s.min_conf}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (s.method === "human") out.push({ k: METHOD_HUMAN });
    else out.push({ k: METHOD_MACHINE, v: { classifier: s.classifier || "a sound classifier", conf: s.min_conf } });
  }
  return out;
}
export const METHOD_HUMAN = tx("Records were made by people who identified what they saw or heard.");
export const METHOD_MACHINE = tx("Sounds were recorded by automatic recorders and identified by {classifier}, keeping only identifications with a confidence of {conf} or more.");
