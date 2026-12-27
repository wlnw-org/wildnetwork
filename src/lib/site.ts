export const SITE = "https://wlnw.org";
export const SITE_NAME = "Wildlife Network";
/** Help guide on why protected species are rounded to 1 degree or left unnamed (linked from every such note and export). */
export const PROTECTED_HELP = "/help/site/protected-species";
/** Wildlife Network Studio, the free desktop app: its page here, with one-click downloads. */
export const STUDIO_URL = "/studio";
export const STUDIO_RELEASES = "https://github.com/wlnw-org/wlnw-studio/releases";
/** Fixed-name copies attached to every release (see the wlnw-studio build workflow), so these always get the newest version. */
const STUDIO_LATEST = `${STUDIO_RELEASES}/latest/download`;
export const STUDIO_DOWNLOADS = {
  mac: `${STUDIO_LATEST}/Wildlife-Network-Studio-mac-arm64.dmg`,
  macIntel: `${STUDIO_LATEST}/Wildlife-Network-Studio-mac-intel.dmg`,
  windows: `${STUDIO_LATEST}/Wildlife-Network-Studio-windows-x64-setup.exe`,
  windowsMsi: `${STUDIO_LATEST}/Wildlife-Network-Studio-windows-x64.msi`,
  linux: `${STUDIO_LATEST}/Wildlife-Network-Studio-linux-x64.AppImage`,
  linuxDeb: `${STUDIO_LATEST}/Wildlife-Network-Studio-linux-x64.deb`,
};
/** Counted download links (src/app/api/v1/studio/download); each redirects to the matching STUDIO_DOWNLOADS file. */
export const studioDownload = (os: keyof typeof STUDIO_DOWNLOADS) => `/api/v1/studio/download?os=${os}`;
export const SITE_DESCRIPTION =
  "A live, open map of bird, bat and other animal movement, built from thousands of community sensors. See where a species is now, when it arrives, and how it moves through the year.";

/** "Hirundo rustica" -> "hirundo-rustica" */
export const speciesSlug = (scientificName: string) => scientificName.toLowerCase().replace(/\s+/g, "-");

/** Open data releases (GBIF-derived only), newest first. Built by scripts/release.mts and attached to a GitHub release. */
/** Concept DOI: always resolves to the newest release, so it is the one to cite for "the Wildlife Network open data". */
export const DATA_CONCEPT_DOI = "10.5281/zenodo.23193453";

export const DATA_RELEASES: { date: string; url: string; zip: string; weeks: string; rows: { weekly: number; effort: number; arrivals: number; datasets: number; taxa?: number }; doi?: string; notes?: string; period?: string; methods?: string }[] = [
  {
    date: "2026-12-27",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-12-27",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-12-27/wildnetwork-open-2026-12-27.zip",
    weeks: "22 Dec 2025 to 13 Dec 2026",
    period: "2025-12-22/2026-12-13",
    rows: { weekly: 570964, effort: 54535, arrivals: 7530, datasets: 447, taxa: 21952 },
    doi: "10.5281/zenodo.25696322",
    methods: "0.31",
    notes: "Release 6: adds mammals (bats stay their own class; Grey Whale and Killer Whale are in a marine class) and runs to December 2026. Arrival rules as in release 5.",
  },
  {
    date: "2026-10-30",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-10-30",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-10-30/wildnetwork-open-2026-10-30.zip",
    weeks: "27 Oct 2025 to 12 Oct 2026",
    period: "2025-10-27/2026-10-18",
    rows: { weekly: 352350, effort: 15986, arrivals: 4399, datasets: 286, taxa: 16765 },
    doi: "10.5281/zenodo.23796380",
    methods: "0.16",
    notes: "Release 5: methods 0.16. Arrival dates need a real absence, so residents that fall quiet no longer get one, and dates whose 90% interval is wider than 8 weeks are dropped. Weekly records and effort are built as before; use this release for arrival dates.",
  },
  {
    date: "2026-10-28",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-10-28",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-10-28/wildnetwork-open-2026-10-28.zip",
    weeks: "27 Oct 2025 to 12 Oct 2026",
    period: "2025-10-27/2026-10-18",
    rows: { weekly: 352350, effort: 15986, arrivals: 4724, datasets: 284, taxa: 16765 },
    doi: "10.5281/zenodo.23731681",
    methods: "0.13",
    notes: "Release 4: methods 0.13 (arrival estimates on the site can be reviewed by researchers; this file's GBIF-only arrivals are unfiltered so the two can be compared), a year up to 12 October 2026.",
  },
  {
    date: "2026-10-25",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-10-25",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-10-25/wildnetwork-open-2026-10-25.zip",
    weeks: "20 Oct 2025 to 5 Oct 2026",
    period: "2025-10-20/2026-10-11",
    rows: { weekly: 364108, effort: 16345, arrivals: 4716, datasets: 287, taxa: 17069 },
    doi: "10.5281/zenodo.23649030",
    methods: "0.12",
    notes: "Release 3: a year up to 5 October 2026, arrival weeks with 90% intervals and how often a season was found (arrival_low, arrival_high, arrival_support), methods 0.12, published as Wildlife Network at wlnw.org.",
  },
  {
    date: "2026-10-07",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-10-07",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-10-07/wildnetwork-open-2026-10-07.zip",
    weeks: "6 Oct 2025 to 21 Sep 2026",
    rows: { weekly: 376243, effort: 16874, arrivals: 4693, datasets: 284, taxa: 17549 },
    doi: "10.5281/zenodo.23206867",
    notes: "Release 2: GBIF species keys on every row, taxa.csv, and reproducibility notes.",
  },
  {
    date: "2026-10-06",
    url: "https://github.com/wlnw-org/wildnetwork/releases/tag/data-2026-10-06",
    zip: "https://github.com/wlnw-org/wildnetwork/releases/download/data-2026-10-06/wildnetwork-open-2026-10-06.zip",
    weeks: "6 Oct 2025 to 21 Sep 2026",
    rows: { weekly: 376243, effort: 16874, arrivals: 4693, datasets: 284 },
    doi: "10.5281/zenodo.23193454",
  },
];

/** Published uses of the data (papers, theses, notebooks, reports), newest first, shown on /research. Add entries as they appear. */
export const DATA_USES: { title: string; authors: string; year: number; url: string; kind: "paper" | "preprint" | "thesis" | "notebook" | "report" }[] = [];

/** Classes whose species pages are indexed on the strength of an arrival date (insects and others only via India, UK or city lists). */
export const INDEXED_GROUPS = new Set(["avian", "bat", "amphibian", "mammal"]);

/** Official Wildlife Network accounts: footer icons, the map's About panel and Organization sameAs on the home page. */
export const SOCIAL: { name: string; href: string; label: string }[] = [
  { name: "YouTube", href: "https://www.youtube.com/@wlnw-org", label: "Video guides on YouTube" },
  { name: "GitHub", href: "https://github.com/wlnw-org", label: "Open source code on GitHub" },
  { name: "LinkedIn", href: "https://www.linkedin.com/company/wildlife-network/", label: "Wildlife Network on LinkedIn" },
  { name: "X", href: "https://x.com/wlnw_org", label: "Wildlife Network on X" },
];

/** BirdEcho phone app (repo arunrajiah/birdecho). */
export const BIRDECHO = {
  play: "https://play.google.com/store/apps/details?id=dev.arunrajiah.birdecho",
  appStore: "https://apps.apple.com/app/birdecho/id6831905164",
  releases: "https://github.com/arunrajiah/birdecho/releases/latest",
  source: "https://github.com/arunrajiah/birdecho",
  video: "https://youtu.be/qYWjUrJg02M",
};
