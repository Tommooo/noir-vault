import type { Metadata } from "next";
import PhoneCode from "@/components/PhoneCode";
import ProductShowcase from "@/components/ProductShowcase";
import Questions from "@/components/Questions";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/metadata";
import { productJsonLdScript } from "@/lib/product-schema";
import { canonicalUrl, SITE_TITLE } from "@/lib/site";

const { openGraph, ...rest } = pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" });

export const metadata: Metadata = {
  ...rest,
  title: { absolute: SITE_TITLE },
  // Apps that can play it show the bar melting in the link preview.
  openGraph: { ...openGraph, videos: [{ url: canonicalUrl("/liquid-assets.mp4"), type: "video/mp4", width: 1200, height: 630 }] },
};

export default function Home() {
  return (
    <main id="main" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLdScript() }} />
      <ProductShowcase questions={<Questions />} phoneCode={<PhoneCode path="/?from=code#size-guide" />} />
    </main>
  );
}
