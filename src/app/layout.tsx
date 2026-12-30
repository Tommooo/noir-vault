import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BagProvider } from "@/components/BagProvider";
import BagChrome from "@/components/BagChrome";
import Counters from "@/components/Counters";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, isSearchIndexable, siteUrl } from "@/lib/site";
import "./globals.css";

const mona = localFont({
  src: "../../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
  variable: "--sans",
  adjustFontFallback: "Arial",
  display: "swap",
});

/** Someone who has watched the whole film gets a shorter one next time. Set before anything is drawn, so nothing jumps. */
const SEEN = `try{if(localStorage.getItem("nv-seen"))document.documentElement.dataset.seen=""}catch{}`;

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
        url: "/images/liquid/og.jpg",
        width: 1200,
        height: 630,
        alt: "Liquid Assets framed print from Noir Vault",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/liquid/og.jpg"],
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
    // The script below adds to this tag before React sees it.
    <html className={mona.variable} lang="en-GB" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: SEEN }} />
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
