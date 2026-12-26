import type { NextConfig } from "next";

// Map tiles come from OpenFreeMap, analytics from Google; species photos and device media can be on any https host.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  "connect-src 'self' https://tiles.openfreemap.org https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "worker-src 'self' blob:",
  // Help guides embed our YouTube videos (privacy-enhanced domain), loaded only when the visitor presses play.
  "frame-src https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Stream overlays and embed widgets (/campus/<slug>/overlay|embed, /stations/<slug>/overlay|embed) may be framed by
// any site (school pages, OBS browser sources). Everything else keeps frame-ancestors 'none' and X-Frame-Options DENY.
const EMBEDDABLE = "(?:campus|stations)/[^/]+/(?:overlay|embed)";
const cspEmbed = csp.replace("frame-ancestors 'none'", "frame-ancestors *");

const CANONICAL = "https://wlnw.org";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Connectors read the sensitive taxa list at runtime.
  outputFileTracingIncludes: { "/api/**": ["./scripts/sensitive_species.txt"], "/report": ["./scripts/sensitive_species.txt"] },
  // The site moved from wildnetwork.arunrajiah.com to wlnw.org on 2026-10-23. Pages on the old host redirect
  // permanently. /api/ and /agent/ keep answering there, because installed wdx-agents and the BirdEcho app
  // POST to the old host and most HTTP clients drop the body (or fail) when a POST is redirected.
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "www.wlnw.org" }], destination: `${CANONICAL}/:path*`, permanent: true },
      { source: "/:path((?!api/|agent/).*)", has: [{ type: "host", value: "wildnetwork.arunrajiah.com" }], destination: `${CANONICAL}/:path`, permanent: true },
      // The class used to be a query (?group=bat); it is a path now, so the pages can be cached.
      { source: "/places/:slug", has: [{ type: "query", key: "group", value: "(?<g>bat|amphibian|insect)" }], destination: "/places/:slug/:g", permanent: true },
      { source: "/arrivals/:region", has: [{ type: "query", key: "group", value: "(?<g>bat|amphibian|insect|mammal|marine|other)" }], destination: "/arrivals/:region/:g", permanent: true },
    ];
  },
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    return [
      { source: `/:path((?!${EMBEDDABLE}$).*)`, headers: [{ key: "Content-Security-Policy", value: csp }, { key: "X-Frame-Options", value: "DENY" }, ...common] },
      { source: `/:path(${EMBEDDABLE})`, headers: [{ key: "Content-Security-Policy", value: cspEmbed }, ...common] },
    ];
  },
};

export default nextConfig;
