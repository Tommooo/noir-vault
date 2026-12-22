import type { MetadataRoute } from "next";
import { LEGAL_LINKS, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  const lastModified = new Date();
  return [
    { url: origin, lastModified, changeFrequency: "weekly", priority: 1 },
    ...LEGAL_LINKS.map((link) => ({
      url: `${origin}${link.href}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
    {
      url: `${origin}/contact`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    },
  ];
}
