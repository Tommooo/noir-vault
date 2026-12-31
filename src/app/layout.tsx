import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BagProvider } from "@/components/BagProvider";
import BagChrome from "@/components/BagChrome";
import Counters from "@/components/Counters";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, isSearchIndexable, siteUrl } from "@/lib/site";
import "./globals.css";

/** Mona Sans, cut down to the weights and letters used here by scripts/build-font.py. */
const text = localFont({
  src: "../fonts/vault-sans.woff2",
  weight: "400 900",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
  variable: "--sans",
  adjustFontFallback: "Arial",
  display: "swap",
});

/** Bodoni Moda at its fattest, the poster's own lettering, cut down by the same script. */
const note = localFont({ src: "../fonts/vault-note.woff2", weight: "900", variable: "--note", adjustFontFallback: "Times New Roman", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined },
  robots: isSearchIndexable() ? undefined : { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/print/og.jpg",
        width: 1200,
        height: 630,
        alt: "Nice Try, a banknote portrait behind cracked glass, framed on a concrete wall over a black sofa",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/print/og.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`${text.variable} ${note.variable}`} lang="en-GB">
      <body>
        <BagProvider>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <div className="app-shell">
            <SiteHeader />
            {children}
            <SiteFooter />
            <BagChrome />
            <Counters />
          </div>
        </BagProvider>
      </body>
    </html>
  );
}
