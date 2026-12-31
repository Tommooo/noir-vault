import type { MetadataRoute } from "next";
import { HELP_LINKS, LEGAL_LINKS, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  const lastModified = new Date();
  return [
    { url: origin, lastModified, changeFrequency: "weekly", priority: 1, images: ["nice-try-1280.webp", "desk-noir-1400.webp", "sofa-large-noir-1400.webp"].map((file) => `${origin}/images/print/${file}`) },
    ...HELP_LINKS.filter((link) => link.href !== "/orders").map((link) => ({
      url: `${origin}${link.href}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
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
