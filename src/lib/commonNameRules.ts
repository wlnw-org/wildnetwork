/** Pure rules for species common names (no database), shared by src/lib/commonName.ts and its tests. */

export interface NameFacts {
  /** GBIF checklist name (English). */
  gbif?: string | null;
  /** A name a station or other source sent for this species. */
  sent?: string | null;
  /** The species picture's page title (Wikipedia or iNaturalist). */
  media?: string | null;
  /** Names in other languages, keyed by language code. */
  local?: Record<string, string | undefined> | null;
}

const clean = (s: string | null | undefined, sci: string) => {
  const t = s?.trim();
  return t && t.toLowerCase() !== sci.toLowerCase() ? t : null;
};

/** Pure: the best common name for `sci` in `lang`, or null when none is known. */
export function resolveName(sci: string, lang: string, facts: Record<string, NameFacts | undefined>, synonyms: Record<string, string[] | undefined> = {}): string | null {
  const names = [sci, ...(synonyms[sci] ?? []).filter((n) => n !== sci)];
  if (lang !== "en") {
    for (const n of names) {
      const v = clean(facts[n]?.local?.[lang], n);
      if (v) return v;
    }
  }
  for (const pick of [(f: NameFacts) => f.gbif, (f: NameFacts) => f.sent, (f: NameFacts) => f.media]) {
    for (const n of names) {
      const f = facts[n];
      const v = f ? clean(pick(f), n) : null;
      if (v) return v;
    }
  }
  return null;
}

/** What to show: the common name, or the scientific name marked for italics. */
export function nameLabel(sci: string, common: string | null | undefined): { text: string; italic: boolean } {
  const c = common?.trim();
  return c ? { text: c, italic: false } : { text: sci, italic: true };
}
