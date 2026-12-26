import { test } from "node:test";
import assert from "node:assert/strict";
import { convert, currencyFor, formatInr, regionOf, roughly } from "./prices";

test("rounding steps", () => {
  assert.equal(roughly(75.3), 75);
  assert.equal(roughly(43), 45);
  assert.equal(roughly(161), 160);
  assert.equal(roughly(269), 270);
  assert.equal(roughly(12193), 12000);
  assert.equal(roughly(1.2), 5);
});

test("conversion matches the hardware guide's dollar figures", () => {
  assert.equal(convert(15000, "USD"), 160);
  assert.equal(convert(25000, "USD"), 270);
  assert.equal(convert(7000, "INR"), 7000);
});

test("currency by country, USD otherwise", () => {
  assert.equal(currencyFor("IN"), "INR");
  assert.equal(currencyFor("de"), "EUR");
  assert.equal(currencyFor("GB"), "GBP");
  assert.equal(currencyFor("AQ"), "USD");
  assert.equal(currencyFor(null), "USD");
});

test("region from a language tag", () => {
  assert.equal(regionOf("en-IN"), "IN");
  assert.equal(regionOf("zh-Hant-TW"), "TW");
  assert.equal(regionOf("fr"), null);
});

test("formatting", () => {
  assert.equal(formatInr(7000, "USD", "en"), "$75");
  assert.equal(formatInr(7000, "INR", "en"), "₹7,000");
  assert.equal(formatInr(15000, "INR", "en"), "₹15,000");
});
