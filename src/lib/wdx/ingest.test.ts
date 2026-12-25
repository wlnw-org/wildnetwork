import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupeBatch, eventRow } from "./ingest";
import { validateWdx } from "./validate";
import type { WdxEvent } from "./types";

// What wdx-agent builds from a current BirdNET-Go database (tables detections + labels + ai_models), as on a
// Wildlife Network Base: confidence, start and end, the clip file name, and the test flag at the top level.
const fromDetectionsLayout = {
  wdx: "0.2",
  eventId: "birdnet-go:wnb_test:4182",
  eventStart: "2026-11-19T05:41:12Z",
  eventEnd: "2026-11-19T05:41:15Z",
  deployment: { deploymentId: "wnb_test", latitude: 13.08, longitude: 80.27, sensorType: "acoustic-recorder", sensorModel: "wildnetwork-base" },
  detection: { scientificName: "Psittacula krameri", vernacularName: "Rose-ringed Parakeet", taxonRank: "species", confidence: 0.9132,
    classifier: { name: "BirdNET", version: "2.4" } },
  media: { mediaType: "audio", fileName: "psittacula_krameri_91p_20261119T054112Z.flac" },
  source: { system: "birdnet-go", systemVersion: "wdx-agent/0.4.3", sourceRecordId: "4182" },
  license: "CC-BY-4.0",
  test: true,
};

test("an event from BirdNET-Go's detections layout is accepted", () => {
  const v = validateWdx(fromDetectionsLayout);
  assert.equal(v.ok, true, (v.errors ?? []).join("; "));
});

test("no field from the detections layout is lost on the way into the events table", () => {
  const row = eventRow(fromDetectionsLayout as unknown as WdxEvent);
  assert.equal(row.confidence, 0.9132);
  assert.equal(row.event_start, "2026-11-19T05:41:12Z");
  assert.equal(row.event_end, "2026-11-19T05:41:15Z");
  assert.equal(row.media_file, "psittacula_krameri_91p_20261119T054112Z.flac");
  assert.equal(row.media_type, "audio");
  assert.equal(row.scientific_name, "Psittacula krameri");
  assert.equal(row.classifier_name, "BirdNET");
  assert.equal(row.deployment_id, "birdnet-go:wnb_test");
});

test("dedupeBatch keeps one event per eventId (a repeated id would fail ON CONFLICT)", () => {
  const base = { wdx: "0.1", eventStart: "2026-12-04T05:00:00Z",
    deployment: { deploymentId: "s1", latitude: 13, longitude: 80, sensorType: "acoustic-recorder" },
    detection: { scientificName: "Pipistrellus pipistrellus", confidence: 0.9, classifier: { name: "x", version: "1" } },
    source: { system: "birdweather", sourceRecordId: "1" } } as unknown as WdxEvent;
  const a = { ...base, eventId: "birdweather:1" } as WdxEvent;
  const b = { ...base, eventId: "birdweather:1", detection: { ...base.detection, confidence: 0.95 } } as WdxEvent;
  const c = { ...base, eventId: "birdweather:2" } as WdxEvent;
  const out = dedupeBatch([a, b, c]);
  assert.equal(out.length, 2);
  assert.equal(out.find((e) => e.eventId === "birdweather:1")!.detection.confidence, 0.95);
  const reviewed = { ...a, review: { status: "confirmed", reviewedAt: "2026-12-04T06:00:00Z" } } as WdxEvent;
  const unreviewedLater = { ...a, review: { status: "unreviewed" } } as WdxEvent;
  assert.equal(dedupeBatch([reviewed, unreviewedLater])[0].review!.status, "confirmed");
});

test("ownerOf marks a device's key by its device, a plain key by its id", async () => {
  const { ownerOf } = await import("./ingest");
  assert.equal(ownerOf({ id: 7, deviceId: "wnd_abc" }), "device:wnd_abc");
  assert.equal(ownerOf({ id: 7, deviceId: null }), "key:7");
});

// Ownership against a real database: runs only with TEST_DATABASE_URL (a local throwaway database), never in CI.
test("a push cannot change another key's station or records", { skip: !process.env.TEST_DATABASE_URL }, async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const { ingestEvents } = await import("./ingest");
  const { sql } = await import("@/lib/db");
  const tag = `own${Date.now()}`;
  const ev = (id: string, dep: string, sci: string, lat = 10): WdxEvent => ({
    ...(fromDetectionsLayout as unknown as WdxEvent), eventId: `birdnet-go:${tag}:${id}`, test: undefined,
    deployment: { deploymentId: `${tag}-${dep}`, name: `Station ${dep}`, latitude: lat, longitude: 20, sensorType: "acoustic-recorder" },
    detection: { scientificName: sci, confidence: 0.9 }, source: { system: "birdnet-go", sourceRecordId: id },
  } as unknown as WdxEvent);
  const past = new Date(Date.now() - 3600_000), later = new Date(Date.now() + 3600_000);
  const alice = { owner: "key:900001", deviceId: null, keyCreatedAt: past };
  const mallory = { owner: "key:900002", deviceId: null, keyCreatedAt: past };
  try {
    const first = await ingestEvents([ev("1", "a", "Turdus merula")], { push: alice });
    assert.equal(first.inserted, 1);
    // Mallory reuses Alice's public ids: her station move and her species change are both refused.
    const attack = await ingestEvents([ev("1", "a", "Corvus corax", 50), ev("2", "a", "Corvus corax", 50)], { push: mallory });
    assert.deepEqual([attack.inserted, attack.updated, attack.notOwned], [0, 0, 2]);
    // Mallory's own station on Alice's record id: the station is new, the record stays Alice's.
    const sneaky = await ingestEvents([ev("1", "m", "Corvus corax")], { push: mallory });
    assert.deepEqual([sneaky.inserted, sneaky.updated, sneaky.unchanged], [0, 0, 1]);
    const [d] = await sql`SELECT latitude, owner_key FROM deployments WHERE id = ${`birdnet-go:${tag}-a`}`;
    const [e] = await sql`SELECT scientific_name, owner_key FROM events WHERE event_id = ${`birdnet-go:${tag}:1`}`;
    assert.deepEqual({ ...d }, { latitude: 10, owner_key: "key:900001" });
    assert.deepEqual({ ...e }, { scientific_name: "Turdus merula", owner_key: "key:900001" });
    // Alice can still update her own record.
    const again = await ingestEvents([ev("1", "a", "Turdus philomelos")], { push: alice });
    assert.equal(again.updated, 1);
    // A device is never linked to someone else's station.
    const { linkDeviceDeployment } = await import("@/lib/baseDevices");
    await sql`INSERT INTO devices (id, name, model, source_system) VALUES (${`wnd_${tag}`}, 'Mallory box', 'other', 'birdnet-go')`;
    await linkDeviceDeployment(`wnd_${tag}`, [ev("9", "a", "Corvus corax")]);
    const [dv] = await sql`SELECT deployment_id FROM devices WHERE id = ${`wnd_${tag}`}`;
    assert.equal(dv.deployment_id, null);

    // Rows from before owners were kept: only a key older than the station may take it over.
    await ingestEvents([ev("3", "old", "Turdus merula")]);
    const young = await ingestEvents([ev("3", "old", "Corvus corax")], { push: { ...mallory, keyCreatedAt: later } });
    assert.equal(young.notOwned, 1);
    const old = await ingestEvents([ev("3", "old", "Turdus philomelos")], { push: { ...alice, keyCreatedAt: new Date(Date.now() - 86400_000) } });
    assert.equal(old.updated, 1);
    const [o] = await sql`SELECT owner_key FROM deployments WHERE id = ${`birdnet-go:${tag}-old`}`;
    assert.equal(o.owner_key, "key:900001");

    // A Base set up again: a new device with the same hardware id takes its station over; other hardware cannot.
    const hw = `hw${tag}`;
    await sql`INSERT INTO devices (id, name, model, source_system, hardware_id, created_at) VALUES
      (${`wnd_${tag}_1`}, 'Base', 'wildnetwork-base', 'birdnet-go', ${hw}, now() - interval '30 days')`;
    await sql`INSERT INTO devices (id, name, model, source_system, hardware_id) VALUES
      (${`wnd_${tag}_2`}, 'Base again', 'wildnetwork-base', 'birdnet-go', ${hw}),
      (${`wnd_${tag}_3`}, 'Other', 'wildnetwork-base', 'birdnet-go', 'other-hw'), (${`wnd_${tag}_4`}, 'No hw', 'wildnetwork-base', 'birdnet-go', NULL)`;
    const dev = (n: number) => ({ owner: `device:wnd_${tag}_${n}`, deviceId: `wnd_${tag}_${n}`, keyCreatedAt: later });
    assert.equal((await ingestEvents([ev("5", "base", "Turdus merula")], { push: dev(1) })).inserted, 1);
    assert.equal((await ingestEvents([ev("6", "base", "Corvus corax")], { push: dev(3) })).notOwned, 1);
    assert.equal((await ingestEvents([ev("6", "base", "Corvus corax")], { push: dev(4) })).notOwned, 1);
    assert.equal((await ingestEvents([ev("6", "base", "Turdus merula")], { push: dev(2) })).inserted, 1);
    const [b] = await sql`SELECT owner_key FROM deployments WHERE id = ${`birdnet-go:${tag}-base`}`;
    assert.equal(b.owner_key, `device:wnd_${tag}_2`);
    // The old registration no longer writes to it.
    assert.equal((await ingestEvents([ev("7", "base", "Turdus merula")], { push: dev(1) })).notOwned, 1);

    // Pulled data (no owner) still updates its own rows.
    await ingestEvents([ev("4", "pulled", "Turdus merula")]);
    const pulled = await ingestEvents([ev("4", "pulled", "Turdus philomelos")]);
    assert.equal(pulled.updated, 1);
  } finally {
    await sql`DELETE FROM events WHERE event_id LIKE ${`birdnet-go:${tag}:%`}`;
    await sql`DELETE FROM deployments WHERE id LIKE ${`birdnet-go:${tag}-%`}`;
    await sql`DELETE FROM devices WHERE id = ${`wnd_${tag}`} OR id LIKE ${`wnd_${tag}_%`}`;
    await sql.end();
  }
});
