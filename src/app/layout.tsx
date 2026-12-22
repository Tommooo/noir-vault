import localFont from "next/font/local";
import { BagProvider } from "@/components/BagProvider";
import SiteHeader from "@/components/SiteHeader";
import CartDrawer from "@/components/CartDrawer";
import "./globals.css";

const manrope = localFont({
  src: "../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--sans",
});

const bodoni = localFont({
  src: "../../node_modules/@fontsource/bodoni-moda/files/bodoni-moda-latin-400-normal.woff2",
  weight: "400",
  variable: "--serif",
});

export const metadata = {
  title: "Noir Vault — Collection 01 · six studies",
  description:
    "Six framed photographic studies in black and gold. Hand-framed in the UK. Explore scale and light in the wall studio.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`${manrope.variable} ${bodoni.variable}`} lang="en-GB">
      <body>
        <BagProvider>
          <SiteHeader />
          {children}
          <CartDrawer />
        </BagProvider>
      </body>
    </html>
  );
}
