"use client";

import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const KEY = "wn_consent";
const EVENT = "wn-consent";

type Consent = "granted" | "denied" | null;

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
  interface Navigator { globalPrivacyControl?: boolean }
}

/** Record a usage event. Does nothing unless analytics is configured and the visitor allowed it. */
export function track(name: string, params: Record<string, string | number> = {}) {
  if (typeof window !== "undefined" && window.gtag && getConsent() === "granted") window.gtag("event", name, params);
}

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "granted" || v === "denied") return v;
  } catch {}
  return null;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

/** Save the visitor's choice. Withdrawing stops Google Analytics at once and deletes its cookies. */
export function setConsent(v: "granted" | "denied") {
  try { localStorage.setItem(KEY, v); } catch {}
  if (v === "denied" && GA_ID) {
    (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = true;
    window.gtag?.("consent", "update", { analytics_storage: "denied" });
    for (const c of document.cookie.split(";")) {
      const name = c.split("=")[0].trim();
      if (!name.startsWith("_ga")) continue;
      const host = location.hostname;
      for (const d of [host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`]) {
        document.cookie = `${name}=; Max-Age=0; path=/; domain=${d}`;
      }
      document.cookie = `${name}=; Max-Age=0; path=/`;
    }
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Google Analytics 4, loaded only after the visitor allows it (consent required by India's DPDP Act and the
 * EU/UK GDPR and ePrivacy rules). A browser sending Global Privacy Control counts as "no" and is not asked.
 * Advertising features stay off. Set NEXT_PUBLIC_GA_ID to a measurement id (G-XXXXXXXXXX) to turn it on.
 */
export default function Analytics() {
  const consent = useSyncExternalStore(subscribe, getConsent, () => "denied" as Consent);
  const [gpc, setGpc] = useState<boolean | null>(null);
  useEffect(() => {
    // Browser-only signal read after hydration; the server render never asks.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGpc(navigator.globalPrivacyControl === true);
  }, []);
  if (!GA_ID) return null;
  const ask = consent === null && gpc === false;
  return (
    <>
      {consent === "granted" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
window['ga-disable-${GA_ID}'] = false;
gtag('js', new Date());
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
gtag('config', '${GA_ID}');`}
          </Script>
        </>
      )}
      {ask && <ConsentBar />}
    </>
  );
}

function ConsentBar() {
  const t = useT();
  const choose = (v: "granted" | "denied") => setConsent(v);
  return (
    <div role="dialog" aria-live="polite" aria-label={t("Visit statistics")}
      className="fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-xl rounded-lg border border-slate-700 bg-slate-900/95 p-4 text-sm text-slate-200 shadow-xl backdrop-blur sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
      <p>
        {t("May we count your visit with Google Analytics? It sets cookies and helps show funders how the site is used. No ads, nothing sold. The site works the same either way, and you can change your mind any time on the privacy page.")}{" "}
        <a href="/privacy#statistics" className="underline text-sky-300">{t("Privacy")}</a>
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose("granted")} className="flex-1 rounded-md bg-slate-100 px-3 py-1.5 font-medium text-slate-900 hover:bg-white">{t("Allow")}</button>
        <button type="button" onClick={() => choose("denied")} className="flex-1 rounded-md bg-slate-100 px-3 py-1.5 font-medium text-slate-900 hover:bg-white">{t("No thanks")}</button>
      </div>
    </div>
  );
}

/** Current choice with a button to change it, for the privacy page. */
export function ConsentChoice() {
  const t = useT();
  const consent = useSyncExternalStore(subscribe, getConsent, () => null as Consent);
  const label = consent === "granted" ? t("You allowed visit statistics.") : consent === "denied" ? t("You declined visit statistics.") : t("You have not chosen yet.");
  return (
    <p className="mt-2">
      {label}{" "}
      <button type="button" onClick={() => setConsent(consent === "granted" ? "denied" : "granted")} className="underline text-sky-300">
        {consent === "granted" ? t("Withdraw consent") : t("Allow visit statistics")}
      </button>
    </p>
  );
}
