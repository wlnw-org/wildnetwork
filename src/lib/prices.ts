/**
 * Hardware prices (Wildlife Network Base parts) are kept in Indian rupees, the currency they were priced in, and shown
 * in the visitor's currency by <Price> / <PriceRange> (src/components/Price.tsx). Pure: no fetches, no browser APIs.
 */

/**
 * Rupees per one unit of each currency. Source: open.er-api.com/v6/latest/USD, update of 26 Dec 2026 (USD = ₹92.95;
 * the Base hardware guide uses ₹93 to US$1 from 24 Dec 2026). Fixed on purpose: no currency API is called at run time.
 * Refresh every few months (or when a rate moves more than about 10%) and change the date here.
 */
export const INR_PER: Record<string, number> = {
  INR: 1,
  USD: 92.95,
  EUR: 99.45,
  GBP: 118.9,
  CHF: 107.6,
  SEK: 8.855,
  AUD: 60.61,
  NZD: 50.09,
  CAD: 64.78,
  MXN: 4.677,
  BRL: 16.46,
  JPY: 0.5741,
  KRW: 0.0696,
  CNY: 13.9,
  SGD: 71.56,
  MYR: 22.35,
  IDR: 0.005043,
  THB: 2.739,
  PHP: 1.45,
  LKR: 0.2789,
  BDT: 0.744,
  NPR: 0.625,
  PKR: 0.3362,
  AED: 25.31,
  SAR: 24.79,
  ZAR: 5.241,
  KES: 0.715,
  NGN: 0.06661,
};

/** Parts totals per Base build on /campus, [low, high] in rupees (Indian retail, 2026; per part in the Base HARDWARE.md). */
export const BUILD_COST_INR = {
  indoor: [7000, 15000],
  outdoor: [8500, 18000],
  modem4g: [2000, 4000],
  solar: [15000, 25000],
} as const satisfies Record<string, readonly [number, number]>;

const EURO = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");

/** ISO country code -> currency, for countries in INR_PER. Anything else shows US dollars. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  ...Object.fromEntries(EURO.map((c) => [c, "EUR"])),
  IN: "INR", US: "USD", GB: "GBP", CH: "CHF", SE: "SEK", AU: "AUD", NZ: "NZD", CA: "CAD", MX: "MXN", BR: "BRL",
  JP: "JPY", KR: "KRW", CN: "CNY", SG: "SGD", MY: "MYR", ID: "IDR", TH: "THB", PH: "PHP", LK: "LKR", BD: "BDT",
  NP: "NPR", PK: "PKR", AE: "AED", SA: "SAR", ZA: "ZAR", KE: "KES", NG: "NGN",
};

export const DEFAULT_CURRENCY = "USD";

export function currencyFor(country: string | null | undefined): string {
  return COUNTRY_CURRENCY[(country ?? "").toUpperCase()] ?? DEFAULT_CURRENCY;
}

/** Region of a browser language tag ("en-IN" -> "IN"), or null. */
export function regionOf(tag: string | null | undefined): string | null {
  const m = /^[a-z]{2,3}(?:-[A-Za-z]{4})?-([A-Z]{2})\b/i.exec(tag ?? "");
  return m ? m[1].toUpperCase() : null;
}

/** Rounded to a step that reads as an estimate: 5 under 100, 10 under 1,000, else two significant figures. */
export function roughly(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  const step = v < 100 ? 5 : v < 1000 ? 10 : 10 ** (Math.floor(Math.log10(v)) - 1);
  return Math.max(step, Math.round(v / step) * step);
}

/** An INR amount in another currency, rounded. Rupees are returned unchanged (they are the source figures). */
export function convert(inr: number, currency: string): number {
  if (currency === "INR") return inr;
  const rate = INR_PER[currency] ?? INR_PER[DEFAULT_CURRENCY];
  return roughly(inr / rate);
}

export function formatMoney(amount: number, currency: string, lang = "en"): string {
  const cur = INR_PER[currency] ? currency : DEFAULT_CURRENCY;
  return new Intl.NumberFormat(lang, { style: "currency", currency: cur, currencyDisplay: "narrowSymbol", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export const formatInr = (inr: number, currency: string, lang = "en") => formatMoney(convert(inr, currency), currency, lang);
