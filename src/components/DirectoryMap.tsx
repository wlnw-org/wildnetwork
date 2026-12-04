"use client";
import { useEffect, useRef } from "react";
import type { Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useT } from "@/lib/i18n";
import type { DirectoryPoint } from "@/lib/directory";

const COLOR: Record<DirectoryPoint["kind"], string> = { project: "#22d3ee", station: "#22d3ee", optin: "#f59e0b", hydrophone: "#60a5fa" };

/**
 * A small world map with one dot per project or station that passed the directory threshold (src/lib/directory.ts).
 * Popups are built from text nodes: titles are user text and never parsed as HTML.
 */
export default function DirectoryMap({ points }: { points: DirectoryPoint[] }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const tRef = useRef(t);
  useEffect(() => { tRef.current = t; });

  useEffect(() => {
    let map: MLMap | null = null;
    let cancelled = false;
    import("maplibre-gl").then(({ Map: M, NavigationControl, Popup, setWorkerUrl }) => {
      if (cancelled || !box.current) return;
      setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new M({ container: box.current, style: "https://tiles.openfreemap.org/styles/dark", center: [15, 25], zoom: 0.8, renderWorldCopies: false, attributionControl: { compact: true }, cooperativeGestures: true });
      map.addControl(new NavigationControl({ showCompass: false }), "top-right");
      const m = map;
      m.on("load", () => {
        m.addSource("dir", { type: "geojson", data: { type: "FeatureCollection", features: points.map((p, i) => ({ type: "Feature", id: i, properties: { i, color: COLOR[p.kind] }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) } });
        m.addLayer({ id: "dir-glow", type: "circle", source: "dir", paint: { "circle-radius": 9, "circle-color": ["get", "color"], "circle-opacity": 0.2 } });
        m.addLayer({ id: "dir-pts", type: "circle", source: "dir", paint: { "circle-radius": 4.5, "circle-color": ["get", "color"], "circle-stroke-color": "#0f172a", "circle-stroke-width": 1 } });
        m.on("mouseenter", "dir-pts", () => { m.getCanvas().style.cursor = "pointer"; });
        m.on("mouseleave", "dir-pts", () => { m.getCanvas().style.cursor = ""; });
        m.on("click", "dir-pts", (e) => {
          const p = points[Number(e.features?.[0]?.properties?.i)];
          if (!p) return;
          const tt = tRef.current;
          const el = document.createElement("div");
          el.style.color = "#0f172a";
          const name = p.title ?? (p.kind === "optin" ? tt("BirdWeather station that opted in") : tt("Station"));
          const head = document.createElement(p.href ? "a" : "strong");
          head.textContent = name;
          if (p.href) { (head as HTMLAnchorElement).href = p.href; head.style.fontWeight = "600"; head.style.color = "#0e7490"; }
          el.appendChild(head);
          const sub = document.createElement("div");
          const parts = [tt("{n} records", { n: p.records.toLocaleString("en-GB") })];
          if (p.weeks) parts.push(tt("{n} weeks", { n: p.weeks }));
          sub.textContent = parts.join(" · ");
          el.appendChild(sub);
          new Popup({ closeButton: false }).setLngLat([p.lon, p.lat]).setDOMContent(el).addTo(m);
        });
      });
    });
    return () => { cancelled = true; map?.remove(); };
  }, [points]);

  return <div ref={box} className="mt-4 h-72 overflow-hidden rounded-lg border border-white/10 sm:h-80" />;
}
