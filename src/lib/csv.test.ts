import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "./csv";

test("formula-like text is defused, numbers are not", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvCell("+1 call me"), "'+1 call me");
  assert.equal(csvCell("\tx"), "'\tx");
  assert.equal(csvCell(-12.3), "-12.3");
  assert.equal(csvCell("-12.3"), "-12.3");
  assert.equal(csvCell("-1e-5"), "-1e-5");
  assert.equal(csvCell("a,b"), `"a,b"`);
  assert.equal(csvCell(null), "");
  assert.equal(csvCell("Turdus merula"), "Turdus merula");
});
