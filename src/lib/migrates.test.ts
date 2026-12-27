import { test } from "node:test";
import assert from "node:assert/strict";
import { migrationAnswer, migrationText } from "./migrates";

const R = (region: string, areas: number, yearRound: number, seasonal = areas - yearRound, allYearInContinent = false) => ({ region, areas, yearRound, seasonal, allYearInContinent });

test("arrivals everywhere, never all year: a migrant", () => {
  const a = migrationAnswer({ grp: "avian", regions: [R("Europe", 47, 0), R("Africa", 14, 1)] });
  assert.equal(a?.kind, "yes");
  assert.equal(migrationText(a!), "Yes, it migrates. It arrives each year after weeks away in Europe and Africa.");
});

test("all year in one region, arrivals in another: partly", () => {
  const a = migrationAnswer({ grp: "avian", regions: [R("Europe", 49, 33), R("Asia", 8, 0)] });
  assert.equal(a?.kind, "partly");
  assert.deepEqual(a?.migrant, ["Asia"]);
  assert.deepEqual(a?.resident, ["Europe"]);
});

test("UK or India season counts as migration even without arrival dates", () => {
  assert.equal(migrationAnswer({ grp: "avian", regions: [], uk: "summer" })?.kind, "yes");
  assert.equal(migrationAnswer({ grp: "avian", regions: [R("Europe", 49, 43)], india: "winter" })?.kind, "partly");
  assert.match(migrationText(migrationAnswer({ grp: "avian", regions: [], india: "passage" })!), /passes through India/);
});

test("recorded all year wherever measured: not where we can measure", () => {
  const a = migrationAnswer({ grp: "avian", regions: [R("North America", 46, 32)] });
  assert.equal(a?.kind, "no");
  assert.match(migrationText(a!), /^Not where Wildlife Network can measure it/);
});

test("in-between or thinly covered continents are left out", () => {
  // 3 of 14 year-round (21%) is neither resident nor migratory; 0 of 4 areas is too few to call.
  assert.equal(migrationAnswer({ grp: "avian", regions: [R("Asia", 14, 3), R("Africa", 4, 0)] }), null);
  const a = migrationAnswer({ grp: "avian", regions: [R("Europe", 49, 37), R("Asia", 14, 3)] });
  assert.equal(a?.kind, "no");
  assert.deepEqual(a?.resident, ["Europe"]);
});

test("swift-like: all year somewhere in Africa but seasonal area by area is still a migrant", () => {
  assert.equal(migrationAnswer({ grp: "avian", regions: [R("Africa", 14, 1, 12, true)] })?.kind, "yes");
});

test("sparrow-like: thin data in a continent where it is recorded all year is not read as migration", () => {
  const a = migrationAnswer({ grp: "avian", regions: [R("Europe", 49, 37), R("South America", 13, 1, 6)] });
  assert.equal(a?.kind, "no");
});

test("resident also needs enough areas", () => {
  assert.equal(migrationAnswer({ grp: "avian", regions: [R("Africa", 2, 1)] }), null);
});

test("nothing to go on, or a class we do not answer for: no answer", () => {
  assert.equal(migrationAnswer({ grp: "avian", regions: [] }), null);
  assert.equal(migrationAnswer({ grp: "insect", regions: [R("Europe", 30, 0)] }), null);
  assert.equal(migrationAnswer({ grp: "avian", regions: [], uk: "unknown", india: null }), null);
});
