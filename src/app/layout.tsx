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
  weight: "400 800",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
  variable: "--sans",
  adjustFontFallback: "Arial",
  display: "swap",
});

/** The lettering on the poster, cut down to the letters the shop uses. */
const michroma = localFont({
  src: "../fonts/michroma.woff2",
  weight: "400",
  variable: "--display",
  adjustFontFallback: "Arial",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: SITE_TITLE,
    template: `%s — ${SITE_NAME}`,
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
        url: "/images/real/og.jpg",
        width: 1200,
        height: 630,
        alt: "Millionaire Loading, framed, on a dark concrete wall",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/real/og.jpg"],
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
    // The home page marks this tag before React sees it, to start with the lamp off.
    <html className={`${text.variable} ${michroma.variable} night`} lang="en-GB" suppressHydrationWarning>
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
