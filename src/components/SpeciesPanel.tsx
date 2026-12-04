"use client";

import Link from "next/link";
import ProtectedNote from "@/components/ProtectedNote";
import { useEffect, useState } from "react";
import { track } from "./Analytics";
import AlertForm from "./AlertForm";
import { fmtNum, useLang, useT } from "@/lib/i18n";
import ListenBlock from "./ListenBlock";
import type { XcArea } from "@/lib/xenocanto";

export interface SpeciesDetail {
  scientificName: string;
  vernacularName: string | null;
  sources: string[];
  methods?: string;
  group?: string;
  story?: string[];
  /** Protected species: positions are rounded to 1 degree and stations not named. */
  sensitive?: boolean;
  daily: { day: string; n: number; high: number | null; effort: number; index: number; lat: number | null; latLow?: number | null; latHigh?: number | null; lon: number | null; cells: number; weather: { tmax: number | null; tmin: number | null; precip: number | null; wind: number | null; windDir: number | null } | null }[];
  cells: { lat: number; lon: number; n: number; recent: number | null; earlier: number | null }[];
}

const W = 560, H = 96, PAD = { l: 36, r: 8, t: 10, b: 18 };

/** A single-series line; low/high, when given, draw a shaded 95% band and show the interval on hover. */
function Line({ values, labels, format, color, title, low, high }: { values: (number | null)[]; labels: string[]; format: (v: number) => string; color: string; title: string; low?: (number | null)[]; high?: (number | null)[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const nums = values.filter((v): v is number => v != null);
  if (nums.length < 2) return <div className="text-xs text-slate-400 py-4">{title}: not enough data yet</div>;
  const bandNums = [...(low ?? []), ...(high ?? [])].filter((v): v is number => v != null);
  const min = Math.min(...nums, ...bandNums), max = Math.max(...nums, ...bandNums);
  const x = (i: number) => PAD.l + (i / (values.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - min) / (max - min || 1)) * (H - PAD.t - PAD.b);
  const d = values.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).reduce<string>((acc, p, i) => (p == null ? acc : acc + (acc && values[i - 1] != null ? " L" : " M") + p), "");
  // Band: contiguous runs of days that have both ends, drawn as closed polygons.
  let band = "";
  if (low && high) {
    let run: number[] = [];
    const flush = () => { if (run.length > 1) band += ` M${run.map((i) => `${x(i)},${y(high[i]!)}`).join(" L")} L${[...run].reverse().map((i) => `${x(i)},${y(low[i]!)}`).join(" L")} Z`; run = []; };
    values.forEach((_, i) => { if (low[i] != null && high[i] != null) run.push(i); else flush(); });
    flush();
  }
  const hi = hover != null && values[hover] != null ? hover : nums.length ? values.lastIndexOf(nums[nums.length - 1]) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-slate-400 truncate pr-2">{title}</span>
        {hi != null && <span className="text-slate-200 tabular-nums whitespace-nowrap">{labels[hi].slice(5)} · {format(values[hi]!)}{low?.[hi] != null && high?.[hi] != null ? <span className="text-slate-400"> ({format(low[hi]!)} to {format(high[hi]!)})</span> : null}</span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24" role="img" aria-label={title}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(values.length - 1, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (values.length - 1))))); }}>
        <line x1={PAD.l} x2={W - PAD.r} y1={y(min)} y2={y(min)} stroke="#334155" strokeWidth={1} />
        <text x={PAD.l - 4} y={y(max) + 4} textAnchor="end" fontSize={10} fill="#94a3b8">{format(max)}</text>
        <text x={PAD.l - 4} y={y(min) + 4} textAnchor="end" fontSize={10} fill="#94a3b8">{format(min)}</text>
        <text x={PAD.l} y={H - 4} fontSize={10} fill="#94a3b8">{labels[0].slice(5)}</text>
        <text x={W - PAD.r} y={H - 4} textAnchor="end" fontSize={10} fill="#94a3b8">{labels[labels.length - 1].slice(5)}</text>
        {band && <path d={band} fill={color} fillOpacity={0.18} stroke="none" />}
        <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {hi != null && <>
          <line x1={x(hi)} x2={x(hi)} y1={PAD.t} y2={H - PAD.b} stroke="#475569" strokeWidth={1} />
          <circle cx={x(hi)} cy={y(values[hi]!)} r={4} fill={color} stroke="#0f172a" strokeWidth={2} />
        </>}
      </svg>
    </div>
  );
}

const SOURCE_LABEL: Record<string, string> = { birdweather: "BirdWeather", gbif: "GBIF", inaturalist: "iNaturalist", wdx: "Stations sending directly", acartia: "Acartia (acartia.io)" };
const CLASS_NOUN: Record<string, string> = { avian: "", bat: "bat", amphibian: "frog", insect: "insect", mammal: "mammal", marine: "marine", other: "other" };

interface Arrival { cellLat: number; cellLon: number; region: string; arrivalWeek: string; arrivalLow?: string | null; arrivalHigh?: string | null; arrivalSupport?: number | null; peakWeek: string; departureWeek: string | null; detections: number }
interface Media { title: string | null; thumbUrl: string | null; imageUrl: string | null; extract: string | null; pageUrl: string | null; source: string; attribution: string | null; license: string | null; names?: Record<string, string> }

export default function SpeciesPanel({ name, area = null, near = null, alerts = false, onClose }: { name: string; area?: XcArea | null; near?: string | null; alerts?: boolean; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const [data, setData] = useState<SpeciesDetail | null>(null);
  const [media, setMedia] = useState<Media | null>(null);
  const [arrivals, setArrivals] = useState<{ name: string; rows: Arrival[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/arrivals?species=${encodeURIComponent(name)}`).then((r) => r.json()).then((d) => { if (!cancelled) setArrivals({ name, rows: d.arrivals ?? [] }); });
    return () => { cancelled = true; };
  }, [name]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/media?names=${encodeURIComponent(name)}`).then((r) => r.json()).then((d) => { if (!cancelled) setMedia(d[name] ?? null); });
    return () => { cancelled = true; };
  }, [name]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/species/${encodeURIComponent(name)}`).then((r) => r.json()).then((d) => { if (!cancelled) setData(d); });
    return () => { cancelled = true; };
  }, [name]);

  if (!data || data.scientificName !== name) return <div className="text-sm text-slate-300 p-4">{t("Loading")} {name}…</div>;
  const days = data.daily;
  const labels = days.map((d) => d.day);
  const total = days.reduce((a, d) => a + d.n, 0);
  const located = days.filter((d) => d.lat != null);
  const drift = located.length > 3 ? located[located.length - 1].lat! - located[0].lat! : null;
  const corr = pearson(days.map((d) => d.index), days.map((d) => d.weather?.tmax ?? null));
  // One plain sentence first: how often it was recorded, and when it usually arrives in its best-covered region.
  const arr = arrivals?.name === name ? arrivals.rows : null;
  const usual = (() => {
    if (!arr?.length) return null;
    const byRegion = new Map<string, Arrival[]>();
    arr.forEach((r) => byRegion.set(r.region, [...(byRegion.get(r.region) ?? []), r]));
    const [region, list] = [...byRegion.entries()].sort((a, b) => b[1].length - a[1].length)[0];
    const weeks = list.map((r) => r.arrivalWeek).sort();
    const w = weeks[Math.floor((weeks.length - 1) / 2)];
    return { region, when: new Date(w).toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long" }) };
  })();
  const lead = [
    total > 0 ? t("Recorded {n} times in the last 30 days, in {c} areas.", { n: fmtNum(total, lang), c: data.cells.length.toLocaleString(lang) }) : t("No records in the last 30 days."),
    usual ? t("It usually arrives in {region} around {date}.", { region: t(usual.region), date: usual.when }) : "",
  ].filter(Boolean).join(" ");
  const pageHref = `/species/${name.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto">
      <div className="relative">
        {media?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={media.thumbUrl ?? media.imageUrl} alt={media.title ?? name} className="w-full h-40 max-md:h-32 object-contain bg-slate-900" />
        ) : <div className="w-full h-16 bg-slate-800" />}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 to-transparent h-20" />
        <button onClick={onClose} aria-label={t("Close")} className="absolute top-2 right-2 rounded-full bg-slate-900/70 text-slate-200 hover:text-white w-7 h-7 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">✕</button>
        <div className="absolute left-4 bottom-2">
          <h2 className="text-base font-semibold leading-tight drop-shadow">{media?.names?.[lang] ?? data.vernacularName ?? data.scientificName}</h2>
          <p className="text-xs text-slate-300 italic">{data.scientificName}</p>
        </div>
      </div>
      <div className="px-4 flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Link href={pageHref} className="flex items-center justify-center gap-2 rounded-md border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
          {t("Page for this species")}
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
        </Link>
        {alerts && <AlertBlock key={name} name={name} title={data.vernacularName ?? data.scientificName} />}
      </div>
      <p className="text-sm leading-relaxed text-slate-100">{lead}</p>
      {media?.extract && <p className="text-sm text-slate-300 leading-relaxed">{media.extract.split(". ").slice(0, 2).join(". ").replace(/\.$/, "")}.{media.pageUrl && <> <a href={media.pageUrl} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline">Wikipedia</a></>}</p>}
      {data.sensitive && <ProtectedNote className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300" />}
      <ListenBlock name={name} area={area} near={near} />
      {/* Statistical detail (intervals, range-centre numbers, charts) is folded away until asked for. */}
      <details className="group rounded-md border border-white/10" onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) track("species_details", { species: name }); }}>
        <summary className="cursor-pointer list-none flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-100 hover:bg-white/5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
          <span>{t("Details")} <span className="font-normal text-slate-400">{t("numbers, charts and arrival timing")}</span></span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="transition-transform group-open:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="px-3 pb-3 pt-1 flex flex-col gap-3">
      {data.story && data.story.length > 0 && (
        <section aria-label={t("In words")} className="rounded-md border border-white/10 bg-white/5 px-3 py-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">{t("In words")}</h3>
          <ul className="space-y-1.5 text-[13px] leading-relaxed text-slate-200">
            {data.story.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="mt-1.5 text-xs text-slate-400">{t("Written from the numbers below by fixed rules.")} <Link href="/methods#words" className="text-cyan-400 hover:underline">{t("How")}</Link>.</p>
        </section>
      )}
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <Stat label={t("Detections, 30d")} value={total.toLocaleString(lang)} />
        <Stat label={t("Moving north or south")} value={drift == null ? "n/a" : `${Math.abs(drift).toFixed(1)}° ${drift > 0 ? t("north") : t("south")}`} />
        <Stat label={t("Busier on warmer days?")} value={corr == null ? "n/a" : `r = ${corr.toFixed(2)}`} />
      </dl>
      <Line title={`Relative frequency (per 1,000${CLASS_NOUN[data.group ?? "avian"] ? " " + CLASS_NOUN[data.group ?? "avian"] : ""})`} values={days.map((d) => d.index)} labels={labels} format={(v) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2))} color="#22d3ee" />
      <Line title={t("Middle of its range, north to south")} values={days.map((d) => d.lat)} low={days.map((d) => d.latLow ?? null)} high={days.map((d) => d.latHigh ?? null)} labels={labels} format={(v) => `${v.toFixed(1)}°`} color="#a78bfa" />
      <Line title={t("Max temperature at range centre (°C)")} values={days.map((d) => d.weather?.tmax ?? null)} labels={labels} format={(v) => `${v.toFixed(0)}°`} color="#fb923c" />
      <Line title={t("Max wind at range centre (km/h)")} values={days.map((d) => d.weather?.wind ?? null)} labels={labels} format={(v) => `${v.toFixed(0)}`} color="#94a3b8" />
      <ArrivalTable rows={arr} name={name} />
      <HeardVsSeen name={name} />
      <p className="text-xs text-slate-400">
        Effort corrected: figures are the species&apos; share of all {CLASS_NOUN[data.group ?? "avian"] || "bird"} detections, so more stations do not look like more animals.{" "}
        <Link href="/methods" className="text-cyan-400 hover:underline">{t("How this is measured, and its limits")}</Link>.{" "}
        Sources: {data.sources.map((s) => SOURCE_LABEL[s] ?? s).join(", ")}. Weather: Open-Meteo ERA5 at the range centre. Map squares show the change in share, last 3 days against the week before.
      </p>
        </div>
      </details>
      {media?.attribution && <p className="text-xs text-slate-400 pb-4">{t("Photo")}: {media.attribution} ({media.license}).</p>}
      {!media?.attribution && <div className="pb-2" />}
      </div>
    </div>
  );
}
/** Arrival week by latitude band for the continent with the most cells: the classic "arrival front". */
function ArrivalTable({ rows, name }: { rows: Arrival[] | null; name: string }) {
  const t = useT();
  if (!rows) return null;
  if (rows.length === 0) return <div className="text-xs text-slate-400">Seasonal timing: no clear arrival in the past year (a resident here, or too few detections).</div>;
  const byRegion = new Map<string, Arrival[]>();
  rows.forEach((r) => byRegion.set(r.region, [...(byRegion.get(r.region) ?? []), r]));
  const [region, list] = [...byRegion.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  const bands = new Map<number, Arrival[]>();
  list.forEach((r) => bands.set(r.cellLat, [...(bands.get(r.cellLat) ?? []), r]));
  const median = (xs: string[]) => xs.sort()[Math.floor((xs.length - 1) / 2)];
  const fmt = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  // Typical uncertainty in a band: median half-width of the 90% arrival intervals of its cells, in weeks.
  const spread = (rs: Arrival[]) => {
    const w = rs.filter((r) => r.arrivalLow && r.arrivalHigh).map((r) => (Date.parse(r.arrivalHigh!) - Date.parse(r.arrivalLow!)) / (14 * 86400_000)).sort((a, b) => a - b);
    return w.length ? Math.round(w[Math.floor((w.length - 1) / 2)]) : null;
  };
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-slate-400">Arrival by latitude · {region}</span>
        <a href={`/api/v1/arrivals?species=${encodeURIComponent(name)}&format=csv`} onClick={() => track("download_csv", { species: name })} className="text-cyan-400 hover:underline">CSV</a>
      </div>
      <table className="mt-1 w-full text-xs tabular-nums">
        <thead><tr className="text-left text-slate-400"><th className="font-normal py-0.5">{t("Latitude")}</th><th className="font-normal">{t("Arrives")}</th><th className="font-normal">{t("Peaks")}</th><th className="font-normal text-right">{t("Cells")}</th></tr></thead>
        <tbody>
          {[...bands.entries()].sort((a, b) => b[0] - a[0]).map(([lat, rs]) => (
            <tr key={lat} className="border-t border-white/5 text-slate-200">
              <td className="py-0.5">{Math.abs(lat)}° to {Math.abs(lat + 5)}° {lat >= 0 ? "N" : "S"}</td>
              <td>{fmt(median(rs.map((r) => r.arrivalWeek)))}{(() => { const s = spread(rs); return s ? <span className="text-slate-400"> ±{s} wk</span> : null; })()}</td>
              <td>{fmt(median(rs.map((r) => r.peakWeek)))}</td>
              <td className="text-right text-slate-400">{rs.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-slate-400">First week the species reaches a tenth of its seasonal peak after at least six weeks away (median across cells; ± is the typical 90% uncertainty). Typically within a week of human sightings, about a week late; for residents it marks the start of singing. <Link href="/validation" className="text-cyan-400 hover:underline">{t("Validation")}</Link>.</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-800/70 px-2 py-1.5">
      <dt className="text-slate-400">{label}</dt>
      <dd className="text-sm text-slate-100 tabular-nums">{value}</dd>
    </div>
  );
}

function pearson(a: number[], b: (number | null)[]): number | null {
  const pairs = a.map((x, i) => [x, b[i]] as const).filter((p): p is readonly [number, number] => p[1] != null);
  if (pairs.length < 5) return null;
  const n = pairs.length, mx = pairs.reduce((s, p) => s + p[0], 0) / n, my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

interface TwoSources {
  scientificName: string; region: string | null; medianCells?: number; r: number | null; rInterval?: [number, number] | null; lag: number | null;
  weeks: { week: string; acoustic: { index: number }; observed: { index: number } }[];
  arrival: { acoustic: string | null; observed: string | null };
}

const fmtWeek = (w: string) => new Date(w + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Sentences for the comparison, from fixed templates (documented at /methods#two-sources). */
function twoSourceWords(d: TwoSources): string[] {
  const out: string[] = [];
  if (d.r != null) {
    const how = d.r >= 0.7 ? "rise and fall together" : d.r >= 0.4 ? "broadly agree" : "tell different stories";
    const ci = d.rInterval ? `, 95% interval ${d.rInterval[0].toFixed(2)} to ${d.rInterval[1].toFixed(2)}` : "";
    out.push(`In ${d.region}, over ${d.weeks.length} weeks in about ${d.medianCells} areas watched by both, recordings and human sightings ${how} (correlation ${d.r.toFixed(2)}${ci}).`);
  }
  if (d.lag) out.push(d.lag > 0 ? `Sightings trail recordings by about ${d.lag} week${d.lag > 1 ? "s" : ""}.` : `Recordings trail sightings by about ${-d.lag} week${d.lag < -1 ? "s" : ""}.`);
  const { acoustic: a, observed: o } = d.arrival;
  if (a && o) {
    const gap = Math.round((Date.parse(o) - Date.parse(a)) / (7 * 86400_000));
    out.push(gap === 0 ? `Both put its arrival in the week of ${fmtWeek(a)}.` : `Recordings put its arrival in the week of ${fmtWeek(a)}, sightings ${Math.abs(gap)} week${Math.abs(gap) > 1 ? "s" : ""} ${gap > 0 ? "later" : "earlier"}.`);
  } else if (a) out.push(`Only the recordings show a clear arrival, in the week of ${fmtWeek(a)}.`);
  else if (o) out.push(`Only the sightings show a clear arrival, in the week of ${fmtWeek(o)}.`);
  if (d.r != null && d.r < 0.4) out.push("Disagreement is common for residents and for species whose song changes through the year; it does not by itself mean either source is wrong.");
  return out;
}

/** Heard versus seen: acoustic detections against human records in the same cells and weeks. */
function HeardVsSeen({ name }: { name: string }) {
  const t = useT();
  const [d, setD] = useState<TwoSources | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/species/${encodeURIComponent(name)}/sources`).then((r) => r.json()).then((j) => { if (!cancelled) setD(j); }).catch(() => {});
    return () => { cancelled = true; };
  }, [name]);
  if (!d || d.scientificName !== name || d.weeks.length < 8) return null;
  // Each series scaled to its own peak: the two sources count very different things, so only the shape is compared.
  const norm = (v: number[]) => { const m = Math.max(...v); return v.map((x) => (m ? x / m : 0)); };
  const a = norm(d.weeks.map((w) => w.acoustic.index)), o = norm(d.weeks.map((w) => w.observed.index));
  const x = (i: number) => PAD.l + (i / (d.weeks.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v) * (H - PAD.t - PAD.b);
  const path = (v: number[]) => v.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join("");
  return (
    <section aria-label={t("Heard versus seen")} className="rounded-md border border-white/10 bg-white/5 px-3 py-2.5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">{t("Heard versus seen")}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Weekly share in recordings and in human sightings, each scaled to its own peak">
        <path d={path(a)} fill="none" stroke="#22d3ee" strokeWidth={2} />
        <path d={path(o)} fill="none" stroke="#f59e0b" strokeWidth={2} />
        <text x={PAD.l} y={H - 4} fontSize={10} fill="#94a3b8">{fmtWeek(d.weeks[0].week)}</text>
        <text x={W - PAD.r} y={H - 4} fontSize={10} fill="#94a3b8" textAnchor="end">{fmtWeek(d.weeks[d.weeks.length - 1].week)}</text>
      </svg>
      <div className="flex gap-3 text-xs text-slate-300 mb-1">
        <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-[#22d3ee]" />Recordings (BirdWeather)</span>
        <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-[#f59e0b]" />Sightings (GBIF)</span>
      </div>
      <ul className="space-y-1.5 text-[13px] leading-relaxed text-slate-200">
        {twoSourceWords(d).map((line) => <li key={line}>{line}</li>)}
      </ul>
      <p className="mt-1.5 text-xs text-slate-400">Same cells and weeks only; each line is the species&apos; share of its own source, scaled to its peak. <Link href="/methods#two-sources" className="text-cyan-400 hover:underline">How</Link>.</p>
    </section>
  );
}

/** Arrival alert: a button that opens the same form as the species page. */
function AlertBlock({ name, title }: { name: string; title: string }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  if (!open) return (
    <button onClick={() => setOpen(true)} className="flex items-center justify-center gap-2 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm font-medium text-amber-200 hover:bg-amber-400/20">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
      {t("Alert me when it arrives near me")}
    </button>
  );
  return (
    <section aria-label={t("Arrival alert")} className="rounded-md border border-amber-400/30 bg-amber-400/5 px-3 py-2.5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-200">{t("Arrival alert")}</h3>
      <AlertForm species={name} title={title} compact />
    </section>
  );
}
