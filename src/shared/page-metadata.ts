import type { Metadata } from "next";

export const SITE_NAME = "Mavi Star";

export type ShareImage = { url: string; width?: number; height?: number; alt?: string };
const DEFAULT_IMAGE: ShareImage = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  alt: "Mavi Star, butik odjeće Kakanj",
};

/**
 * Metadata of an indexable shop page. A page's `openGraph` replaces the one in
 * the root layout completely, so every field is set here, in one place.
 */
export function pageMetadata({
  title,
  description,
  path,
  image = DEFAULT_IMAGE,
}: {
  title: string;
  description?: string;
  /** Canonical path. */
  path: string;
  image?: ShareImage;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "bs_BA",
      siteName: SITE_NAME,
      url: path,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image" },
  };
}
