import { OG_SIZE, ogCard } from "@/lib/ogCard";

export const alt = "Campus Chorus: your campus is singing. Let the world hear it.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard("CAMPUS CHORUS", "Your campus is singing.", "Let the world hear it.");
}
