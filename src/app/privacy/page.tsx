import type { Metadata } from "next";
import { TR } from "@/components/TR";
import { ConsentChoice } from "@/components/Analytics";

export const metadata: Metadata = {
  title: "Privacy",
  alternates: { canonical: "/privacy" },
  description: "What Wildlife Network collects about visitors and station owners, why, how long it is kept, and how to have it removed.",
};

const UPDATED = "29 December 2026";

export default function Privacy() {
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100"><TR k="Privacy" /></h1>
        <p className="mt-1 text-sm text-slate-400"><TR k="Updated {date}" v={{ date: UPDATED }} /></p>

        <p className="mt-6">
          <TR k="Wildlife Network is a free, non-commercial, open source project run by Arun Rajiah in Chennai, India. Most of the site needs no account (researchers can sign in with ORCID, see below). There are no ads, and no data is sold. This page lists everything the site collects. Questions or requests: [arunrajiah@gmail.com](mailto:arunrajiah@gmail.com)." />
        </p>

        <h2 id="statistics" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Visit statistics" /></h2>
        <p>
          <TR k="If you allow it, the site loads Google Analytics, which counts visits so the project can show funders and researchers how it is used. It records the pages you view, the features you use (choosing a species or animal class, playing a year, downloading a CSV, showing coverage, and the kind of visitor you pick in the welcome tour if you pick one), your approximate location at city level, your device and browser, and the site you came from. It sets cookies (named" />{" "}
          <code className="text-slate-200">_ga</code>
          <TR k=") to recognise a returning browser. Google processes your IP address to do this. Advertising features are off. Detailed visit data is kept for 14 months and then deleted by Google; reports keep only totals after that. Google's own policy: [policies.google.com/privacy](https://policies.google.com/privacy)." />
        </p>
        <p className="mt-2">
          <TR k="Google Analytics only loads after you press Allow in the box shown on your first visit. If you press No thanks, or your browser sends a Global Privacy Control signal, it never loads. The site works the same either way. Your choice is kept in your browser (local storage, wn_consent). Withdrawing is as easy as allowing: use the button below, and the _ga cookies are deleted at once." />
        </p>
        <ConsentChoice />

        <p className="mt-2" id="videos">
          <TR k="Help guides can show our video guides from YouTube. Until you press play, only the cover picture is loaded (from YouTube's image server). Pressing play loads YouTube's player from its privacy-enhanced domain (youtube-nocookie.com), which then follows [Google's privacy policy](https://policies.google.com/privacy)." />
        </p>

        <H2><TR k="The question box" /></H2>
        <p>
          <TR k="If you ask a question, its text is sent to Google's Gemini API to write the answer. That service is used on its free tier, under which Google may use what is sent to improve its products, so please do not include personal information. The question and answer are kept for 30 days, with a keyed hash of your IP address (not the address itself) to limit how many questions one visitor can ask, then deleted." />
        </p>

        <H2><TR k="Stations and devices" /></H2>
        <ul className="mt-2 list-disc pl-5 space-y-1">
          <li><TR k="**Registering a device** stores the name you give it, its type, an optional contact email, and a keyed hash of your IP address to limit sign-ups. The API key itself is stored only as a hash. A device registered through the device registry also stores its hardware serial number, which is never shown publicly." /></li>
          <li><TR k="**Device health reports** (battery, storage, temperature, uptime and number of starts, whether the microphone is working and when it last detected something, connection type and signal, detections waiting to be sent, software versions) are kept for 90 days and are private: only the holder of the device key can read them. The stations page shows only the device name, type and when it last reported. They contain no audio, no detections and no location." /></li>
          <li><TR k="**Detections your device sends** (species, time, confidence, location rounded to about 1 km on the device, and the station name you chose) are shown on the map and in the API, kept as individual records for 30 days, and after that as counts per species, 5 degree area and week, and as counts per species, station and week, which are public in site reports ([/report](/report)). Sensitive species are counted there but not named. They may be included in open data releases under the licence you chose (CC BY 4.0 by default). No recordings are uploaded." /></li>
          <li><TR k="**Station pages** ([/stations](/stations)) show a station's name, kind, position rounded to about 1 km, its detections from the last 30 days and when it was last heard from. They are kept out of search engines. Test stations never get a page, device health is never shown, and sensitive species are not named." /></li>
          <li id="stations"><TR k="**My stations** ([/stations/mine](/stations/mine)). When you add a station there with its device key, the key is checked once and not kept. Your browser keeps one cookie (wn_stations, signed, for 180 days) that lists only the ids of the stations you added, so the page can show them again. A keyed hash of your IP address is kept for a day to limit tries to ten an hour. Forget a station on that page, or clear the cookie, to remove it. The station milestones shown there are worked out from the station's public weekly records; your browser's local storage remembers which milestones you have already seen, so new ones can be marked." /></li>
          <li><TR k="**My stations with ORCID.** If you sign in with ORCID on that page, we keep your ORCID iD together with the ids of the stations you added, so the list shows on any browser where you sign in. Nothing else is kept with it: no name, email or key. Forgetting a station while signed in removes it from the saved list; a station that is deleted from Wildlife Network goes from it too." /></li>
          <li><TR k="**Pausing alerts.** A station owner can pause the emails the Wildlife Network team gets when a running station has a problem (microphone or temperature). A station that is switched off is never reported. Only the end time of the pause is stored." /></li>
          <li><TR k="**Test stations.** While a device is marked as a test station, its detections are kept apart for 90 days, are never shown or published, and can be read only with the device key." /></li>
          <li><TR k="**BirdWeather stations that opt in** (at [/stations/join](/stations/join)) give their station token, which is checked with BirdWeather, stored encrypted and used only to read that station's daily species counts; plus the name, licence, location precision and optional email they choose. Withdrawing, or revoking the token at BirdWeather, deletes the token and the station's data." /></li>
          <li><TR k="**Marine records** from OBIS (up to 12 months), Orcasound and Acartia (7 days each) are kept with the species, count, time, position and the dataset, hydrophone or platform that published them. The names, usernames, signatures, photos and comments of the people who reported Acartia sightings are not stored. Killer whale positions from Acartia, and sensitive species from OBIS, are rounded to 0.1 degree." /></li>
          <li><TR k="**BirdWeather stations** appear only as approximate positions (rounded to 1 degree) without names or identifiers; individual detections are kept for 3 hours (bat detections for 24). Stations that stop reporting are deleted after 30 days." /></li>
          <li><TR k="**iNaturalist and GBIF records** are public records used under their CC0 or CC BY licences; observers are credited as their publishers ask." /></li>
        </ul>

        <h2 id="alerts" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Species alerts" /></h2>
        <p>
          <TR k="If you ask to be emailed when a species arrives near you, the site stores your email address (encrypted), the species, the place name you typed and the 5 degree square it falls in, the optional answer to “I am a...”, and a keyed hash of your IP address to limit sign-ups. The place name is looked up once with the Open-Meteo geocoder; no coordinates are kept. Emails are sent through Resend (United States), which processes your address to deliver them. Nothing is sent until you confirm; unconfirmed requests are deleted after 7 days. Every email has a link that deletes the alert at once. Your address is used for nothing else and never shared. The anonymous counts of alerts per species and per “I am a...” answer may be reported to funders." />
        </p>
        <p className="mt-3">
          <TR k="The **migration watch** email (signed up on [/guess](/guess) or [/patch](/patch)) is stored the same way, with the place instead of a species, and the week it was last sent. It is sent at most once a week, only in weeks with news." />
        </p>

        <h2 id="areas" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Area reports" /></h2>
        <p>
          <TR k="When you make an [area report](/report/area), the boundary (simplified), its name, how it was made (OpenStreetMap, drawn or uploaded), the time, and a keyed hash of your IP address are stored, so the report link keeps working and one network cannot create unlimited areas. Searching for a district or protected area sends your search words, from our server, to OpenStreetMap's Nominatim service. The species counts come from GBIF at the time you open the report." />
        </p>

        <h2 id="updates" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Update emails" /></h2>
        <p>
          <TR k="If you sign up for update emails on [/updates](/updates), the site stores your email address (encrypted), a keyed hash of it to spot repeat sign-ups, a keyed hash of your IP address to limit sign-ups, the dates you signed up and confirmed, and the date of the last update sent to you. Emails are sent through Resend (United States), which processes your address to deliver them. Nothing is sent until you confirm; unconfirmed sign-ups are deleted after 7 days. Every email has a link that deletes your address at once. Your address is used for nothing else and never shared." />
        </p>

        <h2 id="feedback" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Feedback" /></h2>
        <p>
          <TR k="A message sent through [/feedback](/feedback) is stored with its topic, the part of Wildlife Network it is about, the app version and system when it comes from Studio, an email address if you give one (encrypted), and a keyed hash of your IP address to limit messages to five a day. It is emailed to the maintainer through Resend and read by no one else. Messages are deleted after a year, or sooner if you ask." />
        </p>

        <h2 id="campus" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Campus Chorus" /></h2>
        <p>
          <TR k="Registering a school or college on [/campus](/campus#register) stores the institution's name, kind, city and state, the teacher's name and subject, their email address and optional phone number (both encrypted), the number of students, the kind of station and whether help with funding is needed, any notes, and a keyed hash of your IP address to limit sign-ups to three a day. The details are emailed to the maintainer through Resend, and the teacher gets one thank-you email. They are used only to help set up the station, are never shown on any page and are never shared, and are deleted when you ask. A campus page shows the institution's name, place and what its stations heard: never teachers, students or contact details." />
        </p>

        <h2 id="apps" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Studio and app downloads" /></h2>
        <p>
          <TR k="Wildlife Network Studio checks wlnw.org for a new version each time it starts. That check sends the app version and the system (for example macOS on Apple Silicon), nothing about your recordings, projects or results. We count it per day and version, and keep a keyed hash of the IP address for 35 days to count distinct installs; the address itself is not stored. Download links on [/studio](/studio) are counted the same way. If wlnw.org cannot be reached, Studio checks GitHub instead, which has its own privacy policy." />
        </p>

        <h2 id="shared-answers" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Checked answers shared from Studio" /></h2>
        <p>
          <TR k="Studio has a setting, off unless you turn it on, to share your checked answers so we can build free regional classifiers. For each clip you answered yes or no, or a sound you named, it sends the species, your answer, the clip's Perch embedding (1,536 numbers that describe the sound; it is not audio and cannot be played back), the model and its score, the recorder's place rounded to 1 degree (5 degrees for sensitive species), and the year and week. It never sends audio, file or project names, exact times or anything about you. A random key kept only by your copy of Studio is stored as a hash with each answer; it is the only way to tell which answers came from the same computer, and Studio's “Delete everything I shared” button uses it to delete them all at once. The site keeps a keyed hash of your IP address for a day to limit requests. Shared answers are released as open data (CC0) for anyone to train classifiers with." />
        </p>

        <h2 id="lost-species" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Records of lost species" /></h2>
        <p>
          <TR k="Some species have not been confirmed in the wild for 10 years or more. When any source sends us a record of one, we do not publish it. We keep it in a private review list instead, with the details the source sent: the species, the source, the time, the place, and a link to the photo or recording if there is one. Only the site maintainer and named expert reviewers, signed in with ORCID, can see this list, and we keep these records until they have been reviewed and the matter is closed. We never publish the exact place of such a record." />
        </p>
        <p className="mt-3">
          <TR k="You can also send us a possible sighting at [/lost-species/report](/lost-species/report). We keep what you write: the species, date, place, link and description, and your email if you give one, stored encrypted. We keep a keyed hash of your IP address to allow 5 reports a day. Reports go into the same private review list. If an expert thinks a report is worth a closer look, we send its details, but not your email, to the conservation experts working on that species. We only share your email with them if you agree." />
        </p>

        <h2 id="research" className="mt-8 mb-2 text-xl font-semibold text-slate-100"><TR k="Researchers" /></h2>
        <p>
          <TR k="Signing in with ORCID (for study areas and reviews) stores your ORCID iD and the public name ORCID returns, and when you last signed in. A signed cookie keeps you signed in for 30 days; it holds only your iD and name. Study areas you create, their collaborators, and your reviews of arrival estimates are public, with your name and ORCID iD. An email you give for a study digest is stored encrypted and used for that digest and for requests to join. Projects you post, and the people on them, are public with name and ORCID iD. Posting a project or asking to join one needs an email, stored encrypted. A request to join and its message are seen only by the owner, and the message is deleted once answered. If the owner accepts, the two of you are sent each other's email address; it goes to no one else. A study proposal stores your name, email (encrypted), institution, the area and your question, read only by the maintainer. Ask us to delete any of it, or delete a study yourself." />
        </p>
        <p className="mt-3" id="datasets">
          <TR k="Uploading a dataset stores what you upload: per detection the site name you used, its coordinates, time, species, confidence and file name, plus the dataset's description and the people you list, with your ORCID iD as owner. Your detection tables are read in your browser; only the rows you confirm are sent. Drafts and submissions are seen only by you and the reviewer. A live dataset's page, people and citation are public; its records appear in weekly counts per 5 degree cell, and its download rounds positions to the precision you chose (sensitive species to 1 degree) and does not name sites of sensitive species. Withdrawing a dataset deletes it and all its records at once. An upload key you create for a dataset is stored only as a hash." />
        </p>

        <H2><TR k="Hosting" /></H2>
        <p>
          <TR k="The site looks up your IP address in a copy of the free [DB-IP](https://db-ip.com) City Lite database (CC BY 4.0) kept on its own server, which gives an approximate city and a position this site rounds to whole degrees (about 100 km). It is used only to start the map near you and to suggest your town in the alert form. Your address is not sent anywhere for this, and the result is not stored or logged." />
        </p>
        <p>
          <TR k="The site runs on a DigitalOcean server and its database on Neon, both in the United States. Cloudflare carries traffic to the site and protects it from attacks. The server processes IP addresses and request details to serve pages and protect the service, and keeps them in logs for a short time. No other cookies or tracking are used." />
        </p>
        <p>
          <TR k="Reference recordings in species panels are streamed straight from xeno-canto.org, and only when you press play (the sonogram image loads with the panel). Your browser then contacts xeno-canto, which sees your IP address. To pick the recordings, this site sends xeno-canto the species name and, for most species, the continent in view. Never your location or a detection's coordinates. Your browser also sends this site the centre of the map rounded to whole degrees (about 100 km), used only to put recordings from that country first; it is not passed to xeno-canto, and it is not sent for sensitive species." />
        </p>

        <p id="patch">
          <TR k="**Your patch and Guess the arrival** ([/patch](/patch), [/guess](/guess)) keep the places you follow, your ticks and your guesses only in your browser's local storage. To show a place, the page asks this site for the species recorded around it or the arrival dates there, by its coordinates; nothing about you is stored. Visit statistics count when a place is followed, a species ticked or a guess made." />
        </p>
        <p id="quiz">
          <TR k="**The daily bird sound quiz** ([/quiz](/quiz)) keeps your results (which sounds you answered, how many were right, your run of days and the area you chose) only in your browser's local storage. Nothing about your answers is sent to this site. To pick your area the first time, the page asks this site for your approximate location (whole degrees, not stored). Visit statistics count when a sound is played, answered (right or not, and the area) or shared. For a class made on [/quiz/class](/quiz/class), the site keeps the class code, its area and, for each day, how many answers chose each name: no names and nothing about who answered. A keyed hash of the address that made the class is kept to limit it to 20 classes a day. Classes and their counts are deleted after 6 months." />
        </p>

        <H2><TR k="Who is responsible" /></H2>
        <p>
          <TR k="Arun Rajiah, Chennai, India, decides why and how this data is used (the data fiduciary under India's Digital Personal Data Protection Act, 2023, and the controller under the EU and UK GDPR). He is also the contact for questions and complaints (grievance officer): [arunrajiah@gmail.com](mailto:arunrajiah@gmail.com)." />
        </p>

        <H2><TR k="Why the site may use your data" /></H2>
        <p>
          <TR k="Visit statistics: only with your consent. Email alerts, update emails, station sign-ups, dataset uploads, sign-in and feedback: because you asked for that service, and only to provide it. Short-lived logs, hashed IP addresses and rate limits: to keep the service running and safe (legitimate interest; under India's law, a reasonable use for security). Nothing is used for advertising, profiling or automated decisions about you, and nothing is sold or shared for others' marketing." />
        </p>

        <H2><TR k="Service providers and transfers" /></H2>
        <p>
          <TR k="The providers named on this page process data only to run their part of the service: DigitalOcean, Neon and Resend (United States), Cloudflare (worldwide network), Google (Analytics if you allow it, and the Gemini API for Ask), and ORCID for researcher sign-in. Because the project runs from India and these providers are abroad, your data leaves your country. Each provider's standard data processing terms, including the EU Standard Contractual Clauses where they apply, cover these transfers. No data goes to a country restricted under India's law." />
        </p>

        <H2><TR k="Children" /></H2>
        <p>
          <TR k="The map, species pages and quizzes need no personal data and are open to everyone. Email sign-ups, station registration, uploads and sign-in are for adults. A school or club taking part (for example in Campus Chorus) is registered by a teacher or other adult, and no child's name or contact details are asked for. Visit statistics are not used to track children or to target anything at them. If you think a child under 18 gave us personal data without a parent's consent, write and it will be deleted." />
        </p>

        <H2><TR k="Security and breaches" /></H2>
        <p>
          <TR k="Email addresses and station tokens are stored encrypted, IP addresses only as keyed hashes, and the server accepts only encrypted connections. If a breach affects your personal data, you will be told by email as soon as possible with what happened and what to do, and it will be reported to the Data Protection Board of India and, where the GDPR applies, to the relevant authority within 72 hours." />
        </p>

        <H2><TR k="Removal and your rights" /></H2>
        <p>
          <TR k="Email [arunrajiah@gmail.com](mailto:arunrajiah@gmail.com) to see, correct, delete or get a copy of anything held about you or your station, to object to a use, to withdraw consent, to hide a species or a location, or to withdraw a station. Under India's law you can also name someone to act for you if you die or cannot act. Requests are usually handled within two days and always within 30 days. Data already published in a dated, citable release cannot be recalled from people who downloaded it, so future releases will leave it out. These rights come from India's Digital Personal Data Protection Act, 2023, the EU and UK GDPR, and similar laws such as Brazil's LGPD and California's privacy law; the site gives them to everyone, wherever you live." />
        </p>
        <p className="mt-2">
          <TR k="If you are not happy with the answer, you can complain to the Data Protection Board of India ([MeitY data protection page](https://www.meity.gov.in/data-protection-framework)), to your country's data protection authority (in the UK the [ICO](https://ico.org.uk), in the EU your [national authority](https://www.edpb.europa.eu/about-edpb/about-edpb/members_en)), or to the authority where you live." />
        </p>

        <H2><TR k="Changes" /></H2>
        <p><TR k="Changes to this page are dated above and recorded in the public code history." /></p>
      </div>
    </main>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 mb-2 text-xl font-semibold text-slate-100">{children}</h2>;
}
