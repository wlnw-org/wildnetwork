import { test } from "node:test";
import assert from "node:assert/strict";
import { arbimonKind, arbimonRows, arbimonSites, cleanName, guessMapping, isArbimonBackup, parseCsv, timeFromFileName, toRows, toUtc } from "./uploadParse";

const opts = { utcOffsetHours: 0, minConf: 0.8, method: "machine" as const };

test("parseCsv handles quotes, semicolons and CRLF", () => {
  assert.deepEqual(parseCsv('a;b\r\n"x;1";"say ""hi"""\r\n'), [["a", "b"], ["x;1", 'say "hi"']]);
  assert.deepEqual(parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a\tb\n1\t2\n\n"), [["a", "b"], ["1", "2"]]);
});

test("BirdNET-Pi export", () => {
  const t = parseCsv("Date;Time;Sci_Name;Com_Name;Confidence;Lat;Lon;Cutoff\n2025-05-01;05:30:12;Turdus merula;Common Blackbird;0.91;51.5;-0.12;0.7\n2025-05-01;05:31:00;Erithacus rubecula;European Robin;0.62;51.5;-0.12;0.7");
  const { format, mapping } = guessMapping(t[0]);
  assert.equal(format, "BirdNET-Pi or BirdNET-Go");
  const { rows, skipped } = toRows(t.slice(1), mapping, { ...opts, utcOffsetHours: 1 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ts, "2025-05-01T04:30:12.000Z");
  assert.equal(rows[0].name, "Turdus merula");
  assert.equal(skipped["below confidence"], 1);
});

test("BirdNET-Analyzer table takes the time from the recording's file name plus the offset", () => {
  const t = parseCsv("Start (s),End (s),Scientific name,Common name,Confidence,File\n12.0,15.0,Copsychus saularis,Oriental Magpie-Robin,0.95,/sd/SMM07000_20251102_054500.wav\n0,3,Human vocal,Human vocal,0.99,/sd/SMM07000_20251102_054500.wav");
  const { format, mapping } = guessMapping(t[0]);
  assert.equal(format, "BirdNET-Analyzer");
  const { rows, skipped } = toRows(t.slice(1), mapping, { ...opts, utcOffsetHours: 5.5, lat: 13.08, lon: 80.27, site: "Guindy 1" });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ts, "2025-11-02T00:15:12.000Z");
  assert.equal(rows[0].site, "Guindy 1");
  assert.equal(rows[0].file, "SMM07000_20251102_054500.wav");
  assert.equal(skipped["not an animal"], 1);
});

test("Kaleidoscope prefers the manual ID and adds the offset to the file time", () => {
  const t = parseCsv("INDIR,FOLDER,IN FILE,OFFSET,DATE,TIME,AUTO ID*,MANUAL ID\nx,Pond A,a.wav,30,2025-06-01,21:00:00,MYOLUC,Myotis lucifugus\nx,Pond A,b.wav,0,2025-06-01,21:05:00,EPTFUS,");
  const { format, mapping } = guessMapping(t[0]);
  assert.equal(format, "Kaleidoscope");
  const { rows } = toRows(t.slice(1), mapping, { ...opts, method: "human", lat: -19.4, lon: 15.9 });
  assert.deepEqual(rows.map((r) => [r.name, r.ts, r.site]), [
    ["Myotis lucifugus", "2025-06-01T21:00:30.000Z", "Pond A"],
    ["EPTFUS", "2025-06-01T21:05:00.000Z", "Pond A"],
  ]);
});

test("dates, names and locations", () => {
  assert.equal(toUtc("2025-01-02T03:04:05Z", undefined, 5), "2025-01-02T03:04:05.000Z");
  assert.equal(toUtc("2025/01/02 03:04", undefined, -2), "2025-01-02T05:04:00.000Z");
  assert.equal(toUtc("02/01/2025", "10:00", 0), null);
  assert.deepEqual(timeFromFileName("20240501_053000.WAV"), { date: "2024-05-01", time: "05:30:00" });
  assert.equal(cleanName("Turdus merula_Common Blackbird"), "Turdus merula");
  const { rows, skipped } = toRows([["2025-01-01", "Turdus merula", "0.9"]], { date: 0, species: [1], confidence: 2 }, opts);
  assert.equal(rows.length, 0);
  assert.equal(skipped["no location"], 1);
});

// Header rows as Arbimon's project backup writes them (column aliases of the export queries in Arbimon's
// apps/cli/src/backup/projects/export/queries.ts; recordings header as in rfcx/arbimon-project-backup tests).
const ARB_SITES = "site_id,name,latitude,longitude,elevation,timezone,country_code,hidden,created_at";
const ARB_RECS = "recording_id,site_id,datetime,datetime_utc,sample_rate,duration,samples,bit_rate,sample_encoding,upload_time,meta,url";
const ARB_VAL = "recording_validation_id,recording_id,species_id,scientific_name,songtype_id,songtype,user_id,present_visualizer,present_pm,present_aed,created_at,updated_at";
const ARB_PM = "pattern_matching_roi_id,pattern_matching_id,pattern_matching_name,recording_id,species_id,scientific_name,songtype_id,songtype,x1,y1,x2,y2,score,validated";
const arbBackup = () => [
  { name: "sites.0001.csv", table: parseCsv(`${ARB_SITES}\n11,"North, ridge",18.32,-65.81,300,America/Puerto_Rico,PR,0,2025-01-01 00:00:00\n12,South,,,,,,0,2025-01-01 00:00:00`) },
  { name: "recordings.0001.csv", table: parseCsv(`${ARB_RECS}
1,11,2025-03-27 04:04:00,2025-03-27 08:04:00,24000,60,1440000,384000,pcm_s16le,2025-04-01 00:00:00,"{""note"":""a,b""}",https://x.test/r/1?stream-token=t&download-name=2MM09808_20250327_040400.flac
2,11,2025-03-27 05:00:00,2025-03-27 09:00:00,24000,60,1440000,384000,pcm_s16le,2025-04-01 00:00:00,{},
3,12,2025-03-28 05:00:00,2025-03-28 09:00:00,24000,60,1440000,384000,pcm_s16le,2025-04-01 00:00:00,{},`) },
  { name: "recording_validations.0001.csv", table: parseCsv(`${ARB_VAL}
1,1,100,Eleutherodactylus coqui,1,Common Song,7,1,0,0,2025-04-02,2025-04-02
2,1,100,Eleutherodactylus coqui,2,Call,7,1,0,0,2025-04-02,2025-04-02
3,2,100,Eleutherodactylus coqui,1,Common Song,7,0,2,0,2025-04-02,2025-04-02
4,2,101,Coereba flaveola,1,Common Song,7,,1,0,2025-04-02,2025-04-02
5,3,101,Coereba flaveola,1,Common Song,7,1,0,0,2025-04-02,2025-04-02`) },
  { name: "pattern_matching_rois.0001.csv", table: parseCsv(`${ARB_PM}
9,4,coqui pm,2,100,Eleutherodactylus coqui,1,Common Song,1.2,1000,2.1,3000,0.91,0
10,4,coqui pm,1,100,Eleutherodactylus coqui,1,Common Song,5.2,1000,6.1,3000,0.42,
11,4,coqui pm,1,100,Eleutherodactylus coqui,1,Common Song,8.2,1000,9.1,3000,0.88,1
12,5,bananaquit pm,2,101,Coereba flaveola,1,Common Song,8.2,1000,9.1,3000,0.85,`) },
];

test("Arbimon backup tables are recognised by their columns", () => {
  assert.deepEqual([ARB_SITES, ARB_RECS, ARB_VAL, ARB_PM, "Date;Time;Sci_Name;Com_Name;Confidence"].map((h) => arbimonKind(h.split(/[,;]/))),
    ["sites", "recordings", "recording_validations", "pattern_matching_rois", null]);
  assert.equal(isArbimonBackup(arbBackup()), true);
  assert.equal(isArbimonBackup([{ name: "x.csv", table: parseCsv("Date;Time;Sci_Name;Com_Name\n2025-01-01;05:00;A b;C") }]), false);
  assert.deepEqual(arbimonSites(arbBackup()).map((s) => [s.id, s.name, s.lat]), [["11", "North, ridge", 18.32], ["12", "South", null]]);
});

test("Arbimon validations: presences become human records, absences never do", () => {
  const { rows, skipped } = arbimonRows(arbBackup(), { method: "human", minConf: 0.8, utcOffsetHours: 0 });
  // Recording 1: coqui present (two songtypes pooled, plus a reviewed match). Recording 2: coqui marked absent in the
  // Visualizer despite a confirmed match count; bananaquit confirmed through pattern matching. Recording 3: site with no position.
  assert.deepEqual(rows.map((r) => [r.name, r.ts, r.site, r.confidence, r.file]), [
    ["Eleutherodactylus coqui", "2025-03-27T08:04:00.000Z", "North, ridge", null, "2MM09808_20250327_040400.flac"],
    ["Coereba flaveola", "2025-03-27T09:00:00.000Z", "North, ridge", null, "arbimon-recording-2"],
  ]);
  assert.equal(skipped["absent or rejected"], 2);
  assert.equal(skipped["not reviewed"], 2);
  assert.equal(skipped["no location"], 1);
  const placed = arbimonRows(arbBackup(), { method: "human", minConf: 0.8, utcOffsetHours: 0, coords: { "12": { lat: 18.1, lon: -66.2 } } });
  assert.equal(placed.rows.length, 3);
  assert.deepEqual([placed.rows[2].site, placed.rows[2].lat], ["South", 18.1]);
});

test("Arbimon pattern matching: scores are confidences, rejected matches are left out", () => {
  const { rows, skipped } = arbimonRows(arbBackup(), { method: "machine", minConf: 0.8, utcOffsetHours: 0 });
  assert.deepEqual(rows.map((r) => [r.name, r.ts, r.confidence]), [
    ["Eleutherodactylus coqui", "2025-03-27T08:04:00.000Z", 0.88],
    ["Coereba flaveola", "2025-03-27T09:00:00.000Z", 0.85],
  ]);
  assert.equal(skipped["absent or rejected"], 1);
  assert.equal(skipped["below confidence"], 1);
});
