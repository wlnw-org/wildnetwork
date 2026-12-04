import { test } from "node:test";
import assert from "node:assert/strict";
import { collapseGroups, groupKey } from "./group";
import { eventRow } from "./ingest";
import { validateWdx } from "./validate";
import type { WdxEvent } from "./types";

const ev = (id: string, start: string, name: string, conf: number, group?: string, dep = "cam1", system = "speciesnet") => ({
  wdx: "0.5", eventId: `${system}:${id}`, eventStart: start,
  deployment: { deploymentId: dep, latitude: 12.9, longitude: 77.6, sensorType: "camera-trap" },
  detection: { scientificName: name, confidence: conf, classifier: { name: "SpeciesNet", version: "4.0" } },
  source: { system },
  ...(group ? { group: { groupId: group, type: "sequence" } } : {}),
});

test("a v0.5 event with a group is valid and keeps its group id", () => {
  const e = ev("a", "2026-12-01T01:00:00Z", "Axis axis", 0.9, "seq-1");
  const v = validateWdx(e);
  assert.equal(v.ok, true, (v.errors ?? []).join("; "));
  assert.equal(eventRow(e as unknown as WdxEvent).group_id, "seq-1");
  assert.equal(eventRow(ev("b", "2026-12-01T01:00:00Z", "Axis axis", 0.9) as unknown as WdxEvent).group_id, null);
});

test("a group type outside the list is rejected", () => {
  const e = { ...ev("a", "2026-12-01T01:00:00Z", "Axis axis", 0.9), group: { groupId: "x", type: "herd" } };
  assert.equal(validateWdx(e).ok, false);
});

test("a burst counts once per species, keeping the earliest start and the best score", () => {
  const out = collapseGroups([
    ev("1", "2026-12-01T01:00:02Z", "Axis axis", 0.7, "seq-1"),
    ev("2", "2026-12-01T01:00:00Z", "Axis axis", 0.95, "seq-1"),
    ev("3", "2026-12-01T01:00:01Z", "Cuon alpinus", 0.8, "seq-1"),
    ev("4", "2026-12-01T02:00:00Z", "Axis axis", 0.6),
    ev("5", "2026-12-01T02:00:01Z", "Axis axis", 0.6),
  ]);
  assert.equal(out.length, 4);
  const chital = out.find((e) => e.group && e.detection.scientificName === "Axis axis")!;
  assert.equal(chital.eventStart, "2026-12-01T01:00:00Z");
  assert.equal(chital.detection.confidence, 0.95);
});

test("the same group id on another deployment or system is a different group", () => {
  const out = collapseGroups([
    ev("1", "2026-12-01T01:00:00Z", "Axis axis", 0.9, "1"),
    ev("2", "2026-12-01T01:00:00Z", "Axis axis", 0.9, "1", "cam2"),
    ev("3", "2026-12-01T01:00:00Z", "Axis axis", 0.9, "1", "cam1", "megadetector"),
  ]);
  assert.equal(out.length, 3);
  assert.notEqual(groupKey(out[0]), groupKey(out[1]));
});
