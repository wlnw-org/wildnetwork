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
