import { test } from "node:test";
import assert from "node:assert/strict";
import { METHOD_HUMAN, METHOD_MACHINE, cleanText, methodSentences, mondayOf, onAxis, weekAxis, withoutProtected } from "./projectStats";

test("mondayOf matches Postgres weeks (Monday start, UTC)", () => {
  assert.equal(mondayOf("2026-12-04"), "2026-11-30"); // Friday
  assert.equal(mondayOf("2026-11-30"), "2026-11-30"); // Monday
  assert.equal(mondayOf("2026-12-06"), "2026-11-30"); // Sunday
});

test("weekAxis covers first to last week and keeps only the newest weeks", () => {
  assert.deepEqual(weekAxis("2026-11-18", "2026-12-04"), ["2026-11-16", "2026-11-23", "2026-11-30"]);
  const long = weekAxis("2024-01-01", "2026-12-04", 52);
  assert.equal(long.length, 52);
  assert.equal(long.at(-1), "2026-11-30");
  assert.deepEqual(weekAxis(null, "2026-12-04"), []);
});

test("onAxis fills empty weeks with 0 and drops weeks off the axis", () => {
  const axis = ["2026-11-16", "2026-11-23", "2026-11-30"];
  assert.deepEqual(onAxis(axis, [{ week: "2026-11-30", n: 4 }, { week: "2026-11-16", n: 2 }, { week: "2025-01-06", n: 9 }]), [2, 0, 4]);
});

test("withoutProtected names only unprotected species and lists the hidden ones once", () => {
  const rows = [{ scientific_name: "Turdus merula" }, { scientific_name: "Pitta x" }, { scientific_name: "Pitta x" }];
  const r = withoutProtected(rows, (n) => n.startsWith("Pitta"));
  assert.deepEqual(r.shown.map((x) => x.scientific_name), ["Turdus merula"]);
  assert.deepEqual(r.hidden, ["Pitta x"]);
});

test("cleanText trims, caps and turns empty into null", () => {
  assert.equal(cleanText("  hi\r\n\n\n\nthere "), "hi\n\nthere");
  assert.equal(cleanText("   "), null);
  assert.equal(cleanText("abcdef", 3), "abc");
});

test("methodSentences gives one sentence per way of recording", () => {
  const s = methodSentences([
    { method: "machine", classifier: "BirdNET", min_conf: 0.8 },
    { method: "machine", classifier: "BirdNET", min_conf: 0.8 },
    { method: "human", classifier: null, min_conf: 0 },
  ]);
  assert.equal(s.length, 2);
  assert.deepEqual(s[0], { k: METHOD_MACHINE, v: { classifier: "BirdNET", conf: 0.8 } });
  assert.deepEqual(s[1], { k: METHOD_HUMAN });
});
