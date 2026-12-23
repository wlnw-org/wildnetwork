import { stationIdFromSlug } from "@/lib/stationIds";

/**
 * Campus Chorus, pure parts: levels, slugs and the registration check. No database here, so it runs under tests.
 * The database side (campus pages, species lists, the live list) is in campusData.ts.
 */

export interface Level { key: "sparrow" | "kingfisher" | "hornbill"; name: string; min: number }

/** A campus reaches a level by the number of species its stations have heard since they started (station_weekly). */
export const LEVELS: Level[] = [
  { key: "sparrow", name: "Sparrow Campus", min: 25 },
  { key: "kingfisher", name: "Kingfisher Campus", min: 50 },
  { key: "hornbill", name: "Hornbill Campus", min: 100 },
];

/** The highest level reached (null below the first) and the next one, with how many more species it needs. */
export function campusLevel(species: number): { level: Level | null; next: Level | null; needed: number } {
  const n = Math.max(0, Math.floor(species));
  const level = [...LEVELS].reverse().find((l) => n >= l.min) ?? null;
  const next = LEVELS.find((l) => n < l.min) ?? null;
  return { level, next, needed: next ? next.min - n : 0 };
}

/** Lowercase a-z, 0-9 and single hyphens, at most 60 characters. Accents are dropped (Pondichéry -> pondichery). */
export function cleanSlug(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
}

export const KINDS = ["school", "college", "university", "institute", "other"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { school: "School", college: "College", university: "University", institute: "Institute", other: "Campus" };
export const BUILDS = ["indoor", "outdoor", "solar", "unsure"] as const;
export const REG_STATUSES = ["new", "contacted", "building", "live", "declined"] as const;
export const CAMPUS_STATUSES = ["draft", "live", "sample"] as const;

/** Same pattern as the feedback route. */
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9 -]{4,18}[0-9]$/;

export interface Registration {
  institution: string; kind: Kind; city: string; state: string;
  teacherName: string; teacherSubject: string | null; teacherEmail: string; teacherPhone: string | null;
  students: number | null; build: (typeof BUILDS)[number] | null; needsFunding: boolean; notes: string | null;
}

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

/** The registration form's body, cleaned, or a message for the person filling it in. The honeypot is checked in the route. */
export function validateRegistration(b: Record<string, unknown>): { ok: true; reg: Registration } | { ok: false; error: string } {
  const institution = text(b.institution), city = text(b.city), state = text(b.state), teacherName = text(b.teacherName);
  const teacherSubject = text(b.teacherSubject), teacherEmail = text(b.teacherEmail).toLowerCase(), teacherPhone = text(b.teacherPhone);
  const notes = typeof b.notes === "string" ? b.notes.trim() : "";
  const kind = KINDS.includes(b.kind as Kind) ? (b.kind as Kind) : null;
  if (!institution) return { ok: false, error: "Please give the name of your school, college or institute." };
  if (institution.length > 150) return { ok: false, error: "The institution name is too long (150 characters at most)." };
  if (!kind) return { ok: false, error: "Please choose what kind of institution it is." };
  if (!city || !state) return { ok: false, error: "Please give the city and state." };
  if (city.length > 80 || state.length > 80) return { ok: false, error: "City and state can be 80 characters at most." };
  if (!teacherName) return { ok: false, error: "Please give the name of the teacher or staff member we should write to." };
  if (teacherName.length > 120 || teacherSubject.length > 80) return { ok: false, error: "The name or subject is too long." };
  if (!teacherEmail) return { ok: false, error: "Please give an email address so we can reply." };
  if (teacherEmail.length > 254 || !EMAIL_RE.test(teacherEmail)) return { ok: false, error: "That email address does not look right." };
  if (teacherPhone && !PHONE_RE.test(teacherPhone)) return { ok: false, error: "The phone number can have digits, spaces, + and - only." };
  if (notes.length > 2000) return { ok: false, error: "The notes are too long (2000 characters at most)." };
  let students: number | null = null;
  if (b.students !== undefined && b.students !== null && b.students !== "") {
    const n = Number(b.students);
    if (!Number.isInteger(n) || n < 0 || n > 100_000) return { ok: false, error: "The number of students should be a whole number." };
    students = n;
  }
  const build = BUILDS.includes(b.build as never) ? (b.build as Registration["build"]) : null;
  return {
    ok: true,
    reg: {
      institution, kind, city, state, teacherName, teacherSubject: teacherSubject || null, teacherEmail, teacherPhone: teacherPhone || null,
      students, build, needsFunding: b.needsFunding === true || b.needsFunding === "true" || b.needsFunding === "on", notes: notes || null,
    },
  };
}

/** Species groups as shown on campus pages, in this order (species_group.grp values). */
export const GROUP_ORDER = ["avian", "bat", "amphibian", "insect", "mammal", "other"] as const;
export const GROUP_LABEL: Record<string, string> = { avian: "Birds", bat: "Bats", amphibian: "Frogs", insect: "Insects", mammal: "Mammals", other: "Others" };
export const groupRank = (g: string | null) => { const i = GROUP_ORDER.indexOf((g ?? "other") as never); return i < 0 ? GROUP_ORDER.length : i; };

/** Station ids typed by the admin, one per line or comma separated, as slugs ("wildnetwork-base~b56b39863ae3") or ids. */
export function stationRefs(input: string): string[] {
  return [...new Set(input.split(/[\s,]+/).map((x) => stationIdFromSlug(x.replace(/^.*\/stations\//, "").replace(/[?#].*$/, "").replace(/\/+$/, ""))).filter((x): x is string => !!x))].slice(0, 20);
}

// ---------------------------------------------------------------- Phase 2: hear it live

/** "Listening live" when the newest public detection is younger than this. */
export const LIVE_MINUTES = 15;
export const isLiveNow = (newest: string | null, now = Date.now()) => !!newest && now - Date.parse(newest) < LIVE_MINUTES * 60_000;

/** A clip a visitor may play: one the campus's own station shared, else a xeno-canto reference (always credited). */
export type Clip =
  | { kind: "campus"; src: string; station: string }
  | { kind: "xc"; src: string; page: string; recordist: string; license: string; licenseUrl: string };

/**
 * Source order for a species' play button: (1) the newest audio clip from this campus's stations that the station
 * marked as shared wildlife, served over https; (2) the best xeno-canto reference. Protected species never get a clip.
 */
export function pickClip(
  sensitive: boolean,
  station: { url: string | null; type: string | null; shared: boolean; station: string } | null,
  xc: { file: string; url: string; recordist: string; license: { name: string; url: string } }[] | null,
): Clip | null {
  if (sensitive) return null;
  if (station?.shared && station.type === "audio" && station.url && /^https:\/\//i.test(station.url)) return { kind: "campus", src: station.url, station: station.station };
  const r = xc?.find((c) => /^https:\/\//i.test(c.file));
  return r ? { kind: "xc", src: r.file, page: r.url, recordist: r.recordist, license: r.license.name, licenseUrl: r.license.url } : null;
}

/** Monthly counts per species for the bird of the month. */
export interface MonthRow { sci: string; weeksThis: number; weeksPrev: number; detThis: number; daysThis: number }
export type MonthReason = "new" | "more" | "days";
export const MONTH_REASON: Record<MonthReason, string> = {
  new: "New arrival this month",
  more: "Heard in more weeks than last month",
  days: "Heard on the most days this month",
};

/**
 * Bird of the month: the species (never a protected one) with the biggest rise in weeks heard this month over last
 * month, ties broken by this month's confident detections; when nothing rose, the species heard on the most days.
 */
export function birdOfMonth(rows: MonthRow[], sensitive: (sci: string) => boolean): { sci: string; reason: MonthReason } | null {
  const ok = rows.filter((r) => !sensitive(r.sci) && r.weeksThis > 0);
  const rose = ok.filter((r) => r.weeksThis > r.weeksPrev)
    .sort((a, b) => (b.weeksThis - b.weeksPrev) - (a.weeksThis - a.weeksPrev) || b.detThis - a.detThis || a.sci.localeCompare(b.sci));
  if (rose.length) return { sci: rose[0].sci, reason: rose[0].weeksPrev === 0 ? "new" : "more" };
  const days = [...ok].sort((a, b) => b.daysThis - a.daysThis || b.detThis - a.detThis || a.sci.localeCompare(b.sci));
  return days.length && days[0].daysThis > 0 ? { sci: days[0].sci, reason: "days" } : null;
}

/** A mascot must be one of the campus's own (named) species; protected species can never be one. */
export function mascotError(sci: string, campusSpecies: string[], sensitive: (sci: string) => boolean): string | null {
  if (sensitive(sci)) return "A protected species cannot be a mascot.";
  if (!campusSpecies.includes(sci)) return "Pick a species the campus stations have heard.";
  return null;
}

/** A detection as the live strip, overlay and embed receive it. */
export interface LiveRow { t: string; sci: string | null; common: string | null; grp: string | null; conf: number | null; station: string; sensitive?: true }

/** Overlay and embed rows: protected species dropped entirely (not even counted), and an optional confidence floor. */
export function overlayRows(rows: LiveRow[], minConf: number): LiveRow[] {
  return rows.filter((r) => !r.sensitive && r.sci && (minConf <= 0 || (r.conf ?? 0) >= minConf));
}

/** ?minconf= for overlays: 0 (no extra floor) unless a number between 0 and 1. */
export const parseMinConf = (v: string | null) => { const n = Number(v); return v && Number.isFinite(n) && n > 0 && n <= 1 ? n : 0; };
