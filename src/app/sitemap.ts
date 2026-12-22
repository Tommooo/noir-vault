import type { MetadataRoute } from "next";
import { artworks } from "@/lib/artworks";
import { LEGAL_LINKS, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  const lastModified = new Date();
  return [
    { url: origin, lastModified, changeFrequency: "weekly", priority: 1 },
    ...artworks.map((artwork) => ({
      url: `${origin}/editions/${artwork.slug}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...LEGAL_LINKS.map((link) => ({
      url: `${origin}${link.href}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
