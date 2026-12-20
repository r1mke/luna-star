import { HomeSkeleton } from "@/components/shop/home-sections";

/** Mirrors the homepage layout (hero, category tiles, product grid) while it streams in. */
export default function Loading() {
  return <HomeSkeleton />;
}
