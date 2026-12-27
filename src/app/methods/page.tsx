import type { Metadata } from "next";
import { MIGRATES } from "@/lib/migrates";
import Link from "next/link";
import PausedNotice from "@/components/PausedNotice";
import { BIRDWEATHER_PAUSED } from "@/lib/sources";
import { METHODS_VERSION, MIN_CELL_DETECTIONS, MIN_EFFORT_DAY, MIN_EFFORT_WEEK, OBSERVED, RANGE, SMALL_CLASS, UPLOAD_CHECK, YEAR_ROUND_Q25 } from "@/lib/methods";
import { BOOT } from "@/lib/uncertainty";
import { PHENOLOGY } from "@/lib/phenology";

export const metadata: Metadata = {
  title: "Methods: how wildlife movement is measured",
  alternates: { canonical: "/methods" },
  description: "How Wildlife Network measures wildlife movement, how it corrects for observation effort, and what its limits are.",
};

const GH = "https://github.com/wlnw-org/wildnetwork/blob/main";

export default function Methods() {
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100">Methods</h1>
        <p className="mt-1 text-sm text-slate-400">Version {METHODS_VERSION} · updated 15 November 2026</p>

        {BIRDWEATHER_PAUSED && <PausedNotice className="mt-6" />}

        <p className="mt-6">
          This page states exactly how each number on Wildlife Network is produced, and where it can mislead. If you plan to use these measures in research,
          read the <a href="#limits" className="text-cyan-400 hover:underline">known limits</a> first. The code that computes everything is public and linked
          from each section.
        </p>
        <div className="mt-5 rounded-lg border border-white/10 bg-white/5 p-4 text-sm">
          <p className="font-medium text-slate-100">In short</p>
          <ul className="mt-1 list-disc pl-5 space-y-1">
            <li>Every record says a species was identified at a place and time, mostly by software listening to sound, which makes mistakes.</li>
            <li>Some areas have many recorders and some have few, so we compare each species with everything recorded in the same place and week, not with raw counts.</li>
            <li>Numbers are weakest where few people record, for rare species, and for birds that stay all year.</li>
          </ul>
          <p className="mt-3 font-medium text-slate-100">On this page</p>
          <ol className="mt-1 grid gap-x-6 sm:grid-cols-2 list-decimal pl-5">
            {[["data", "Data"], ["effort", "Correcting for observation effort"], ["measures", "Measures"], ["check", "A worked check"], ["limits", "Known limits"], ["use", "Using and citing"], ["changes", "Changes"]].map(([id, label]) => (
              <li key={id}><a href={`#${id}`} className="text-cyan-400 hover:underline">{label}</a></li>
            ))}
          </ol>
        </div>

        <H2 id="data">1. Data</H2>
        <p>
          A <b>detection</b> is one record that a species was identified at a place and time, by a classifier or a person. Wildlife Network currently holds five main kinds:
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>Acoustic detections</b> from BirdWeather community stations: birds, frogs, insects and some mammals identified by BirdNET, and bats identified by BirdWeather&apos;s ultrasonic classifier. This is the large majority of the data. Detections only: soundscapes and recording links are never taken, at BirdWeather&apos;s request. Paused from 2 to 6 October 2026 while terms were discussed.</li>
          <li><b>Published observations</b> through <a href="https://www.gbif.org" className="text-cyan-400 hover:underline">GBIF</a>, limited to records their publishers released under CC0 or CC BY 4.0 (mostly national recording schemes such as Artportalen, the Norwegian Species Observation Service and Arter.dk). Live records are those GBIF indexed in the last days; the weekly history is counted straight from GBIF per cell and week, and includes iNaturalist&apos;s licensed records. Each dataset is cited by DOI in the credits.</li>
          <li><b>Community observations</b> from iNaturalist, limited to CC0 and CC BY records.</li>
          <li><b>Device detections</b> pushed by contributors running wdx-agent on BirdNET-Pi, BirdNET-Go or camera traps.</li>
          <li><b>Contributed datasets</b>: detection tables that researchers upload from their own recorders (see below). They count only once checked and live.</li>
        </ul>
        <H3><span id="datasets" className="scroll-mt-6">Contributed datasets</span></H3>
        <p>
          A researcher signed in with ORCID describes a <Link href="/datasets" className="text-cyan-400 hover:underline">dataset</Link> (people, licence,
          recorder, classifier and its confidence cut-off) and uploads detection tables from BirdNET, Kaleidoscope or any CSV with a date, a species and a place.
          Tables are read in the browser first. Rows without a usable date, place or confidence, rows below the chosen cut-off (0.8 unless the owner sets another)
          and non-animal classes are left out. Names are matched to the GBIF backbone (species, subspecies counted as their species, or genus); names GBIF does not
          recognise are left out unless the uploader gives the scientific name. The same site, species and time count once. Each record is then checked:
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>Season and place</b>: <i>passed</i> when another source recorded the species in the same 5 degree cell or the eight around it within {UPLOAD_CHECK.WEEK_WINDOW} weeks of the same time of year; <i>flagged</i> when it did not although those cells and weeks were watched (other sources&apos; detections of the class at least {UPLOAD_CHECK.MIN_EFFORT_FACTOR} times the weekly minimum); <i>unchecked</i> when the area is too thinly watched to say.</li>
          <li><b>Range</b>: flagged when the species is a <a href="#range" className="text-cyan-400 hover:underline">range outlier</a> for that cell.</li>
          <li><b>Bursts</b>: more than {UPLOAD_CHECK.BURST_PER_MINUTE} detections at one site in one minute are flagged as a possible test playback or stuck classifier.</li>
        </ul>
        <p className="mt-2">
          Passed, unchecked and reviewer-confirmed records count; flagged and rejected ones never do, until a reviewer confirms them after listening to a clip.
          A contributor&apos;s first {UPLOAD_CHECK.TRUSTED_AFTER} datasets are also looked at by a reviewer before they go live; after that a dataset goes live by
          itself when at most {Math.round(UPLOAD_CHECK.AUTO_LIVE_MAX_FLAGGED * 100)}% of its records are flagged. Live records are added to the weekly counts per cell
          as their own source, so effort, shares, arrival dates and site reports include them from the next daily recompute. They are not added to daily
          counts or to the live map. Every dataset has a page with its citation, its checks and a Darwin Core CSV download under its own licence, with positions
          rounded to the precision the owner chose (sensitive species to 1 degree). Species pages and site reports name the datasets they draw on. Contributed
          datasets are not yet in the open data releases.
        </p>
        <Src files={[["src/lib/datasets.ts", "datasets"], ["src/lib/uploadParse.ts", "reading tables"]]} />
        <p className="mt-3">
          Detections are not stored one by one for long. They are counted into <b>rollups</b>: the number of detections per species, per 5 degree
          latitude and longitude cell, per day and per week. A 5 degree cell is roughly 550 km north to south. All measures below are computed from these
          rollups. The dots on the live map are a sample only (the 500 newest high confidence detections every five minutes, kept for three hours; bats are kept for a day) and are not used for
          any measure.
        </p>
        <Src files={[["src/lib/rollups.ts", "rollups"], ["src/lib/connectors", "connectors"]]} />

        <p className="mt-3" id="test-stations">
          <b>Test stations.</b> A Wildlife Network Base or other registered device can be marked as a test station while it is
          being set up (from the Base&apos;s setup page, or a top-level <code>test: true</code> on its events). Its detections are kept
          apart and appear nowhere public: not on the map, in history, site reports, rollups, measures or open data releases. Only
          the holder of the device&apos;s key can read them back. When test mode is switched off, only detections made after the
          switch are counted. Device health heartbeats (temperature, storage, microphone, queue, signal) feed no measure and
          are private to the device&apos;s owner.
        </p>

        <p className="mt-3" id="protected">
          <b>Protected species.</b> Species, genera and families on the sensitive list (<code>scripts/sensitive_species.txt</code>) are never shown or exported finer
          than 1 degree (about 110 km), are never named against a station or in place, area, site, study or project lists (they still count in the totals), and every
          page or download that held one back says so, with the number left unnamed but never the names. <Link href="/help/site/protected-species" className="text-cyan-400 hover:underline">Why</Link>. Display only: no measure changes.
        </p>

        <H2 id="effort">2. Correcting for observation effort</H2>
        <p>
          Raw counts mostly reflect where and how much people are listening. A cell with two hundred stations produces far more detections than a cell with
          two, and a new station looks like a sudden arrival of every species it hears. Daily detections per cell differ by more than a factor of a hundred
          across the network.
        </p>
        <p className="mt-3">
          Wildlife Network therefore never compares raw counts between places or periods. It uses <b>relative frequency</b>: a species&apos; share of all detections
          of all species in the same cell and period.
        </p>
        <Formula>share(species, cell, period) = detections of the species ÷ detections of all species</Formula>
        <p>
          The denominator is the <b>effort</b> of that cell and period. A cell and period only counts as observed if effort reaches a minimum: {MIN_EFFORT_DAY}{" "}
          detections for a day, {MIN_EFFORT_WEEK.toLocaleString()} for a week. Below that, the cell is treated as not watched and is left out, instead of being read as an absence.
        </p>
        <p className="mt-3">
          This is the same idea as reporting frequency on checklists in citizen science. It removes the effect of station numbers and uptime to first order.
          It does not make detections equal to animals, see the limits below.
        </p>
        <Src files={[["drizzle/0006_effort.sql", "effort tables"], ["src/lib/methods.ts", "thresholds"]]} />

        <H3><span id="classes" className="scroll-mt-6">Classes: birds, bats, frogs, insects, mammals, marine</span></H3>
        <p>
          Effort is corrected <b>within a class</b>. Each species belongs to one of birds, bats, amphibians, insects or mammals (as labelled by BirdWeather),
          and its share is taken of the detections of that class only.
        </p>
        <Formula>share(bat species, cell, period) = detections of the species ÷ detections of all bats</Formula>
        <p>
          This matters most for bats. Bat calls are ultrasonic and are only recorded by stations with an ultrasonic microphone, about 800 of some 25,000.
          A bat&apos;s share of <i>all</i> detections would mostly measure how many of the local stations can hear bats. Measured against other bats, it
          describes the bat community at the stations that can.
        </p>
        <p className="mt-3">
          Classes other than birds have far fewer sensors and detections, so their minimums are lower: a cell counts as observed with {SMALL_CLASS.MIN_EFFORT_DAY}{" "}
          detections of that class in a day or {SMALL_CLASS.MIN_EFFORT_WEEK} in a week, and count thresholds in the measures below are a fifth of those for birds.
          Results for these classes rest on little data and should be read as early signals.
        </p>
        <p className="mt-3">
          <b>Marine</b> is its own class (from version 0.12): OBIS records of marine taxa, Orcasound hydrophone detections and Acartia sightings. They are
          compared only with other marine records, never with mammals heard by land stations, because surveying the sea is a different kind of effort.
          Seabirds from OBIS stay in the bird class. Orcasound and Acartia records, whose licence is not yet confirmed, are kept out of every measure until
          it is. Killer whale records are shown 24 hours late, see{" "}
          <a href="/privacy" className="text-cyan-400 hover:underline">privacy</a> and the README.
        </p>
        <p className="mt-3">
          Many bat calls cannot be identified to species and are reported at a higher level: &quot;Bats&quot; (order), &quot;Vesper Bats&quot; (family) or a genus such as
          <i> Myotis</i>. These count toward bat effort, and can be looked up, but are left out of the movement lists and arrival dates, which are for species only.
        </p>

        <H2 id="measures">3. Measures</H2>

        <H3>Relative frequency index</H3>
        <p>Shown on each species panel and in the weekly playback, per 1,000 detections.</p>
        <Formula>index = 1000 × Σ detections of the species ÷ Σ detections of all species, over the species&apos; range cells</Formula>
        <p>
          The range is the set of cells where the species was detected at least once in the window (30 days for the daily series, the past year for the weekly
          series). Only observed cells contribute.
        </p>

        <H3>Range centre</H3>
        <p>The latitude and longitude around which the species is concentrated, weighted by share and not by count.</p>
        <Formula>centre latitude = Σ share(cell) × latitude(cell) ÷ Σ share(cell)</Formula>
        <p>
          Cell positions are cell midpoints. Two versions are used. On the species panel, the daily centre and the &quot;recent movement&quot; sentence use{" "}
          <b>all observed cells worldwide</b>, which suits a migrant that crosses continents but makes the centre of a species living on several continents
          a blend of them. The Moving list, the yearly span and the playback track are computed <b>per continent</b> (six coarse regions split by longitude
          and latitude), so those never mix populations on different continents.
        </p>

        <H3>Moving</H3>
        <p>
          The shift of the range centre within one continent, between the last 3 complete days and days 8 to 10 before today. Only cells observed in{" "}
          <b>both</b> periods are used, so a station going online or offline cannot move the centre. A cell contributes only if the species has at least{" "}
          {MIN_CELL_DETECTIONS} detections there in the period. A species is listed if it has at least 300 detections and 3 contributing cells in each period, and
          the shift is at least 1 degree of latitude (about 111 km).
        </p>

        <H3>Surging and fading</H3>
        <p>The species&apos; global share of detections yesterday, divided by its mean share over the 7 days before.</p>
        <Formula>ratio = share(yesterday) ÷ mean share(previous 7 days)</Formula>
        <p>Listed species have at least 100 detections yesterday, a 7 day mean of at least 100, and at least 5 days of baseline.</p>

        <H3>New arrivals</H3>
        <p>
          A species with at least 20 detections in a cell over the last 2 days, and none in that cell for the 12 days before. The cell must have been observed
          on at least 8 of those 12 days. Without that last condition, most &quot;arrivals&quot; turn out to be new stations.
        </p>

        <H3>Arrival dates</H3>
        <p>
          For each species and cell, from the weekly relative frequency over the past year: the <b>arrival week</b> is the first week the species reaches a
          tenth of its seasonal peak, after at least 6 consecutive observed weeks below that level, and stays there the following week. The <b>peak week</b>{" "}
          is the highest week of that season, and the <b>departure week</b> is the last week above the threshold before the next 6 week absence, when the data
          reaches that far. A species and cell qualifies with at least 26 observed weeks, 200 detections and 30 detections in its peak week; the cell must have
          been observed in the week before the arrival, so an outage cannot look like one. Residents, which have no 6 week absence, get no arrival date. Nor does a species that was still recorded in at least 70 percent of its &quot;absent&quot; weeks, at a mean level of at least 2 percent of its peak: that is a resident gone quiet, not a bird that left. A few real migrants with winter or passage records are lost to this rule too. A date is also dropped when its 90% interval is wider than 8 weeks or does not contain the estimate, because the data cannot then say when the season starts. And at least 6 of the absent weeks must have had at least a tenth of the arrival week&apos;s observation effort, so a species does not seem to arrive just because recording began or grew sharply in that cell.
          The species panel shows the median arrival week per 5 degree latitude band. Download: <code className="text-slate-200">/api/v1/arrivals?species=…&amp;format=csv</code>.
        </p>
        <p className="mt-3" id="year-round">
          <b>Year-round species.</b> Some species still get an arrival date because they become much easier to detect at one time of year, such as residents that
          start singing in spring. The regional arrivals pages leave them out of &quot;Arriving around now&quot;: over the last 52 weeks, in the species&apos; own cells of the
          region, its effort-corrected share is worked out per calendar month, and when the quieter months (the 25th percentile month) still reach{" "}
          {YEAR_ROUND_Q25 * 100}% of its busiest month, it counts as recorded all year. Checked on 18 European species: true migrants scored 0 to 0.7%, residents 1.1% to 47%.
          Their arrival dates stay on the species pages and in the monthly lists.
        </p>
        <p className="mt-3" id="tracks">
          <b>Tracked journeys (map, selected species).</b> GPS tracks of tagged animals from studies published in the{" "}
          <a href="https://datarepository.movebank.org" className="text-cyan-400 hover:underline">Movebank Data Repository</a> under CC0 or CC BY.
          Each animal is reduced to its first position of each day, rounded to 0.1 degree (about 10 km) so no nest or roost can be found, and at most
          12 animals per species are kept (the longest tracks, up to three years each). Sea turtles and sawfish are left out. Every line links to its
          study and DOI. Tracks are shown as they are; they feed no measure.
        </p>
        <p className="mt-3" id="radar">
          <b>Night migration from weather radars (map layer, Europe and the US).</b> Most migrating birds fly at night, where sound stations and
          observers see little. European weather radars measure them: <a href="https://aloftdata.eu" className="text-cyan-400 hover:underline">Aloft</a> (ENRAM,
          BALTRAD and OPERA, CC BY 4.0) publishes a vertical profile of bird density every 15 minutes for about 200 radars, roughly two days late.
          For each profile taken in darkness (sun more than 6 degrees below the horizon) we add up density over every 200 m height band to get birds
          per km² in the air from 200 m up (the lowest band is mostly ground clutter), and density times ground speed to get birds crossing each km per hour.
          Bands flagged as gaps have no velocity, so they count for density but not for speed or direction; bands whose spread in radial velocity is below
          the radar&apos;s threshold count as no birds (insects or rain), as in bioRad. A night needs at least 24 such
          profiles. The map shows each radar&apos;s mean for the night, the busiest moment, the traffic-weighted direction, and compares the night with the
          median of its previous 14 nights. Radars differ in sensitivity and clutter, so compare a radar with its own usual night rather than with its neighbours. Limits: heavy rain, sea clutter and insects can still leak in; radars cover only roughly 100 km around
          themselves; this counts all birds together, not species, and is display only (it feeds no arrival date or trend).
        </p>
        <p className="mt-3" id="nexrad">
          <b>US radars.</b> No one publishes ready-made profiles for the US, so we make them: for each of about 140 NEXRAD radars in the contiguous
          US we take the Level II scans nearest local solar 22:00, 00:00, 02:00 and 04:00 from the{" "}
          <a href="https://registry.opendata.aws/noaa-nexrad/" className="text-cyan-400 hover:underline">NOAA open archive</a> and run{" "}
          <a href="https://github.com/adokter/vol2bird" className="text-cyan-400 hover:underline">vol2bird</a> (Dokter et al. 2011, the same method behind
          Aloft, with rain removed by the dual polarisation correlation coefficient). Each scan then goes through the steps above and counts as 2 hours of
          profiles. Four snapshots miss short bursts that Aloft&apos;s every-15-minute profiles catch, so US night means are rougher, and radars with
          fewer than 2 dark scans that night are left out. Same lag as Europe: the newest night is about two days old.
        </p>
        <p className="mt-3" id="unusual-nights">
          <b>Unusual migration nights.</b> A radar&apos;s night is called unusual when it holds at least 3 times the median of its previous 14 nights,
          at least 7 of those nights reported, and at least 20 birds per km² were in the air on average. The map rings those radars in white and lists
          the recent nights with any, and <a href="/api/v1/radar/unusual" className="text-cyan-400 hover:underline">/api/v1/radar/unusual</a> returns them.
          A night whose echoes barely move (traffic divided by density under 3 km/h, with at least 5 per km²) is ground clutter or anomalous
          propagation, not migration, which moves at 15 to 60 km/h: it is drawn grey and never called unusual.
          Radars whose median night over everything we keep (up to 200 nights) is above 150 birds per km² read far more than birds can explain night
          after night (in autumn 2026 the Romanian radars, with 400 to 1,500 every night): we treat that as interference, draw them grey and never call
          their nights unusual. First month (13 October to 12 November 2026): 24 unusual radar nights on 10 nights, most of them a wave of birds leaving
          Scandinavia to the south-west on 28 to 30 October. The rule is a fixed threshold, not a test: a quiet radar with a small normal crosses it
          more easily, and with no earlier seasons kept we cannot yet say how unusual a night is for its time of year.
        </p>
        <p className="mt-3" id="landcover">
          <b>Land cover (map layer and API).</b> For each 1 degree square (about 110 km) we give the share of forest (with mangroves), grass and
          shrub (with moss and lichen), cropland, towns and cities, bare ground with snow and ice, and water with wetland, from{" "}
          <a href="https://esa-worldcover.org" className="text-cyan-400 hover:underline">ESA WorldCover 2021</a> v200 (10 m, CC BY 4.0,
          Zanaga et al. 2022). We read the smallest overview built into each 3 degree WorldCover tile (about 600 m pixels) rather than the
          full 10 m map, which is plenty for shares of a 110 km square but misses small woods, hedges and ponds. Squares that are 99% or more
          water (open sea) are left out. WorldCover is a single 2021 map, so this shows where things are, not how land use changes. Context only:
          it feeds no arrival date or trend. <a href="/api/v1/landcover?lat=52&lon=0" className="text-cyan-400 hover:underline">/api/v1/landcover?lat=&amp;lon=</a> returns one square,
          /api/v1/landcover/grid all of them.
         <Link href="/?layer=landcover" className="text-cyan-400 hover:underline">Open this layer on the map</Link>.
        </p>
        <p className="mt-3" id="climate">
          <b>Climate context (map layer and API).</b> For each 5 degree square we give the temperature and rainfall of every month since 1991,
          each against the 1991 to 2020 average for the same calendar month. Temperature comes from{" "}
          <a href="https://data.giss.nasa.gov/gistemp/" className="text-cyan-400 hover:underline">NASA GISTEMP v4</a> (GHCN v4 stations and ERSST v5 sea
          surface, 2 degree grid, 1200 km smoothing), rainfall from{" "}
          <a href="https://psl.noaa.gov/data/gridded/data.gpcp.html" className="text-cyan-400 hover:underline">NOAA GPCP v2.3</a> (satellites and rain
          gauges, 2.5 degree grid). A square is the mean of the grid points whose centres lie inside it, weighted by the cosine of latitude; GISTEMP
          anomalies are re-expressed against 1991 to 2020. The map shows the past 12 complete months; the API (<code>/api/v1/climate</code>) also gives
          each year and the past 24 months. Both datasets are refreshed monthly and lag by about one month. We tried NASA POWER first and did not use it:
          at the place we compared (central France), from early 2025 its rainfall fell to about 40% of ERA5 and its temperature ran 0.5 to 1.2 °C
          warmer than ERA5, after agreeing in 2024, which would show a change that is not there. Limits: a square is about 550 km across, so mountains and coasts inside it are averaged away; rain is noisier than
          temperature, so treat single months with care. This is context only: no arrival date, trend or other measure uses it.
         <Link href="/?layer=climate" className="text-cyan-400 hover:underline">Open this layer on the map</Link>.
        </p>
        <p className="mt-3" id="possibly-arriving">
          <b>Possibly arriving.</b> Arrival dates need two weeks of presence, so the newest confirmed date is always about 2 to 3 weeks old. The Possibly arriving list is earlier and less sure.
          It shows a species and cell whose newest one or two weeks, including the current week once it has at least 3 days of data, come after a real absence as defined above, with at least {PHENOLOGY.POSSIBLE_MIN_N} detections and at
          least {PHENOLOGY.POSSIBLE_LEVEL * 100} percent of the peak of an earlier season in the same cell, and where at least half of {BOOT.B_ARRIVAL} redraws of the weekly counts agree. The default view lists birds only; other classes appear when that class is chosen. These are not arrival dates: they are unreviewed machine identifications, they
          are not in the arrivals download, and many are classifier errors or do not last. In a test on six past weeks in 2026, 69 percent were confirmed by the following week, from 43 percent in mid August to 100 percent in late March.
        </p>
        <p className="mt-3" id="range">
          <b>Range check.</b> Sound classifiers sometimes mistake one bird for another again and again at the same station, which can look like a season.
          So a bird is left out of a cell&apos;s arrival dates when GBIF, counting records under every licence since {RANGE.SINCE_YEAR} in that cell and the
          eight around it, has almost never recorded it there: fewer than {RANGE.MAX_SHARE * 1e6} in a million of the area&apos;s bird records. This only
          applies where GBIF holds at least {(RANGE.MIN_AREA_RECORDS / 1e6).toLocaleString()} million bird records for the area, because in thinly surveyed
          places absence from GBIF says little. Names GBIF cannot match are never left out. Classifier labels follow an older bird taxonomy, so a
          bird also counts as recorded when eBird&apos;s data on GBIF has it under its current name: a new genus with the same species name
          (Least Bittern is now <i>Botaurus exilis</i>), or one of the species it was split into (American Barn Owl, <i>Tyto furcata</i>). Only counts are read from GBIF, no records are copied, and each
          area is checked again every {RANGE.RECHECK_DAYS} days. Example: around Boston, GBIF has 99 Eurasian Curlew records among 391 million bird records,
          so recordings of it there are treated as misidentifications, while Long-eared Owl (about 10,000 records) is kept.
        </p>
        <p className="mt-3">
          <span id="review"><b>Expert review.</b></span> Researchers signed in with ORCID can mark any arrival estimate as correct, a misidentification, a
          resident (song onset, not an arrival) or unsure, from a <Link href="/studies" className="text-cyan-400 hover:underline">study area</Link> or a species&apos;
          review page. When at least two call it a misidentification or a resident, and they outnumber those who call it correct, that species and
          cell gets no arrival date at the next daily recompute. Reviews are public, with the reviewer&apos;s name and ORCID iD.{" "}
          These dates were compared with independent human observations: see the <Link href="/validation" className="text-cyan-400 hover:underline">validation</Link>.
          In short (re-run on 30 October 2026 with methods 0.15), they agree within one week for 76 percent of arrivals, run about one week late, and fail for species that are quiet on arrival and for
          residents whose singing season starts.
        </p>

        <H3>Change squares on the map</H3>
        <p>
          When a species is selected, each cell is coloured by the change in share between the last 3 days and days 8 to 14 before today:{" "}
          <code className="text-slate-200">(recent − earlier) ÷ (recent + earlier)</code>, from −1 (gone) through 0 (unchanged) to +1 (new). Cells not observed
          enough in either period are not drawn.
        </p>

        <H3>Weekly movement playback</H3>
        <p>
          One frame per week for up to a year. Cells are shaded by the species&apos; share that week, on a scale fixed across the whole year so that weeks are
          comparable. The white track joins the weekly range centres for each continent that holds at least 10 percent of the year&apos;s detections.
        </p>

        <H3>Weather</H3>
        <p>
          Daily maximum and minimum temperature, precipitation and wind from the ERA5 reanalysis (Open-Meteo), taken at the species&apos; range centre for that
          day, rounded to 1 degree. The correlation shown is Pearson&apos;s r between the daily index and daily maximum temperature over the window.
        </p>
        <H3><span id="words" className="scroll-mt-6">In words</span></H3>
        <p>
          The short text on each species panel, and &quot;This week in words&quot; on the map, are written by fixed rules from the numbers on this page. No sentence is
          free text: each one appears only when its condition is met, and says nothing otherwise. (The Ask box is different and is described below.)
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-2">
          <li><b>Recent movement.</b> The mean range centre of the last 3 days against the first 3 days of the window. Reported as a move when the difference is at least 2 degrees of latitude, with the distance at 111 km per degree. Written only when the species averages at least 50 detections a day (10 for classes other than birds) at both ends of the window, so a handful of stray detections cannot produce a move. The temperature change is added when daytime highs at the centre differ by 2°C or more. It carries a 95% interval (see <a href="#uncertainty" className="text-cyan-400 hover:underline">Uncertainty</a>); when that interval includes no change, the sentence says the shift is within day-to-day variation instead of reporting a move.</li>
          <li><b>First heard where highs are around X°C.</b> For up to 50 of the species&apos; best sampled cells with an arrival date, the mean daily maximum temperature at the cell centre during the arrival week (ERA5 via Open-Meteo). The sentence gives the median and the middle half across cells, from at least 5 cells. If that middle half is within 6°C across 15 degrees of latitude or more, it adds that timing follows temperature; if it is wider than 10°C, that temperature alone does not explain it.</li>
          <li><b>The yearly span.</b> The lowest and highest weekly range centre in the continent with most detections, using only weeks when the species reaches a tenth of its peak week, so stray detections out of season are ignored. Needs 8 such weeks and a span of 8 degrees or more.</li>
          <li><b>Rain and wind.</b> The mean relative frequency on days with 5 mm of rain or more against days with under 1 mm, and on days with gusts of 30 km/h or more against days under 20 km/h, at the range centre. Needs 3 days in each group and a difference of 15 percent or more.</li>
          <li id="migrates" className="scroll-mt-6"><b>Does it migrate?</b> Asked only for birds and bats. Each continent where the species has arrival dates is judged by its areas about 550 km across, over the last year: an area counts when its class was watched (at least {MIN_EFFORT_WEEK.toLocaleString("en")} bird records in the month, {SMALL_CLASS.MIN_EFFORT_WEEK} for bats) in {MIGRATES.MIN_MONTHS} or more months and the species has {MIGRATES.CELL_RECORDS} or more records there, and it has the species all year when present in {Math.round(MIGRATES.YEAR_ROUND_MONTHS * 100)}% of those months. The continent counts as resident when {Math.round(MIGRATES.RESIDENT_SHARE * 100)}% or more of its areas have the species all year, migratory when under {Math.round(MIGRATES.MIGRANT_SHARE * 100)}% do, and is left out in between or with fewer than {MIGRATES.MIN_AREAS} areas. Where the species is recorded all year somewhere in that continent, or is resident in another continent, migratory also needs {Math.round(MIGRATES.SEASONAL_SHARE * 100)}% of the areas to be seasonal (present in at least 2 and at most {Math.round(MIGRATES.SEASONAL_MONTHS * 100)}% of the watched months), so thin data is not read as migration. Whole continents are not used, because a migrant can be present somewhere in a continent all year: swifts breed in north Africa and winter in the south. A season in the UK or India (summer or winter visitor, or passing through) also counts as migratory. Yes: migratory somewhere and resident nowhere. Partly: both. Not where we can measure it: resident only. No answer otherwise.</li>
          <li><b>This week in words.</b> Counts within the listed species only (at most 12 per list): how many of a continent&apos;s fastest movers head the same way (with three or more listed; with one or two, the clearest mover is named with its 95% interval, written in km at 111 km per degree as &quot;likely between&quot;), and whether one class makes up at least half of the biggest drops or surges. When we know the visitor&apos;s rough area, only their own continent&apos;s movers are described (or we say none moved clearly and name the busiest continents instead), and the class sentences, which always cover the whole world, start with &quot;Across the world&quot;. Only movers whose interval excludes no change are listed.</li>
        </ul>
        <p className="mt-3">
          Cautions. Rain and wind reduce what a microphone picks up, so fewer detections in bad weather is partly the instrument and not the animal; the text says so
          whenever it reports them. The temperature at first hearing inherits every limit of the arrival dates: for a species that is quiet when it arrives it will
          read too warm (Ruby-throated Hummingbird is shown as 28°C), and for a resident it describes when singing starts. These are descriptions of what happened
          together, not evidence that weather caused the movement.
        </p>

        <H3><span id="ask" className="scroll-mt-6">Ask</span></H3>
        <p>
          The Ask box answers a question in plain language. It is the only part of the site written by an AI language model, and it is built so that the model
          cannot bring in facts of its own.
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-2">
          <li><b>Four lookups, nothing else.</b> The model can search for a species, read one species&apos; summary and figures, read this week&apos;s changes, and list what is detected near a place. Each lookup reads the same public API as the map. It is instructed to state no number, date or place that a lookup did not return.</li>
          <li><b>Geography is the one exception.</b> It may turn a place name into coordinates and name the region a set of coordinates falls in. That can be wrong, especially near borders.</li>
          <li><b>It can still be wrong.</b> A language model can misread a figure, overstate a pattern or answer a slightly different question. Every answer lists which lookups it used and links the species, so the numbers can be checked on the species panel.</li>
          <li><b>What is kept.</b> The question, the answer and a scrambled form of the visitor&apos;s address, for 30 days, to limit abuse and to review answer quality. The question is sent to the model provider (Google&apos;s Gemini API on this site). On its free tier, Google may use what is sent to improve its products, so do not put personal information in a question.</li>
          <li><b>Limits.</b> Eight questions an hour per visitor, a daily total, and identical questions are answered from a 6 hour cache.</li>
        </ul>

        <Src files={[["src/app/api/v1/insights/route.ts", "insights"], ["src/app/api/v1/species/%5Bname%5D/route.ts", "species"], ["src/app/api/v1/species/%5Bname%5D/movement/route.ts", "movement"]]} />

        <H3><span id="two-sources" className="scroll-mt-6">Heard versus seen</span></H3>
        <p>
          For one species, the panel compares acoustic detections (BirdWeather) with human records (GBIF) over the <b>same cells and weeks</b>: a cell-week is used
          only when recordings reach the usual weekly minimum ({MIN_EFFORT_WEEK.toLocaleString("en-GB")} bird detections) and sightings reach{" "}
          {OBSERVED.MIN_EFFORT_WEEK} bird records ({OBSERVED.SMALL_MIN_EFFORT_WEEK} and {SMALL_CLASS.MIN_EFFORT_WEEK} for other classes). Each line is the species&apos; share of its own
          source&apos;s records, per 1,000, in the continent where both sources record it most, and each is scaled to its own peak, because the two sources count very
          different things. Only the shape is compared.
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>Agreement</b> is the correlation of the two weekly series: 0.7 or more reads &quot;rise and fall together&quot;, 0.4 to 0.7 &quot;broadly agree&quot;, below 0.4 &quot;tell different stories&quot;.</li>
          <li><b>Lead or lag</b>: the series are shifted by up to four weeks either way; a shift is reported only if it raises the correlation by at least 0.05 and to at least 0.5.</li>
          <li><b>Arrival</b> in each source uses the same rule as the arrival dates, applied to that source alone.</li>
          <li>Needs at least 8 shared weeks. Shown on the site only: BirdWeather data is not redistributed.</li>
        </ul>

        <H3><span id="coverage" className="scroll-mt-6">Coverage</span></H3>
        <p>
          The coverage layer on the map marks each 5 degree cell by who watches it well enough to use, averaged over four weeks ending two weeks ago (human records reach
          GBIF late, by a week or two at first and for months after that): <b>recordings</b> at {MIN_EFFORT_WEEK.toLocaleString("en-GB")} or more bird detections a week, <b>sightings</b> at{" "}
          {OBSERVED.MIN_EFFORT_WEEK} or more bird records a week, both, or too thin to use. Check it before drawing conclusions about a region. Available as{" "}
          <code className="text-slate-200">/api/v1/coverage</code>.
         <Link href="/?layer=coverage" className="text-cyan-400 hover:underline">Open this layer on the map</Link>.
        </p>

        <H3><span id="reports" className="scroll-mt-6">Site reports</span></H3>
        <p>
          A <Link href="/report" className="text-cyan-400 hover:underline">site report</Link> answers one question for one place: what was recorded around it in a
          period, and what changed against a second period (before and after a restoration, or this year and last). It works at two scales:
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>Stations.</b> When devices that publish to Wildlife Network are within the chosen radius (up to 50 km), the report uses their own weekly counts per
            species, kept for as long as the station stays registered. Detections at confidence 0.85 or more are counted as high confidence. Only these rows can be
            downloaded as CSV.</li>
          <li><b>Area.</b> With no such station nearby, the report uses the weekly counts for the whole 5 degree cell around the point (BirdWeather detections and
            GBIF records, as on the map), and the radius plays no part. The BirdWeather-derived counts are shown, not downloadable, because they may not be
            redistributed; the GBIF records and contributed datasets under CC0 or CC BY 4.0 for the same cell and weeks can be downloaded. Area reports also show
            species and records per week, with weeks below the <a href="#coverage" className="text-cyan-400 hover:underline">coverage</a> threshold of the class drawn
            pale (recordings or observers&apos; records, over the sources used; birds&apos; thresholds when all classes are shown). Species per week is a raw count and
            rises with records, so it is only comparable between weeks with similar records. A report can carry a place name, such as a protected area, as its title;
            the data are still those of the 5 degree cell.</li>
        </ul>
        <p className="mt-2">
          Shares are per 1,000 detections or records of the chosen class in the same weeks and place, so they are the fair comparison when the number of stations,
          observers or weeks differs. Raw counts are not. &quot;Only in period A&quot; and &quot;only in period B&quot; compare every species recorded, so a
          species seen once can make the list. Sensitive species count in the totals but are never named. Weeks are labelled by their Monday, and a week counts when
          any part of it falls inside the period. There is no effort correction across periods beyond the shares, and no uncertainty interval yet.
        </p>

        <p className="mt-2">
          <b>Area reports.</b> An <Link href="/report/area" className="text-cyan-400 hover:underline">area report</Link> takes a boundary instead of a point: a district
          or protected area from OpenStreetMap anywhere in the world (found by name, or listed around a place: national parks, nature reserves including tiger reserves and conservancies, and wildlife sanctuaries), or one drawn or uploaded (KML or GeoJSON), simplified to at most 400 corners. Because the 5 degree cells are far
          coarser than a district, it uses only data that is precise enough: GBIF records inside the boundary under CC0 or CC BY 4.0, counted by GBIF when the report
          is opened (at most 1,000 species per query; for the GBIF query the boundary is simplified further, to fit GBIF&apos;s address length), and the weekly counts of stations that publish to Wildlife Network and stand inside the boundary. Other
          sources&apos; stations are counted, not named. The usual arrival column is the regional arrival estimate for the 5 degree cell around the area, shown only
          when at least half of the redraws find a season; it describes the region, not the boundary. Sensitive species are counted but not named. Display and
          downloads only, so the methods version does not change.
        </p>

        <H3><span id="uncertainty" className="scroll-mt-6">Uncertainty</span></H3>
        <p>
          Every measure that drives a list or a sentence carries an interval from resampling. The generators are seeded, so the same data always gives the same
          interval. Code: <code className="text-slate-200">src/lib/uncertainty.ts</code> and <code className="text-slate-200">src/lib/insightsCi.ts</code>.
        </p>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>Range shift (Moving).</b> The cells behind each period&apos;s range centre are resampled with replacement, {BOOT.B} times, and the shift recomputed;
            the 95% interval is the middle 95% of those shifts. A species is listed only when the interval excludes zero.</li>
          <li><b>Surging and fading.</b> The watched cells of the species&apos; class are resampled {BOOT.B} times (the same cells on every day), and the ratio of
            yesterday&apos;s share to the 7-day share recomputed. Listed only when the 95% interval excludes 1.</li>
          <li><b>Arrival weeks.</b> Each weekly count is redrawn {BOOT.B_ARRIVAL} times with that count as its mean and the series&apos; own overdispersion (how much its
            weekly counts scatter around a 3-week moving average beyond Poisson noise, mostly because stations come and go), and the arrival detected again. The 90% interval is reported (weekly steps make 95% intervals mostly the whole window), with the share of redraws that found a season at
            all; below 0.5, treat the arrival as weak. The arrival table shows the typical half-width as ±weeks.</li>
          <li><b>Heard versus seen.</b> The correlation&apos;s 95% interval comes from resampling blocks of {BOOT.BLOCK_WEEKS} weeks ({BOOT.B} times), which keeps the
            series&apos; week-to-week dependence; a plain formula would make it look too certain.</li>
          <li>The 30-day movement sentence on the species panel carries a 95% interval from a residual block bootstrap: a straight line is fitted through the daily range centres, its residuals are resampled in blocks of 3 days, and the same first-3-days against last-3-days difference is recomputed 400 times; the spread of those differences around the line&apos;s own shift is placed around the observed shift. When that interval includes no change, the sentence says the shift is not a clear move. The range centre line on the species panel&apos;s daily chart has a shaded 95% band: each day&apos;s cells are resampled with replacement 400 times and the share-weighted mean latitude recomputed; days with fewer than 3 cells have no band.</li>
        </ul>
        <p className="mt-2">
          These intervals capture sampling noise among cells and in counts. They do not capture misidentification by the classifier, or bias from where stations and
          observers are, which can be larger.
        </p>

        <H2 id="check">4. A worked check</H2>
        <p>
          Wilson&apos;s Warbler (<i>Cardellina pusilla</i>) breeds across boreal Canada and Alaska and winters from Mexico to Panama. Its weekly range centre in
          North America, as computed here on 1 October 2026:
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-slate-800"><th className="py-1.5 pr-4 font-medium">Week of</th><th className="py-1.5 pr-4 font-medium">Range centre</th><th className="py-1.5 font-medium">Index per 1,000</th></tr></thead>
            <tbody className="tabular-nums">
              {[["27 Jul", "52.8° N", "0.07"], ["10 Aug", "45.2° N", "0.11"], ["24 Aug", "45.0° N", "0.17"], ["7 Sep", "42.8° N", "0.24"], ["14 Sep", "39.3° N", "0.19"], ["21 Sep", "29.7° N", "0.14"]].map((r) => (
                <tr key={r[0]} className="border-b border-slate-900"><td className="py-1.5 pr-4">{r[0]}</td><td className="py-1.5 pr-4">{r[1]}</td><td className="py-1.5">{r[2]}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3">
          The southward passage and its timing match what is known for this species. This is one example chosen because the answer is known. The systematic
          test is on the <Link href="/validation" className="text-cyan-400 hover:underline">validation page</Link>: 221 arrival dates across 86 species
          compared with iNaturalist, including the cases where Wildlife Network is wrong. A comparison with eBird and BirdCast products is still to do.
        </p>

        <H2 id="limits">5. Known limits</H2>
        <ol className="mt-2 list-decimal pl-5 space-y-3">
          <li><b>Detections are not animals.</b> One loud bird near a microphone can produce hundreds of detections. Shares describe how often a species is recorded, not how many individuals there are. Do not read the index as abundance.</li>
          <li><b>Classifier errors.</b> Acoustic detections are unreviewed machine identifications. Species with similar calls are confused, and errors are not random: they cluster by region and season. Example: on the day this page was written, Whimbrel showed a 20 degree northward shift in North America in autumn, which is not credible and most likely reflects misidentification in a few cells. Treat any single species result as a lead to check, not a finding.</li>
          <li><b>Where the microphones are.</b> Stations are concentrated in Europe, North America and Australasia, near where people live. Large parts of Africa, Asia and South America have little or no coverage, and a range centre can only move among cells that are watched.</li>
          <li><b>Shares are relative.</b> If another species becomes much more vocal, every other share in that cell falls, even if nothing else changed. Seasonal changes in singing (birds call more in spring) change detection rates without any movement.</li>
          <li><b>Coarse cells.</b> At 5 degrees, movements shorter than a few hundred kilometres are invisible, and a range centre is a summary, not a route.</li>
          <li><b>Thresholds are judgement calls.</b> The minimums on this page were chosen to suppress obvious noise, not derived from a model. They are published so they can be challenged.</li>
          <li><b>Bats are harder than birds.</b> About two thirds of bat detections are identified only to genus, family or order. Species level bat identification from calls is uncertain even for experts, coverage is limited to a few dozen cells, and bat detection scores are on a different scale from bird scores. Nothing about bats has been validated yet. For temperate bats, a seasonal &quot;arrival&quot; is likely emergence from hibernation, not migration.</li>
          <li><b>Acoustic onset is not always arrival.</b> For a resident species the first sustained detections mark the start of singing, not movement. For species that are quiet when they arrive (hummingbirds are the clearest case) the acoustic arrival date can be two to three months late.</li>
          <li><b>Acoustic arrivals may lean late.</b> Most BirdNET detections, including those from BirdWeather stations, pass through a location filter that also depends on the time of year: a species is only reported where and when it is expected. The filter is deliberately loose, but a bird arriving earlier than usual for that place and week is less likely to get through. Arrival dates built from acoustic detections may therefore be biased late and can miss unusually early arrivals, which is the change a climate signal would show first. Compare with the GBIF-based dates in <a href="#two-sources" className="text-cyan-400 hover:underline">heard versus seen</a>, which do not pass through this filter. (Pointed out by the BirdNET team at the Cornell Lab of Ornithology.) BirdNET is described in <a href="https://doi.org/10.1016/j.ecoinf.2021.101236" className="text-cyan-400 hover:underline">Kahl et al. 2021</a> (Ecological Informatics) and the BirdNET app in <a href="https://doi.org/10.1371/journal.pbio.3001670" className="text-cyan-400 hover:underline">Wood et al. 2022</a> (PLOS Biology).</li>
          <li><b>Uncertainty covers sampling noise only.</b> Intervals (see <a href="#uncertainty" className="text-cyan-400 hover:underline">Uncertainty</a>) do not include classifier errors or where sensors and observers happen to be.</li>
          <li><b>Short history.</b> Daily rollups cover four weeks; weekly rollups go back up to a year but with fewer stations in earlier months.</li>
          <li><b>Weather is a single point.</b> Conditions at the range centre do not describe what a migrating bird experienced along its way, and a correlation over a few weeks is not evidence of cause.</li>
          <li><b>Mixed sources.</b> Acoustic detections and human observations are counted together in the main measures, where recordings dominate (about 3 billion bird detections a year against 8 million records). They are kept apart only in heard versus seen, coverage and the open data release.</li>
        </ol>

        <H2 id="use">6. Using and citing</H2>
        <p>
          Every measure is available from the open API, for example <code className="text-slate-200">/api/v1/insights</code>,{" "}
          <code className="text-slate-200">/api/v1/species/Cardellina pusilla</code> and <code className="text-slate-200">/api/v1/species/Cardellina pusilla/movement</code>.
          Responses include the methods version that produced them. Please cite the underlying sources as well: BirdWeather and its station owners, iNaturalist
          observers, and Open-Meteo.
        </p>
        <p className="mt-3">
          Suggested citation: Rajiah, A. (2026). Wildlife Network: an open map of wildlife movement from community sensors. Methods version {METHODS_VERSION}.
          https://wlnw.org/methods
        </p>
        <p className="mt-3">
          Found a result that is wrong for a species you know? That is the most useful report we can get. Please{" "}
          <a href="https://github.com/wlnw-org/wildnetwork/issues/new?template=misleading_insight.md" className="text-cyan-400 hover:underline">open a &quot;misleading insight&quot; issue</a>.
        </p>

        <p className="mt-3">
          <b>Open data.</b> Weekly records, observation effort and arrival dates built from openly licensed GBIF records are published as versioned, citable files:
          see <Link href="/data" className="text-cyan-400 hover:underline">Open data</Link>. BirdWeather-derived figures are not part of the releases.
        </p>

        <H2 id="changes">7. Changes</H2>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><b>0.32</b> (28 December 2026): species pages answer <a href="#migrates" className="text-cyan-400 hover:underline">Does it migrate?</a> from arrival dates, how many areas have the species all year, and the UK and India seasons.</li>
          <li><b>0.31</b> (19 November 2026): <a href="#test-stations" className="text-cyan-400 hover:underline">test stations</a> are kept out of every public table and measure.</li>
          <li><b>0.30</b> (16 November 2026): radar nights whose echoes barely move are set aside as clutter (<a href="#unusual-nights" className="text-cyan-400 hover:underline">unusual nights</a>). Display only.</li>
          <li><b>0.29</b> (15 November 2026): <a href="#nexrad" className="text-cyan-400 hover:underline">US night migration</a> from NEXRAD radars processed with vol2bird, alongside the European radars. No measure changed.</li>
          <li><b>0.28</b> (15 November 2026): <a href="#landcover" className="text-cyan-400 hover:underline">land cover</a> per 1 degree square from ESA WorldCover 2021, on the map and in the API. No measure changed.</li>
          <li><b>0.27</b> (15 November 2026): <a href="#unusual-nights" className="text-cyan-400 hover:underline">unusual migration nights</a> from the radar layer, and radars with persistent interference set aside. No other measure changed.</li>
          <li><b>0.26</b> (15 November 2026): <a href="#climate" className="text-cyan-400 hover:underline">climate context</a> per 5 degree square from NASA GISTEMP and NOAA GPCP, on the map and in the API. No measure changed.</li>
          <li><b>0.25</b> (15 November 2026): mammals from GBIF. Records of mammals other than bats (published under CC0 or CC BY, many from camera traps) now enter the weekly history and the live map, with effort corrected within the mammal class as before. Taxa at risk from poaching (rhinos, pangolins, elephants, great cats, great apes, musk deer, saiga) are shown on the live map only at 1 degree. Weeks already in the history gain mammals as the rolling GBIF refresh reaches them, newest first.</li>
          <li><b>0.24</b> (14 November 2026): a <a href="#radar" className="text-cyan-400 hover:underline">night migration layer</a> from European weather radars, a wind and temperature layer from Open-Meteo, and <a href="#tracks" className="text-cyan-400 hover:underline">tracked journeys</a> of tagged animals from the Movebank Data Repository, all on the map only. No measure changed.</li>
          <li><b>0.23</b> (10 November 2026): <a href="#year-round" className="text-cyan-400 hover:underline">year-round species</a> are left out of &quot;Arriving around now&quot; on the regional arrivals pages. Arrival dates themselves are unchanged.</li>
          <li><b>0.22</b> (10 November 2026): <a href="#words" className="text-cyan-400 hover:underline">This week in words</a> describes the visitor&apos;s own continent when their rough area is known, and marks worldwide sentences as such. Wording only; no measure changed.</li>
          <li><b>0.21</b> (7 November 2026): <a href="#datasets" className="text-cyan-400 hover:underline">contributed datasets</a>: uploaded detection tables, checked for season, place, range and bursts, count in the weekly measures once live, and are credited by name.</li>
          <li><b>0.20</b> (6 November 2026): <a href="#reports" className="text-cyan-400 hover:underline">site reports</a> for one place and two periods, from
            the station&apos;s own weekly counts, or from the surrounding 5 degree cell when no station publishes nearby.</li>
          <li><b>0.19</b> (2 November 2026): GBIF weekly counts are now refreshed in rotation back a year, because records keep arriving for months, and eBird&apos;s yearly snapshot on GBIF is left out of them because it stops at the end of its last year. Weekly GBIF counts rise, mostly in older weeks.</li>
          <li><b>0.18</b> (31 October 2026): a <a href="#possibly-arriving" className="text-cyan-400 hover:underline">Possibly arriving</a> list shows recent returns not yet confirmed by a second week. Arrival dates themselves do not change.</li>
          <li><b>0.17</b> (30 October 2026): an arrival needs at least 6 absent weeks with at least a tenth of the arrival week&apos;s effort. This removes false arrivals at the point where acoustic data begins, 17 November 2025 for most cells.</li>
          <li><b>0.16</b> (30 October 2026): an arrival date whose 90% interval is wider than 8 weeks, or does not contain the estimate, is no longer published.</li>
          <li><b>0.15</b> (30 October 2026): arrival dates need a real absence: a species still recorded through most of the weeks before its &quot;arrival&quot; is treated as a resident that went quiet and gets no date. This removes many song-onset dates for birds such as robins and great tits.</li>
          <li><b>0.14</b> (28 October 2026): the 30-day range-centre sentence has a 95% interval, and says when a shift of 2 degrees or more is within day-to-day variation; the daily range-centre chart shows a 95% band from resampling each day&apos;s cells (see <a href="#uncertainty" className="text-cyan-400 hover:underline">Uncertainty</a>).</li>
          <li><b>0.13</b> (27 October 2026): <a href="#review" className="text-cyan-400 hover:underline">expert review</a> of arrival dates by researchers signed in with ORCID; an estimate two or more reviewers reject (and fewer accept) is dropped.</li>
          <li><b>0.12</b> (20 October 2026): a <b>marine</b> class for OBIS, Orcasound and Acartia records, corrected only against other marine records. Human sightings carry no confidence score and count as one record each, like iNaturalist and GBIF records.</li>
          <li><b>0.11</b> (7 October 2026): <a href="#range" className="text-cyan-400 hover:underline">range check</a> for arrival dates: birds that GBIF has almost never recorded around a well surveyed cell no longer get an arrival date there from recordings.</li>
          <li><b>0.10</b> (7 October 2026): confidence intervals from resampling for range shifts, surging and fading, arrival weeks and heard versus seen; Moving and Surging lists show only changes whose 95% interval excludes no change.</li>
          <li><b>0.9</b> (6 October 2026): heard versus seen (recordings against human records in the same cells and weeks), a coverage layer, per-source effort, and the first open data release.</li>
          <li><b>0.8</b> (6 October 2026): BirdWeather resumed, detections only (no soundscape links), after BirdWeather confirmed that detections are fine. Its held history was restored, so measures cover both sources again.</li>
          <li><b>0.7</b> (3 October 2026): BirdWeather paused at their request. GBIF added as a source (CC0 and CC BY records only); weekly history for GBIF and iNaturalist now comes from GBIF&apos;s own counts per cell and week rather than from the live window. Thresholds unchanged, so with far fewer detections most cells are &quot;not watched&quot;. Two lists were added to the map panel: &quot;Latest arrivals&quot; (each species&apos; most recent arrival week in the last 120 days, from the arrival dates above) and &quot;Most recorded&quot; (raw record counts over the latest four weeks with data, not effort corrected). GBIF publishes with a delay of one to two weeks, so the day-by-day measures are mostly empty for now.</li>
          <li><b>0.6</b> (2 October 2026): Ask, a question box answered by a language model restricted to four lookups over the site&apos;s own data.</li>
          <li><b>0.5</b> (2 October 2026): text summaries written by fixed rules, including the temperature at which a species is first heard and its yearly span.</li>
          <li><b>0.4</b> (1 October 2026): taxon classes. Bats, amphibians, insects and mammals are labelled and effort corrected within their own class; higher level identifications are excluded from species measures.</li>
          <li><b>0.3</b> (1 October 2026): arrival, peak and departure weeks per species and cell, with a first validation against iNaturalist.</li>
          <li><b>0.2</b> (1 October 2026): effort correction. All measures use share of detections; range centres use only cells observed in both periods; arrivals require a watched cell.</li>
          <li><b>0.1</b> (1 October 2026): first release, raw counts. Superseded because raw counts track station numbers.</li>
        </ul>

        <p className="mt-10 text-sm text-slate-400">
          Made by <a href="https://www.arunrajiah.com" className="text-cyan-400 hover:underline">Arun Rajiah</a>. Code and this page are open:{" "}
          <a href="https://github.com/wlnw-org/wildnetwork" className="text-cyan-400 hover:underline">github.com/wlnw-org/wildnetwork</a>.
          Free, no ads; you can <a href="https://github.com/sponsors/arunrajiah" className="text-cyan-400 hover:underline">support it on GitHub Sponsors</a>.
        </p>
      </div>
    </main>
  );
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="mt-10 mb-2 text-xl font-semibold text-slate-100 scroll-mt-6">{children}</h2>;
}
function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-6 mb-1 text-base font-semibold text-slate-200">{children}</h3>;
}
function Formula({ children }: { children: React.ReactNode }) {
  return <pre className="my-3 overflow-x-auto rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-[13px] text-slate-200 whitespace-pre-wrap">{children}</pre>;
}
function Src({ files }: { files: [string, string][] }) {
  return (
    <p className="mt-3 text-sm text-slate-400">
      Code: {files.map(([path, label], i) => (
        <span key={path}>{i > 0 && ", "}<a href={`${GH}/${path}`} className="text-cyan-400 hover:underline">{label}</a></span>
      ))}
    </p>
  );
}
