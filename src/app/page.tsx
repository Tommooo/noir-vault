import type { Metadata } from "next";
import PhoneCode from "@/components/PhoneCode";
import ProductShowcase from "@/components/ProductShowcase";
import Questions from "@/components/Questions";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/metadata";
import { productJsonLdScript } from "@/lib/product-schema";
import { SITE_TITLE } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
  title: { absolute: SITE_TITLE },
};

export default function Home() {
  return (
    <main id="main" className="home" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLdScript() }} />
      <ProductShowcase questions={<Questions />} phoneCode={<PhoneCode path="/?from=code#size-guide" />} />
    </main>
  );
}
