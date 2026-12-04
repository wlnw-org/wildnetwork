-- Publishable project page (W1): report text written by the owner, a spotlight species and the live datasets behind it.
-- Safe to re-run; no data is backfilled. A project's report stays hidden from visitors until report_published is set.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS about text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS methods text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS results text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS stakeholders text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS spotlight text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS report_published boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS project_datasets (
  project_id  text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  dataset_id  text NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  added_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, dataset_id)
);
CREATE INDEX IF NOT EXISTS project_datasets_dataset_idx ON project_datasets (dataset_id);
