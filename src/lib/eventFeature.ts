import { HIDDEN_DEPLOYMENT_SOURCES, SOURCES, creditFor, roundingFor, rules } from "@/lib/sources";
import { SENSITIVE_ROUND_DEGREES, isSensitiveName } from "@/lib/sensitiveTaxa";

/** Pulled sources (src/config/sources.json): their media links are the source's own public photos and sounds. */
const PULLED = new Set(Object.keys(SOURCES).filter((k) => !k.startsWith("_")));

/**
 * The clip or picture a row may show in public. A station's media plays only when the station marked it shared
 * (events.media_shared); pulled sources link their own public media. Never for protected species. Pure.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function publicMedia(r: Record<string, any>): string | null {
  if (!r.media_url || isSensitiveName(r.scientific_name)) return null;
  return r.media_shared === true || PULLED.has(r.source_system) ? r.media_url : null;
}

/** One map/API row as a GeoJSON feature. Empty fields are left out: the map fetches up to 20,000 of these every few minutes. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toFeature(r: Record<string, any>) {
  const credit = creditFor(r.source_system, r.source_provider, r.source_provider_url);
  // Protected species: whole degrees and no station id, whatever the source sent (rows stored before rounding included).
  const hide = isSensitiveName(r.scientific_name);
  const round = r.source_system === "birdweather" || hide;
  return {
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: round ? [Math.round(r.longitude), Math.round(r.latitude)] : [r.longitude, r.latitude] },
    properties: Object.fromEntries(Object.entries({
      id: r.event_id,
      n: r.n > 1 ? r.n : null,
      t: r.event_start,
      sci: r.scientific_name,
      common: r.vernacular_name,
      rank: r.taxon_rank && r.taxon_rank !== "species" ? r.taxon_rank : null,
      conf: r.confidence == null ? null : Math.round(r.confidence * 100) / 100,
      human: r.observation_method === "human" ? true : null, // a person's identification: no model, no confidence
      model: r.confidence == null && r.observation_method !== "human" ? r.classifier_name : null, // a model that publishes no score
      delayed: rules(r.source_system)?.delayHours && (!rules(r.source_system)?.delayTaxa?.length || rules(r.source_system)?.delayTaxa?.includes(r.scientific_name)) ? rules(r.source_system)?.delayHours : null,
      rounded: hide ? SENSITIVE_ROUND_DEGREES : roundingFor(r.source_system, r.scientific_name),
      count: r.individual_count,
      trusted: r.source_trusted,
      unmapped: r.observation_method === "human" && !r.scientific_name ? true : null, // common name the source table could not map
      credit: credit?.text,
      creditUrl: credit?.url,
      alsoCredit: r.also_credit, // the same occurrence also came from another aggregator
      license: r.license,
      source: r.source_system,
      // BirdWeather station identity stays with BirdWeather; hidden-position sources (Acartia) are named in `credit` instead.
      deployment: hide || r.source_system === "birdweather" || HIDDEN_DEPLOYMENT_SOURCES.includes(r.source_system) ? null : r.deployment_id,
      media: publicMedia(r),
      // Species picture (Wikipedia/iNaturalist thumbnail from species_media), only on the per-station list, not the map.
      img: r.thumb_url,
      mediaType: r.media_type,
      review: r.review_status === "unreviewed" ? null : r.review_status,
      group: r.grp,
    }).filter(([, v]) => v != null)),
  };
}
