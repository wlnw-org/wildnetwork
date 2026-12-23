import assert from "node:assert/strict";
import test from "node:test";
import { nameLabel, resolveName, type NameFacts } from "@/lib/commonNameRules";

const facts: Record<string, NameFacts> = {
  "Corvus splendens": { gbif: "House Crow", media: "House crow", local: { hi: "घरेलू कौआ" } },
  // BirdNET says Argya affinis; GBIF still files the Yellow-billed Babbler under Turdoides affinis.
  "Argya affinis": { media: "Yellow-billed babbler", local: { ta: "தவிட்டுக் குருவி" } },
  "Turdoides affinis": { gbif: "Yellow-billed Babbler" },
  "Pipistrellus coromandra": { media: "Pipistrellus coromandra" },
  "Centropus sinensis": { sent: "Greater Coucal" },
};
const synonyms = { "Argya affinis": ["Turdoides affinis"] };

test("a species with a stored name", () => {
  assert.equal(resolveName("Corvus splendens", "en", facts), "House Crow");
  assert.equal(resolveName("Centropus sinensis", "en", facts), "Greater Coucal");
});

test("a synonym: Argya affinis is the Yellow-billed Babbler", () => {
  assert.equal(resolveName("Argya affinis", "en", facts, synonyms), "Yellow-billed Babbler");
  // Without the synonym the picture title is still better than nothing.
  assert.equal(resolveName("Argya affinis", "en", facts), "Yellow-billed babbler");
});

test("an unknown species falls back to its scientific name in italics", () => {
  assert.equal(resolveName("Nova species", "en", facts), null);
  // A picture title that is only the scientific name is not a common name.
  assert.equal(resolveName("Pipistrellus coromandra", "en", facts), null);
  assert.deepEqual(nameLabel("Nova species", null), { text: "Nova species", italic: true });
  assert.deepEqual(nameLabel("Nova species", "  "), { text: "Nova species", italic: true });
  assert.deepEqual(nameLabel("Corvus splendens", "House Crow"), { text: "House Crow", italic: false });
});

test("other languages, with English when a language has no name", () => {
  assert.equal(resolveName("Corvus splendens", "hi", facts), "घरेलू कौआ");
  assert.equal(resolveName("Argya affinis", "ta", facts, synonyms), "தவிட்டுக் குருவி");
  assert.equal(resolveName("Corvus splendens", "fr", facts), "House Crow");
  assert.equal(resolveName("Argya affinis", "de", facts, synonyms), "Yellow-billed Babbler");
});
