"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { PROTECTED_HELP } from "@/lib/site";

/**
 * The short, calm note shown wherever protected species (scripts/sensitive_species.txt) are rounded or left unnamed.
 * With `hidden`, it says how many species were counted but not named; without it, it speaks about the one species on the page.
 * Never pass names or positions: the note only ever says that something was held back.
 */
export default function ProtectedNote({ hidden, className = "mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-slate-300 print:text-slate-700" }: { hidden?: number; className?: string }) {
  const t = useT();
  if (hidden !== undefined && hidden <= 0) return null;
  return (
    <p className={className}>
      <b className="text-slate-100 print:text-black">{t("Locations hidden for protected species.")}</b>{" "}
      {hidden !== undefined ? t("Protected species counted but not named here: {n}.", { n: hidden }) : t("Locations for this species are shown only roughly, about 100 km, to protect it.")}{" "}
      <Link href={PROTECTED_HELP} className="text-cyan-400 hover:underline print:hidden">{t("Why we do this")}</Link>
    </p>
  );
}
