import type { Metadata } from "next";
import HelpLink from "@/components/HelpLink";
import { BIRDECHO, SITE } from "@/lib/site";
import { TR } from "@/components/TR";

export const metadata: Metadata = {
  title: { absolute: "BirdEcho: free phone app for your bird station" },
  alternates: { canonical: "/birdecho" },
  description: "BirdEcho is a free, open source phone app for BirdNET-Pi, BirdNET-Go and BirdWeather stations and the Wildlife Network Base: follow your station's detections, get notified about species you care about, see which birds are arriving near you and share your station with Wildlife Network.",
};

export default function BirdEcho() {
  return (
    <main className="flex-1 bg-slate-950 text-slate-300">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD) }} />
      <div className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-100">BirdEcho</h1>
        <p className="mt-2"><HelpLink to="/help/site/birdecho" label="How BirdEcho works" /></p>
        <p className="mt-3">
          <TR k="A free phone app for your bird station. BirdEcho does not listen or identify birds itself: your station does that. BirdEcho shows what it heard on your phone, tells you when a species you care about shows up, and connects the station to Wildlife Network if you want." />
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a href={BIRDECHO.appStore} className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400"><TR k="Download on the App Store" /></a>
          <a href={BIRDECHO.play} className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400"><TR k="Get it on Google Play" /></a>
          <a href={BIRDECHO.releases} className="rounded-lg border border-white/15 px-4 py-2 text-slate-100 hover:bg-white/5"><TR k="Download the APK" /></a>
        </div>
        <p className="mt-3 text-sm text-slate-400">
          <TR k="**Android** phones and **Wear OS** watches. **iPhone** from the App Store. **F-Droid**: in review. Free and open source (MIT), no account needed. [Watch the 6 minute video guide]({video})." v={{ video: BIRDECHO.video }} />
        </p>

        <h2 className="mt-10 mb-2 text-xl font-semibold text-slate-100"><TR k="Which stations it works with" /></h2>
        <ul className="list-disc pl-5 space-y-1">
          <li><TR k="**BirdNET-Pi** and **BirdNET-Go**: straight from the station on your home Wi-Fi (or a VPN), with no cloud account." /></li>
          <li><TR k="**BirdWeather**: with your station id and API token, which stay on the phone." /></li>
          <li><TR k="**Wildlife Network Base**: BirdEcho is the app that sets a [Base](/help/site/base) up and looks after it." /></li>
          <li><TR k="**Nothing yet?** Try the demo station with sample birds, or see [how to set up a station](/contribute#new)." /></li>
        </ul>

        <h2 className="mt-10 mb-2 text-xl font-semibold text-slate-100"><TR k="What it does" /></h2>
        <ul className="list-disc pl-5 space-y-1">
          <li><TR k="**Feed**: every detection with its recording, a Today card, and the last 24 hours kept on the phone for when there is no signal." /></li>
          <li><TR k="**Species and stats**: every species your station has heard, a 14 day chart, top species and a CSV export." /></li>
          <li><TR k="**Notifications**: favourite species and species rarely heard at your station, plus a home screen widget and a Wear OS tile." /></li>
          <li><TR k="**Near you**: which birds are arriving or leaving around your station, from Wildlife Network, and an email alert when a species arrives." /></li>
          <li><TR k="**Share with Wildlife Network**: a one-line install for a BirdNET-Pi or BirdNET-Go, or share a BirdNET-Go straight from the phone with nothing to install. The app shows whether the station is reaching us." /></li>
          <li><TR k="**Your Base**: add it on home Wi-Fi or its own Wi-Fi, check its health, change its place or Wi-Fi after a move, collect detections where it has no internet (over its Wi-Fi or Bluetooth), pause alerts, and [manage it from anywhere](/stations/mine)." /></li>
        </ul>

        <div className="mt-8 grid grid-cols-3 gap-3">
          {[
            ["feed", "The BirdEcho feed with recent detections"],
            ["species", "A species page in BirdEcho"],
            ["stats-nearyou", "Near you: birds arriving and leaving around the station"],
          ].map(([name, alt]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={name} src={`/birdecho/${name}.jpg`} alt={alt} width={540} height={1200} loading="lazy" className="w-full rounded-lg border border-white/10" />
          ))}
        </div>

        <h2 className="mt-10 mb-2 text-xl font-semibold text-slate-100"><TR k="Privacy" /></h2>
        <p><TR k="No accounts, ads or analytics. BirdEcho talks to your station directly, and your settings and BirdWeather token stay on the phone. It contacts Wildlife Network only when you open its screens (your rough area, about 100 km, is used for Near you), share a station or set up a Base. Location is used only when you tap Use this phone's location for a Base, rounded to about 1 km. If you ask to be emailed when a species arrives, your email address goes to Wildlife Network, stored encrypted and deleted when you unsubscribe. [Full app privacy policy]({policy})." v={{ policy: `${BIRDECHO.source}/blob/main/PRIVACY.md` }} /></p>

        <p className="mt-10 text-sm text-slate-400">
          <TR k="Source code: [github.com/arunrajiah/birdecho]({source}). Problems or ideas? [Send feedback](/feedback?from=birdecho) or [open an issue]({source}/issues)." v={{ source: BIRDECHO.source }} />
        </p>
      </div>
    </main>
  );
}

const LD = {
  "@context": "https://schema.org", "@type": "MobileApplication", name: "BirdEcho", url: `${SITE}/birdecho`,
  applicationCategory: "LifestyleApplication", operatingSystem: "Android, Wear OS, iOS", isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description: "Free phone app for BirdNET-Pi, BirdNET-Go and BirdWeather stations and the Wildlife Network Base.",
  downloadUrl: [BIRDECHO.play, BIRDECHO.appStore], softwareHelp: `${SITE}/help/site/birdecho`, publisher: { "@type": "Organization", name: "Wildlife Network", url: SITE },
};
