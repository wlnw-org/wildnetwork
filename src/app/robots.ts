import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// ?_rsc= URLs are Next.js client navigation payloads, not pages. In Search Console crawl stats (Dec 2026) they were 74%
// of Googlebot requests (Other file type), leaving 19% for HTML while about 1,400 sitemap pages waited as Discovered, not indexed.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/species/*/review", "/admin/", "/stations/mine", "/*?_rsc=", "/*&_rsc="] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
