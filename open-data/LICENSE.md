# Licence terms for s3://wildnetwork-open-data

This bucket holds records from several sources, and **each row carries its own licence** in the `license` column (an SPDX identifier). There is no single licence for the whole bucket.

| Prefix | Licences you will find | Use |
|---|---|---|
| `events/`, `aggregates/` | `CC0-1.0`, `CC-BY-4.0` | Any purpose, including commercial use. CC BY records require attribution. |
| `noncommercial/` | `CC-BY-NC-4.0` | Non-commercial use only, with attribution. |
| `manifest.json`, `schema/`, `README.md`, `LICENSE.md` | `CC0-1.0` | Any purpose. |

Licence texts:

- CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- CC BY-NC 4.0: https://creativecommons.org/licenses/by-nc/4.0/

## Attribution

When you publish work that uses this data, please cite the dataset and credit the original sources:

- **Dataset:** Rajiah, A. (2026). Wildlife Network open wildlife detections (WDX). https://registry.opendata.aws/wildnetwork-wdx
- **Format:** Wildlife Detection Exchange (WDX), doi:10.5281/zenodo.22200864
- **Sources:** each row names its `source_system` and `source_record_id`. iNaturalist and GBIF records should be credited to their observers and publishers as their licences require. Contributed station records (`source_system = wdx`) are credited to Wildlife Network contributors.

The aggregates under `aggregates/` and `noncommercial/aggregates/` are derived only from records in the same prefix, so they carry the licence of those records.

Locations are generalised before publication (private stations to about 1 km, sensitive taxa to whole degrees with the station withheld). Please do not attempt to recover exact locations.

Questions: arunrajiah@gmail.com or https://github.com/wlnw-org/wildnetwork/issues
