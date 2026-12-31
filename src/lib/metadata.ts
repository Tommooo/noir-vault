import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, canonicalUrl, isSearchIndexable } from "@/lib/site";

const OG_IMAGE = {
  url: "/images/print/og.jpg",
  width: 1200,
  height: 630,
  alt: "Nice Try, a banknote portrait behind cracked glass, framed on a concrete wall over a black sofa",
};

export function pageMetadata({
  title,
  description,
  path,
  index = true,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): Metadata {
  const fullTitle = title === SITE_NAME || title === SITE_TITLE ? SITE_TITLE : `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl(path) },
    robots: index && isSearchIndexable() ? undefined : { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "en_GB",
      url: path,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/images/print/og.jpg"],
    },
  };
}

export { SITE_DESCRIPTION };
