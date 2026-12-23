-- Other scientific names for a species (GBIF backbone: the accepted name and its synonyms), looked up once per name so
-- common names stored under an older or newer name can be found (BirdNET says Argya affinis, GBIF still files the
-- Yellow-billed Babbler as Turdoides affinis). An empty list is cached too: it means GBIF knows no other name.
CREATE TABLE IF NOT EXISTS name_synonyms (
  scientific_name text PRIMARY KEY,
  names           text[] NOT NULL DEFAULT '{}',
  fetched_at      timestamptz NOT NULL DEFAULT now()
);
