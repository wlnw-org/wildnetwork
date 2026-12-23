import { ImageResponse } from "next/og";
import { loadCampus } from "@/lib/campusData";

/** This week's share card for a campus: a 1080 x 1080 PNG for phones (WhatsApp, Instagram). Cached for an hour. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const d = await loadCampus((await params).slug);
  if (!d) return new Response("Not found", { status: 404 });
  const { campus, list, summary, month } = d;
  const nameOf = (sci: string) => list.species.find((s) => s.sci === sci)?.name ?? sci;
  const extras: [string, string][] = [];
  if (campus.mascot) extras.push(["Our mascot", campus.mascot.name ? `${campus.mascot.name}` : nameOf(campus.mascot.sci)]);
  if (month) extras.push(["Bird of the month", nameOf(month.sci)]);
  const top = list.species.filter((s) => s.grp === "avian" && s.thisWeek > 0).sort((a, b) => b.thisWeek - a.thisWeek).slice(0, 3);
  const { level, next, needed } = summary.level;
  const name = campus.name;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 80, background: "linear-gradient(160deg, #020617 0%, #0b2a3a 100%)", color: "#f1f5f9" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 26, height: 26, borderRadius: 13, background: "#7fd320" }} />
          <div style={{ display: "flex", fontSize: 34, color: "#22d3ee", letterSpacing: 3 }}>CAMPUS CHORUS</div>
        </div>
        <div style={{ display: "flex", fontSize: name.length > 34 ? 58 : 72, fontWeight: 700, marginTop: 40, lineHeight: 1.08, letterSpacing: -2 }}>{name}</div>
        <div style={{ display: "flex", fontSize: 46, marginTop: 36, color: "#cbd5e1", lineHeight: 1.25, flexWrap: "wrap" }}>
          <span>This week our campus heard&nbsp;</span>
          <span style={{ color: "#22d3ee", fontWeight: 700 }}>{`${summary.birdsThisWeek}\u00a0bird species`}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, gap: 14 }}>
          {top.length ? top.map((s, i) => (
            <div key={s.sci} style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
              <div style={{ width: 52, height: 52, borderRadius: 26, background: "#0e7490", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 700 }}>{i + 1}</div>
              <div style={{ display: "flex", fontStyle: s.name ? "normal" : "italic" }}>{s.name ?? s.sci}</div>
            </div>
          )) : <div style={{ display: "flex", fontSize: 36, color: "#94a3b8" }}>Listening for the first species of the week.</div>}
        </div>
        {extras.length > 0 && (
          <div style={{ display: "flex", gap: 20, marginTop: 34 }}>
            {extras.map(([k, v]) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 20px", borderRadius: 18, background: "rgba(255,255,255,0.06)" }}>
                <div style={{ display: "flex", fontSize: 24, color: "#22d3ee" }}>{k}</div>
                <div style={{ display: "flex", fontSize: 32, marginTop: 4 }}>{v.length > 28 ? `${v.slice(0, 27)}…` : v}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, color: "#94a3b8" }}>Species so far</div>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 700 }}>{summary.total}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", padding: "18px 28px", borderRadius: 24, border: "2px solid #22d3ee", background: "rgba(34,211,238,0.12)" }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>{level ? level.name : `On the way to ${next?.name}`}</div>
            <div style={{ display: "flex", fontSize: 26, color: "#94a3b8" }}>{next ? `${needed} more species to ${level ? next.name : "go"}` : "The highest level"}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 32, marginTop: 36, color: "#22d3ee" }}>wlnw.org/campus</div>
      </div>
    ),
    { width: 1080, height: 1080, headers: { "cache-control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
