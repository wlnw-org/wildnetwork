import { test } from "node:test";
import assert from "node:assert/strict";
import { birdOfMonth, campusLevel, cleanSlug, isLiveNow, mascotError, overlayRows, parseMinConf, pickClip, stationRefs, validateRegistration } from "./campus";

test("levels: highest reached and species still needed for the next", () => {
  const at = (n: number) => { const l = campusLevel(n); return [l.level?.key ?? null, l.next?.key ?? null, l.needed]; };
  assert.deepEqual(at(0), [null, "sparrow", 25]);
  assert.deepEqual(at(24), [null, "sparrow", 1]);
  assert.deepEqual(at(25), ["sparrow", "kingfisher", 25]);
  assert.deepEqual(at(49), ["sparrow", "kingfisher", 1]);
  assert.deepEqual(at(50), ["kingfisher", "hornbill", 50]);
  assert.deepEqual(at(99), ["kingfisher", "hornbill", 1]);
  assert.deepEqual(at(100), ["hornbill", null, 0]);
  assert.deepEqual(at(250), ["hornbill", null, 0]);
  assert.deepEqual(at(-3), [null, "sparrow", 25]);
});

test("cleanSlug", () => {
  assert.equal(cleanSlug("St. Joseph's College, Tiruchirappalli"), "st-joseph-s-college-tiruchirappalli");
  assert.equal(cleanSlug("  Lycée Français de Pondichéry  "), "lycee-francais-de-pondichery");
  assert.equal(cleanSlug("Arts & Science"), "arts-and-science");
  assert.equal(cleanSlug("---"), "");
  assert.ok(cleanSlug("x".repeat(100)).length <= 60);
  assert.match(cleanSlug("a ".repeat(40)), /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("stationRefs reads slugs and ids", () => {
  assert.deepEqual(stationRefs("wildnetwork-base~b56b39863ae3, wildnetwork-base:b56b39863ae3\nbirdnet-go:abc"), ["wildnetwork-base:b56b39863ae3", "birdnet-go:abc"]);
  assert.deepEqual(stationRefs("  "), []);
});

const good = {
  institution: "Government Higher Secondary School", kind: "school", city: "Madurai", state: "Tamil Nadu",
  teacherName: "Test Teacher", teacherSubject: "Biology", teacherEmail: "Teacher@Example.org", teacherPhone: "+00 00000-00000",
  students: "120", build: "solar", needsFunding: true, notes: "We have a garden.",
};

test("validateRegistration: good input is cleaned", () => {
  const r = validateRegistration({ ...good, institution: "  Government   Higher Secondary School " });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.reg.institution, "Government Higher Secondary School");
  assert.equal(r.reg.teacherEmail, "teacher@example.org");
  assert.equal(r.reg.students, 120);
  assert.equal(r.reg.build, "solar");
  assert.equal(r.reg.needsFunding, true);
  const min = validateRegistration({ ...good, teacherSubject: "", teacherPhone: "", students: "", build: "x", needsFunding: undefined, notes: "" });
  assert.ok(min.ok && min.reg.teacherPhone === null && min.reg.students === null && min.reg.build === null && !min.reg.needsFunding && min.reg.notes === null);
});

test("validateRegistration: missing fields", () => {
  for (const k of ["institution", "kind", "city", "state", "teacherName", "teacherEmail"]) {
    const r = validateRegistration({ ...good, [k]: "" });
    assert.equal(r.ok, false, k);
  }
});

test("validateRegistration: bad email, phone and numbers", () => {
  for (const e of ["priya", "priya@", "priya@example", "pr iya@example.org", `${"a".repeat(65)}@example.org`]) assert.equal(validateRegistration({ ...good, teacherEmail: e }).ok, false, e);
  for (const p of ["call me", "12", "+91 (984) 000", "00000#00000"]) assert.equal(validateRegistration({ ...good, teacherPhone: p }).ok, false, p);
  for (const s of ["-1", "2.5", "lots", "1000001"]) assert.equal(validateRegistration({ ...good, students: s }).ok, false, s);
});

test("validateRegistration: too-long fields", () => {
  assert.equal(validateRegistration({ ...good, institution: "x".repeat(151) }).ok, false);
  assert.equal(validateRegistration({ ...good, city: "x".repeat(81) }).ok, false);
  assert.equal(validateRegistration({ ...good, teacherName: "x".repeat(121) }).ok, false);
  assert.equal(validateRegistration({ ...good, notes: "x".repeat(2001) }).ok, false);
  assert.ok(validateRegistration({ ...good, notes: "x".repeat(2000) }).ok);
});

test("stationRefs accepts full station page URLs", () => {
  assert.deepEqual(stationRefs("https://wlnw.org/stations/wildnetwork-base~b56b39863ae3?x=1\nwildnetwork-base~b56b39863ae3/"), ["wildnetwork-base:b56b39863ae3"]);
});


const sens = (s: string) => s.startsWith("Manis");

test("bird of the month: biggest rise in weeks, ties by detections, never protected", () => {
  const r = (sci: string, weeksThis: number, weeksPrev: number, detThis = 1, daysThis = 1) => ({ sci, weeksThis, weeksPrev, detThis, daysThis });
  assert.deepEqual(birdOfMonth([r("A a", 2, 1), r("B b", 3, 0), r("Manis crassicaudata", 4, 0)], sens), { sci: "B b", reason: "new" });
  assert.deepEqual(birdOfMonth([r("A a", 3, 1, 5), r("B b", 3, 1, 9)], sens), { sci: "B b", reason: "more" });
  assert.deepEqual(birdOfMonth([r("A a", 2, 2, 5, 3), r("B b", 1, 3, 9, 6)], sens), { sci: "B b", reason: "days" });
  assert.equal(birdOfMonth([r("Manis crassicaudata", 4, 0)], sens), null);
  assert.equal(birdOfMonth([], sens), null);
});

test("mascot must be the campus's own, never protected", () => {
  assert.equal(mascotError("Eudynamys scolopaceus", ["Eudynamys scolopaceus"], sens), null);
  assert.match(mascotError("Manis crassicaudata", ["Manis crassicaudata"], sens)!, /protected/);
  assert.match(mascotError("Corvus splendens", ["Eudynamys scolopaceus"], sens)!, /heard/);
});

test("clip source order: shared campus clip, then xeno-canto, never for protected species", () => {
  const xc = [{ file: "https://xeno-canto.org/1/download", url: "https://xeno-canto.org/1", recordist: "R", license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" } }];
  const st = { url: "https://base.example/clip.mp3", type: "audio", shared: true, station: "wildnetwork-base:x" };
  assert.equal(pickClip(false, st, xc)?.kind, "campus");
  assert.equal(pickClip(false, { ...st, shared: false }, xc)?.kind, "xc");
  assert.equal(pickClip(false, { ...st, url: "http://192.168.1.5/clip.mp3" }, xc)?.kind, "xc");
  assert.equal(pickClip(false, { ...st, type: "image" }, null), null);
  assert.equal(pickClip(true, st, xc), null);
  const c = pickClip(false, null, xc);
  assert.ok(c?.kind === "xc" && c.recordist === "R" && c.license === "CC BY 4.0" && c.page.startsWith("https://"));
});

test("overlay rows drop protected species and apply the confidence floor", () => {
  const rows = [
    { t: "2026-12-23T05:00:00Z", sci: "A a", common: "A", grp: "avian", conf: 0.9, station: "s" },
    { t: "2026-12-23T05:01:00Z", sci: null, common: null, grp: "mammal", conf: null, station: "s", sensitive: true as const },
    { t: "2026-12-23T05:02:00Z", sci: "B b", common: "B", grp: "avian", conf: 0.6, station: "s" },
  ];
  assert.deepEqual(overlayRows(rows, 0).map((r) => r.sci), ["A a", "B b"]);
  assert.deepEqual(overlayRows(rows, 0.8).map((r) => r.sci), ["A a"]);
  assert.equal(parseMinConf("0.8"), 0.8);
  assert.equal(parseMinConf("abc"), 0);
  assert.equal(parseMinConf("5"), 0);
  assert.equal(parseMinConf(null), 0);
});

test("listening live for 15 minutes after the newest detection", () => {
  const now = Date.parse("2026-12-23T06:00:00Z");
  assert.equal(isLiveNow("2026-12-23T05:50:00Z", now), true);
  assert.equal(isLiveNow("2026-12-23T05:40:00Z", now), false);
  assert.equal(isLiveNow(null, now), false);
});
