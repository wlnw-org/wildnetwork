import { test } from "node:test";
import assert from "node:assert/strict";
import { _resetMemo, every, memo } from "./memo";

test("fresh answers come from memory, stale ones refresh in the background", async () => {
  _resetMemo();
  let t = 0, calls = 0;
  const clock = () => t;
  const compute = async () => ++calls;
  assert.equal(await memo("k", 100, 100, compute, clock), 1);
  t = 50;
  assert.equal(await memo("k", 100, 100, compute, clock), 1);
  t = 150; // stale: old value now, one refresh behind the scenes
  assert.equal(await memo("k", 100, 100, compute, clock), 1);
  await new Promise((r) => setImmediate(r));
  assert.equal(calls, 2);
  assert.equal(await memo("k", 100, 100, compute, clock), 2);
  t = 1000; // too old: computed now
  assert.equal(await memo("k", 100, 100, compute, clock), 3);
});

test("callers at the same time share one computation, and failures are not kept", async () => {
  _resetMemo();
  let calls = 0;
  const slow = () => new Promise<number>((r) => setTimeout(() => r(++calls), 10));
  const [a, b] = await Promise.all([memo("s", 1000, 0, slow), memo("s", 1000, 0, slow)]);
  assert.equal(a, 1); assert.equal(b, 1); assert.equal(calls, 1);
  await assert.rejects(memo("f", 1000, 0, async () => { throw new Error("db down"); }));
  assert.equal(await memo("f", 1000, 0, async () => "ok"), "ok");
});

test("a gate opens at most once per interval", () => {
  _resetMemo();
  assert.ok(every("g", 60_000, 0));
  assert.ok(!every("g", 60_000, 30_000));
  assert.ok(every("g", 60_000, 61_000));
});

test("entries past their stale window are dropped when something new is stored", async () => {
  _resetMemo();
  let t = 0;
  const clock = () => t;
  for (let i = 0; i < 50; i++) await memo(`old${i}`, 100, 100, async () => i, clock);
  t = 1000; // all fifty are now past ttl + stale
  let calls = 0;
  await memo("new", 100, 100, async () => ++calls, clock);
  // An old key is computed again, so it was not kept.
  let recomputed = false;
  await memo("old0", 100, 100, async () => { recomputed = true; return 0; }, clock);
  assert.ok(recomputed);
});

test("large non-string answers count their real size", async () => {
  _resetMemo();
  const big = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: "x".repeat(5000) })); // about 10 MB as JSON
  for (let i = 0; i < 10; i++) await memo(`big${i}`, 60_000, 60_000, async () => big);
  // 48 MB cap: the oldest of ten 10 MB answers were dropped, so big0 is computed again.
  let recomputed = false;
  await memo("big0", 60_000, 60_000, async () => { recomputed = true; return big; });
  assert.ok(recomputed);
});
