import Link from "next/link";
import CopyBlock from "@/components/CopyBlock";
import { SITE } from "@/lib/site";

/** "Use on your stream or website": a stream overlay URL and an embed iframe for a campus or station page. */
export default function StreamTools({ base }: { base: string }) {
  const overlay = `${SITE}${base}/overlay`;
  const iframe = `<iframe src="${SITE}${base}/embed" width="100%" height="380" style="border:0;max-width:480px" title="Live from Wildlife Network"></iframe>`;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-slate-100">Use on your stream or website</h2>
      <p className="mt-2 text-sm text-slate-400">
        Stream overlay: in OBS Studio, choose Sources, +, Browser, paste the URL, width 800, height 200. Each new species slides in for 12 seconds on a
        transparent background. Add <code className="text-slate-300">?sound=1</code> to play its call once.
      </p>
      <CopyBlock wrap>{overlay}</CopyBlock>
      <p className="text-sm text-slate-400">Website or school page: paste this code where the widget should appear.</p>
      <CopyBlock wrap>{iframe}</CopyBlock>
      <p className="text-sm"><Link href="/help/site/stream-overlay" className="text-cyan-400 hover:underline">How the overlay and widget work</Link></p>
    </section>
  );
}
