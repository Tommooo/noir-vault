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

/**
 * The first visit of a session starts with the lamp off. Both scripts run while the page is still arriving, long before React,
 * so the light never waits for the rest of the code. The words and the Buy button are there from the start.
 */
const LAMP_OFF = `try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("nv-lit")&&!location.hash){sessionStorage.setItem("nv-lit","1");document.documentElement.dataset.lamp="off"}}catch{}`;
const LAMP_ON = `(()=>{const d=document.documentElement;if(d.dataset.lamp!=="off")return;const on=()=>{d.dataset.lamp="on"};if(scrollY>40)return on();const p=[...document.querySelectorAll('[data-testid="dive"] img')].slice(0,3).map(i=>i.decode().catch(()=>{}));Promise.race([Promise.all(p),new Promise(r=>setTimeout(r,1400))]).then(()=>setTimeout(on,120))})()`;

export default function Home() {
  return (
    <main id="main" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLdScript() }} />
      <script dangerouslySetInnerHTML={{ __html: LAMP_OFF }} />
      <ProductShowcase questions={<Questions />} phoneCode={<PhoneCode path="/?from=code#size-guide" />} />
      <script dangerouslySetInnerHTML={{ __html: LAMP_ON }} />
    </main>
  );
}
