import { test } from "node:test";
import assert from "node:assert/strict";
import { DIRECTORY_MIN, bigEnough, projectPoint, roundKm, wholeDegree } from "./directory";

test("bigEnough: records alone, or weeks for stations", () => {
  assert.equal(bigEnough(DIRECTORY_MIN.RECORDS), true);
  assert.equal(bigEnough(DIRECTORY_MIN.RECORDS - 1), false);
  assert.equal(bigEnough(10, DIRECTORY_MIN.WEEKS), true);
  assert.equal(bigEnough(10, DIRECTORY_MIN.WEEKS - 1), false);
  assert.equal(bigEnough(10, null), false);
});

test("roundKm never publishes finer than the step", () => {
  assert.equal(roundKm(51.5074, 111), 52);
  assert.equal(roundKm(51.5074, 11.1), 51.5);
  assert.equal(wholeDegree(-0.6), -1);
});

test("projectPoint leaves protected species out and uses the coarsest precision", () => {
  const spots = [
    { scientific_name: "Turdus merula", n: 3, lat: 10.04, lon: 20.04, precision_km: 1 },
    { scientific_name: "Aquila heliaca", n: 100, lat: 40, lon: 40, precision_km: 1 },
    { scientific_name: "Erithacus rubecula", n: 1, lat: 10, lon: 20, precision_km: 11.1 },
  ];
  const p = projectPoint(spots, (n) => n.startsWith("Aquila"));
  assert.deepEqual(p, { lat: 10, lon: 20 });
  assert.equal(projectPoint(spots.slice(1, 2), (n) => n.startsWith("Aquila")), null);
  assert.equal(projectPoint([], () => false), null);
});
