-- WDX 0.5 group: events of one camera-trap burst, visit, track or bout share a group id, scoped to the deployment.
-- Counts treat a group as one detection per species (COUNT DISTINCT on the group key). Null for ungrouped events.
ALTER TABLE events ADD COLUMN IF NOT EXISTS group_id text;
