import type { Metadata } from "next";
import localFont from "next/font/local";
import { BagProvider } from "@/components/BagProvider";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import CartDrawer from "@/components/CartDrawer";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteUrl } from "@/lib/site";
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

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: SITE_TITLE,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "Noir Vault Collection 01 framed editions from £89",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/og.jpg"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`${manrope.variable} ${bodoni.variable}`} lang="en-GB">
      <body>
        <BagProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
          <CartDrawer />
        </BagProvider>
      </body>
    </html>
  );
}
