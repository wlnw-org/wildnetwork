import { test } from "node:test";
import assert from "node:assert/strict";
import { campusLevel, cleanSlug, stationRefs, validateRegistration } from "./campus";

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
