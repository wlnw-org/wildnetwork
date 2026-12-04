import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { TR } from "@/components/TR";
import { sql } from "@/lib/db";
import { roundTo } from "@/lib/optin";
import { stationSlug } from "@/lib/stationIds";
import { KIND_LABEL as KIND } from "@/app/stations/labels";
import DirectoryMap from "@/components/DirectoryMap";
import { DIRECTORY_MIN, bigEnough, wholeDegree, type DirectoryPoint } from "@/lib/directory";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Stations: the sensors and observers behind the map",
  alternates: { canonical: "/stations" },
  description: "How many acoustic stations, camera traps and observers feed Wildlife Network, and the stations whose owners send their detections directly.",
};

const LABEL: Record<string, ReactNode> = { birdweather: <TR k="BirdWeather stations" />, inaturalist: <TR k="iNaturalist observers" />, gbif: <TR k="GBIF datasets (live)" /> };

export default async function Stations() {
  const [bySource, direct, optins, devices, hydrophones] = await Promise.all([
    sql<{ source_system: string; active: number; total: number }[]>`
      SELECT source_system, COUNT(*) FILTER (WHERE last_seen > now() - interval '7 days')::int AS active, COUNT(*)::int AS total
      FROM deployments GROUP BY 1 ORDER BY 2 DESC`,
    sql<{ id: string; name: string | null; sensor_type: string | null; sensor_model: string | null; lat: number; lon: number; last_seen: string | null; n: number; kept: number; weeks: number }[]>`
      SELECT d.id, d.name, d.sensor_type, d.sensor_model, ROUND(d.latitude::numeric, 1)::float AS lat, ROUND(d.longitude::numeric, 1)::float AS lon, d.last_seen::text,
             (SELECT COUNT(*) FROM events e WHERE e.source_system = d.source_system AND e.deployment_id = d.id)::int AS n,
             COALESCE(w.kept, 0)::int AS kept, COALESCE(w.weeks, 0)::int AS weeks
      FROM deployments d LEFT JOIN (SELECT deployment_id, SUM(count) AS kept, COUNT(DISTINCT week) AS weeks FROM station_weekly GROUP BY 1) w ON w.deployment_id = d.id
      WHERE d.source_system NOT IN ('birdweather', 'inaturalist', 'gbif', 'acartia', 'obis', 'orcasound')
      ORDER BY d.last_seen DESC NULLS LAST LIMIT 200`,
    sql<{ station_id: number; display_name: string | null; station_type: string | null; lat: number | null; lon: number | null; precision_km: number; license: string; species: number; days: number; records: number; weeks: number }[]>`
      SELECT o.station_id, o.display_name, o.station_type, o.lat, o.lon, o.precision_km, o.license,
             COUNT(DISTINCT d.scientific_name)::int AS species, COUNT(DISTINCT d.day)::int AS days,
             COALESCE(SUM(d.count), 0)::int AS records, COUNT(DISTINCT date_trunc('week', d.day))::int AS weeks
      FROM bw_optin o LEFT JOIN bw_optin_daily d USING (station_id)
      WHERE o.status = 'active' GROUP BY 1 ORDER BY o.created_at`.catch(() => []),
    sql<{ id: string; name: string; model: string; last_status_at: string | null }[]>`
      SELECT id, name, model, last_status, last_status_at::text FROM devices
      WHERE last_status_at > now() - interval '30 days' ORDER BY last_status_at DESC LIMIT 200`.catch(() => []),
    // Orcasound hydrophones: public stations in the Salish Sea, kept 7 days (src/config/sources.json).
    sql<{ id: string; name: string | null; lat: number; lon: number; n: number }[]>`
      SELECT d.id, d.name, ROUND(d.latitude::numeric, 1)::float AS lat, ROUND(d.longitude::numeric, 1)::float AS lon,
             (SELECT COUNT(*) FROM events e WHERE e.source_system = 'orcasound' AND e.deployment_id = d.id)::int AS n
      FROM deployments d WHERE d.source_system = 'orcasound' AND d.last_seen > now() - interval '7 days'
      ORDER BY d.name`.catch(() => []),
  ]);
  // Map: only stations above the directory threshold (src/lib/directory.ts); the rest are counted and stay in the lists.
  // BirdWeather opt-ins go to whole degrees and are never named here.
  const candidates: DirectoryPoint[] = [
    ...direct.map((d): DirectoryPoint => ({ lat: d.lat, lon: d.lon, kind: "station", title: d.name ?? d.id.split(":").slice(1).join(":"), href: `/stations/${stationSlug(d.id)}`, records: Math.max(d.n, d.kept), weeks: d.weeks })),
    ...optins.filter((o) => o.lat != null && o.lon != null).map((o): DirectoryPoint => ({ lat: wholeDegree(o.lat!), lon: wholeDegree(o.lon!), kind: "optin", title: null, href: null, records: o.records, weeks: o.weeks })),
    ...hydrophones.map((h): DirectoryPoint => ({ lat: h.lat, lon: h.lon, kind: "hydrophone", title: h.name ?? h.id.split(":").slice(1).join(":"), href: `/stations/${stationSlug(h.id)}`, records: h.n })),
  ];
  const points = candidates.filter((p) => bigEnough(p.records, p.weeks));
  const smaller = candidates.length - points.length;
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100"><TR k="Stations" /></h1>
        <p className="mt-3"><TR k="Everything on the map comes from people: station owners, camera trappers and observers. Active means seen in the last seven days." /></p>
        <p className="mt-2 text-sm"><TR k="Run a station? [Manage it here](/stations/mine), from anywhere." /></p>

        <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {bySource.filter((s) => LABEL[s.source_system]).map((s) => (
            <div key={s.source_system} className="rounded-lg border border-white/10 bg-white/5 p-3">
              <dt className="text-xs text-slate-400">{LABEL[s.source_system]}</dt>
              <dd className="text-2xl font-semibold text-slate-100">{s.active.toLocaleString("en-GB")}</dd>
              <dd className="text-xs text-slate-400"><TR k="{n} known" v={{ n: s.total.toLocaleString("en-GB") }} /></dd>
            </div>
          ))}
          {direct.length > 0 && (
          <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3">
            <dt className="text-xs text-cyan-200"><TR k="Sending directly" /></dt>
            <dd className="text-2xl font-semibold text-slate-100">{direct.length.toLocaleString("en-GB")}</dd>
            <dd className="text-xs text-slate-400"><TR k="owner chooses the licence" /></dd>
          </div>
          )}
        </dl>

        {points.length > 0 && (
          <section aria-labelledby="stations-map">
            <h2 id="stations-map" className="mt-10 text-xl font-semibold text-slate-100"><TR k="Stations on the map" /></h2>
            <DirectoryMap points={points} />
            <p className="mt-2 text-sm text-slate-400">
              <TR k="The map shows stations with at least {records} records or {weeks} weeks of recording." v={{ records: DIRECTORY_MIN.RECORDS.toLocaleString("en-GB"), weeks: DIRECTORY_MIN.WEEKS }} />
              {smaller > 0 && <> <TR k="And {n} smaller stations, listed below." v={{ n: smaller.toLocaleString("en-GB") }} /></>}
              {" "}<TR k="BirdWeather stations are placed to the nearest whole degree, about 110 km." />
            </p>
          </section>
        )}

        {optins.length > 0 && (
          <>
        <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="BirdWeather stations that opted in" /></h2>
        <p className="mt-2">
          <TR k="These owners chose to share their station's full daily counts, under their own licence, at the precision they picked. [Add your BirdWeather station](/stations/join)." />
        </p>
          <table className="mt-4 w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-white/10"><th className="py-1.5 font-medium"><TR k="Station" /></th><th className="font-medium"><TR k="Where" /></th><th className="font-medium"><TR k="Licence" /></th><th className="font-medium text-right"><TR k="Species" /></th><th className="font-medium text-right"><TR k="Days" /></th></tr></thead>
            <tbody>
              {optins.map((o, i) => (
                <tr key={o.station_id} className="border-b border-white/5">
                  <td className="py-1.5">{o.display_name ?? <TR k="Anonymous station {n}" v={{ n: i + 1 }} />}</td>
                  <td>{o.lat != null && o.lon != null ? `${roundTo(o.lat, o.precision_km)}°, ${roundTo(o.lon, o.precision_km)}° (±${o.precision_km} km)` : ""}</td>
                  <td>{o.license === "CC0-1.0" ? "CC0" : "CC BY 4.0"}</td>
                  <td className="text-right">{o.species.toLocaleString("en-GB")}</td>
                  <td className="text-right">{o.days.toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}

        {direct.length > 0 && (
          <>
        <h2 id="direct" className="mt-10 text-xl font-semibold text-slate-100"><TR k="Stations sending directly" /></h2>
        <p className="mt-2">
          <TR k="These owners run our free station program (wdx-agent) on a BirdNET-Pi, BirdNET-Go, bat detector or camera trap. Their detections are published under the licence they choose, so they can go into the [open data releases](/data). Coordinates are rounded to about 1 km on the device." />
        </p>
        <p className="mt-2 text-sm text-slate-400"><TR k="Open a station to see what it hears now. To follow several at once, tick them and open them as a group: the group page has a link you can share." /></p>
          <form action="/stations/group" method="get">
          <table className="mt-4 w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-white/10"><th className="w-6"><span className="sr-only"><TR k="Pick" /></span></th><th className="py-1.5 font-medium"><TR k="Station" /></th><th className="font-medium"><TR k="Kind of station" /></th><th className="font-medium"><TR k="Where" /></th><th className="font-medium text-right"><TR k="Detections" /></th></tr></thead>
            <tbody>
              {direct.map((d) => (
                <tr key={d.id} className="border-b border-white/5">
                  <td><input type="checkbox" name="ids" value={stationSlug(d.id)} aria-label={d.name ?? d.id} className="accent-cyan-500" /></td>
                  <td className="py-1.5"><Link href={`/stations/${stationSlug(d.id)}`} className="text-cyan-400 hover:underline">{d.name ?? d.id.split(":").slice(1).join(":")}</Link></td>
                  <td>{KIND[d.sensor_type ?? ""] ?? <TR k="Station" />}</td>
                  <td>{d.lat}°, {d.lon}°</td>
                  <td className="text-right">{d.n.toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="submit" className="mt-3 rounded-md border border-cyan-500/50 px-3 py-1.5 text-sm text-cyan-200 hover:bg-cyan-500/10"><TR k="Open the ticked stations as a group" /></button>
          </form>
          </>
        )}
        {hydrophones.length > 0 && (
          <>
        <h2 id="hydrophones" className="mt-10 text-xl font-semibold text-slate-100"><TR k="Underwater listening stations" /></h2>
        <p className="mt-2"><TR k="Orcasound hydrophones listen for killer whales and other marine mammals in the waters around Seattle and Vancouver Island. Whale detections appear 24 hours after they are made, to protect the animals." /></p>
          <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
            {hydrophones.map((h) => (
              <li key={h.id}><Link href={`/stations/${stationSlug(h.id)}`} className="text-cyan-400 hover:underline">{h.name ?? h.id.split(":").slice(1).join(":")}</Link> <span className="text-slate-500">{h.lat}°, {h.lon}° · <TR k="{n} detections" v={{ n: h.n.toLocaleString("en-GB") }} /></span></li>
            ))}
          </ul>
          </>
        )}
        {devices.length > 0 && (
          <>
        <h2 className="mt-10 text-xl font-semibold text-slate-100"><TR k="Registered devices" /></h2>
        <p className="mt-2">
          <TR k="Wildlife Network Bases and other registered devices that reported in the last 30 days. Their health details (battery, storage, temperature, microphone) are private to the device's owner." />
        </p>
          <table className="mt-4 w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-white/10"><th className="py-1.5 font-medium"><TR k="Device" /></th><th className="font-medium"><TR k="Type" /></th><th className="font-medium"><TR k="Last report" /></th></tr></thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id} className="border-b border-white/5">
                  <td className="py-1.5">{d.name}</td>
                  <td>{d.model}</td>
                  <td>{d.last_status_at ? new Date(d.last_status_at).toISOString().slice(0, 16).replace("T", " ") + " UTC" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
        <p className="mt-6">
          <Link href="/contribute" className="inline-block rounded-md bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400"><TR k="Add your station" /></Link>
        </p>
      </div>
    </main>
  );
}
