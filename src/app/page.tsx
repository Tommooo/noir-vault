import type { Metadata } from "next";
import ProductShowcase from "@/components/ProductShowcase";
import { productJsonLdScript } from "@/lib/product-schema";
import { canonicalUrl } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/") },
};

export default function Home() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLdScript() }} />
      <ProductShowcase />
    </main>
  );
}
