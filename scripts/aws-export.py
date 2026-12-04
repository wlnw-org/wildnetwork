#!/usr/bin/env python3
"""Weekly open-data snapshot for the AWS Open Data bucket (s3://wildlife-network-open-data/).

Reads the production database read-only and writes Parquet in the layout documented in
arunrajiah/open-data-examples/wildlife-network-wdx/README.md:

  out/events/year=YYYY/month=MM/day=DD/*.parquet          CC0 and CC BY records
  out/aggregates/species_daily/year=YYYY/month=M/day_of_month=D/*.parquet
  out/aggregates/species_weekly/year=YYYY/*.parquet
  out/noncommercial/...                                    CC BY-NC records only (same layout)
  out/manifest.json                                        snapshot date, row counts, file list, sha256

BirdWeather-derived rows are never exported: redistribution has not been agreed with BirdWeather.
Acartia and Orcasound are not exported either while their licence is "unknown-pending" (src/config/sources.json),
events or aggregates; any record tagged "unknown-pending" is skipped whatever its source. OBIS records keep their own
licence: CC0 and CC BY go to events/, CC BY-NC only to noncommercial/, anything else is never stored. Tests: python3 -m unittest scripts/test_aws_export.py
Station coordinates are generalised to about 1 km (0.01 degree). Taxa listed in scripts/sensitive_species.txt
(species, genus or family, matched on the record's species name and its genus, as on the live map) are generalised to
whole degrees (about 110 km) and are never linked to the station that recorded them (deployment_id, sensor type and
model are left empty), matching src/lib/sensitiveTaxa.ts and src/lib/eventFeature.ts.

Usage (on a machine with the production DATABASE_URL):
  pip install duckdb
  DATABASE_URL=postgres://... python3 scripts/aws-export.py out
  aws s3 sync out/events/ s3://wildlife-network-open-data/events/ --profile wildnetwork-open-data
  aws s3 sync out/noncommercial/events/ s3://wildlife-network-open-data/noncommercial/events/ --profile wildnetwork-open-data
  aws s3 sync out/aggregates/species_daily/ s3://wildlife-network-open-data/aggregates/species_daily/ --profile wildnetwork-open-data
  aws s3 sync out/ s3://wildlife-network-open-data/ --delete --exclude 'events/*' --exclude 'noncommercial/events/*' --exclude 'aggregates/species_daily/*' --profile wildnetwork-open-data

Events are append-only in the bucket: raw events leave the database after their live window (iNaturalist 7 days,
devices 30 days), so never sync events/ with --delete, or days that are no longer in the database would be removed from
the archive. For the same reason a weekly run must not rewrite older day partitions with fewer rows: set EVENT_DAYS=7
(as .github/workflows/open-data-export.yml does) to export only the 7 full days before today, so each day is written
once while every source still holds it. Without EVENT_DAYS everything in the database is exported (first snapshot).
Daily aggregates are append-only per day as well (never --delete): days older than the database's 28-day window stay
in the archive. Weekly aggregates and the manifest are replaced each run.
"""
import datetime, hashlib, json, os, pathlib, sys

import duckdb

# Licence status per source lives in src/config/sources.json (shared with the site). "not-agreed" (BirdWeather) and
# "unknown-pending" (Acartia, Orcasound until Orcasound confirms) are never exported, events or aggregates.
SOURCES_CONFIG = json.loads((pathlib.Path(__file__).parent.parent / "src" / "config" / "sources.json").read_text())
EXCLUDED_SOURCES = tuple(sorted(k for k, v in SOURCES_CONFIG.items()
                                if not k.startswith("_") and v.get("licence") in ("not-agreed", "unknown-pending")))
PENDING_LICENCE = "unknown-pending"
excluded = ", ".join(f"'{s}'" for s in EXCLUDED_SOURCES)
SPDX = r"""CASE
  WHEN regexp_matches(lower(lic), 'zero|cc0') THEN 'CC0-1.0'
  WHEN regexp_matches(lower(lic), '(^|[-_/ ])nd([-_/ .]|$)') THEN NULL
  WHEN regexp_matches(lower(lic), 'by[-_ ]nc') THEN 'CC-BY-NC-4.0'
  WHEN regexp_matches(lower(lic), '/by/|^cc[-_ ]by([-_ ]4[._]0)?$') THEN 'CC-BY-4.0'
  ELSE NULL END"""



def build_events(con, src: str = "pg.public", sensitive: list[str] = ()) -> int:
    """Creates temp table ev with the exportable events from schema `src`; returns how many were dropped for licence."""
    con.execute("CREATE OR REPLACE TEMP TABLE sensitive(name TEXT)")
    if sensitive:
        con.executemany("INSERT INTO sensitive VALUES (?)", [(s.strip().lower(),) for s in sensitive])
    con.execute(f"""
CREATE OR REPLACE TEMP TABLE ev AS
WITH base AS (
  SELECT e.*, COALESCE(e.license, CASE WHEN e.source_system NOT IN ('inaturalist','gbif') THEN 'cc-by' END) AS lic,
         d.sensor_type, d.sensor_model, d.coord_uncertainty_m, g.grp AS taxon_group,
         (SELECT count(*) FROM sensitive s
            WHERE s.name IN (lower(trim(e.scientific_name)), lower(split_part(trim(e.scientific_name), ' ', 1)))) > 0 AS is_sensitive
  FROM {src}.events e
  JOIN {src}.deployments d ON d.id = e.deployment_id
  LEFT JOIN {src}.species_group g ON g.scientific_name = e.scientific_name
  WHERE e.source_system NOT IN ({excluded}) AND COALESCE(e.license, '') <> '{PENDING_LICENCE}'
)
SELECT
  event_id, '0.1' AS wdx_version, event_start, event_end, scientific_name, vernacular_name, taxon_rank, taxon_id,
  COALESCE(taxon_group, 'other') AS taxon_group, confidence, classifier_name, classifier_version, review_status,
  CAST(NULL AS VARCHAR) AS reviewed_by, CAST(NULL AS TIMESTAMPTZ) AS reviewed_at,
  CASE WHEN is_sensitive THEN NULL ELSE substr(md5(deployment_id), 1, 16) END AS deployment_id,
  CASE WHEN is_sensitive THEN NULL ELSE sensor_type END AS sensor_type,
  CASE WHEN is_sensitive THEN NULL ELSE sensor_model END AS sensor_model,
  ST_AsWKB(ST_Point(round(longitude, CASE WHEN is_sensitive THEN 0 ELSE 2 END),
                    round(latitude,  CASE WHEN is_sensitive THEN 0 ELSE 2 END))) AS geometry,
  greatest(COALESCE(coord_uncertainty_m, 0), CASE WHEN is_sensitive THEN 111000 ELSE 1100 END) AS coordinate_uncertainty_m,
  CASE WHEN is_sensitive THEN 'coordinates generalised to 1 degree, station withheld (sensitive taxon)' END AS data_generalizations,
  source_system, source_record_id, {SPDX} AS license,
  year(event_start) AS year, month(event_start) AS month, day(event_start) AS day
FROM base
""")
    dropped = con.execute("SELECT count(*) FROM ev WHERE license IS NULL").fetchone()[0]
    con.execute("DELETE FROM ev WHERE license IS NULL")
    return dropped


def aggregate_query(table: str, src: str = "pg.public") -> str:
    """Aggregates: GBIF and iNaturalist connectors only ingest CC0 and CC BY records, and WDX contributions are CC BY by default."""
    datecol = "day" if table == "species_daily" else "week"
    cols = "day, source_system, scientific_name, vernacular_name, cell_lat, cell_lon, count, high_conf_count, sites" if table == "species_daily" \
        else "week, source_system, scientific_name, vernacular_name, cell_lat, cell_lon, count, high_conf_count"
    # Daily counts are kept per day (year/month/day folders) so they build up into a history: the database keeps only
    # the last 28 days, and each run rewrites just the days it still holds. Weekly counts stay one file per year.
    parts = "year(day) AS year, month(day) AS month, day(day) AS day_of_month" if table == "species_daily" else f"year({datecol}) AS year"
    return f"SELECT {cols}, {parts} FROM {src}.{table} WHERE source_system NOT IN ({excluded})"


def main():
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "out")
    db = os.environ.get("DATABASE_URL")
    if not db:
        sys.exit("DATABASE_URL is not set")
    con = duckdb.connect()
    for ext in ("postgres", "spatial"):
        con.execute(f"INSTALL {ext}; LOAD {ext};")
    con.execute(f"ATTACH '{db}' AS pg (TYPE postgres, READ_ONLY)")
    sens_file = pathlib.Path(__file__).with_name("sensitive_species.txt")
    sensitive = [l.strip() for l in sens_file.read_text().splitlines() if l.strip() and not l.startswith("#")] if sens_file.exists() else []
    dropped = build_events(con, "pg.public", sensitive)
    event_days = int(os.environ["EVENT_DAYS"]) if os.environ.get("EVENT_DAYS") else None
    if event_days:
        con.execute(f"DELETE FROM ev WHERE CAST(event_start AS DATE) < current_date - INTERVAL {event_days} DAY "
                    "OR CAST(event_start AS DATE) >= current_date")

    def copy(query: str, path: pathlib.Path, partition: str):
        path.mkdir(parents=True, exist_ok=True)
        con.execute(f"COPY ({query}) TO '{path}' (FORMAT parquet, COMPRESSION zstd, PARTITION_BY ({partition}), OVERWRITE_OR_IGNORE)")

    copy("SELECT * FROM ev WHERE license <> 'CC-BY-NC-4.0'", out / "events", "year, month, day")
    copy("SELECT * FROM ev WHERE license = 'CC-BY-NC-4.0'", out / "noncommercial" / "events", "year, month, day")
    copy(aggregate_query("species_daily"), out / "aggregates" / "species_daily", "year, month, day_of_month")
    copy(aggregate_query("species_weekly"), out / "aggregates" / "species_weekly", "year")

    files = []
    for f in sorted(out.rglob("*.parquet")):
        h = hashlib.sha256(f.read_bytes()).hexdigest()
        files.append({"path": str(f.relative_to(out)), "bytes": f.stat().st_size, "sha256": h})
    counts = {
        "events": con.execute("SELECT count(*) FROM ev WHERE license <> 'CC-BY-NC-4.0'").fetchone()[0],
        "noncommercial_events": con.execute("SELECT count(*) FROM ev WHERE license = 'CC-BY-NC-4.0'").fetchone()[0],
        "events_dropped_no_open_licence": dropped,
    }
    manifest = {"snapshot": datetime.date.today().isoformat(), "wdx_version": "0.1", "excluded_sources": list(EXCLUDED_SOURCES),
                "event_days": event_days,
                "row_counts": counts, "files": files}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print(json.dumps(counts), len(files), "files")


if __name__ == "__main__":
    main()
