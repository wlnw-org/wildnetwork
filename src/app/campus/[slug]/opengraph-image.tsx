import { OG_SIZE, ogCard } from "@/lib/ogCard";
import { loadCampus } from "@/lib/campusData";

export const alt = "The species heard on this campus";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const d = await loadCampus((await params).slug);
  if (!d) return ogCard("CAMPUS CHORUS", "Your campus is singing.", "Let the world hear it.");
  const { level, next, needed } = d.summary.level;
  return ogCard("CAMPUS CHORUS", d.campus.name, `${d.summary.total} species heard so far · ${level ? level.name : `${needed} species to ${next?.name}`}`);
}
