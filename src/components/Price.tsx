"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import { currencyFor, DEFAULT_CURRENCY, formatInr, regionOf } from "@/lib/prices";

/**
 * Prices are stored in rupees (src/lib/prices.ts) and shown in the visitor's currency. Server render and first paint
 * show US dollars; the browser then picks the currency from the visitor's country (/api/v1/near, nothing stored on the
 * server), else the region of the browser language, cached for the tab in sessionStorage.
 */
const KEY = "wn_currency";
let pending: Promise<string> | null = null;

function detectCurrency(): Promise<string> {
  if (pending) return pending;
  pending = (async () => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) return saved;
    } catch {}
    const near = (await fetch("/api/v1/near").then((r) => r.json()).catch(() => ({}))) as { country?: string | null };
    const country = near.country || regionOf(navigator.language);
    const cur = currencyFor(country);
    try { sessionStorage.setItem(KEY, cur); } catch {}
    return cur;
  })();
  return pending;
}

export function useCurrency(): string {
  const [cur, setCur] = useState(DEFAULT_CURRENCY);
  useEffect(() => {
    let live = true;
    detectCurrency().then((c) => { if (live) setCur(c); });
    return () => { live = false; };
  }, []);
  return cur;
}

export function Price({ inr }: { inr: number }) {
  const cur = useCurrency(), lang = useLang();
  return <>{formatInr(inr, cur, lang)}</>;
}

export function PriceRange({ lo, hi }: { lo: number; hi: number }) {
  const cur = useCurrency(), lang = useLang();
  return <>{formatInr(lo, cur, lang)} to {formatInr(hi, cur, lang)}</>;
}

/** The note under a price list: honest about where the figures come from. `children` follows the sentence. */
export function PriceNote({ children }: { children?: ReactNode }) {
  const cur = useCurrency();
  return (
    <>
      {cur === "INR"
        ? "Rough totals from Indian retail prices in 2026, not quotes."
        : "Rough totals from Indian retail prices in 2026, converted to your currency; prices where you live will differ."}
      {children}
    </>
  );
}
