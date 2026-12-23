import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BagProvider } from "@/components/BagProvider";
import BagChrome from "@/components/BagChrome";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { HERO_IMAGE_SIZES, heroPosterSrcSet } from "@/lib/artworks";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteUrl } from "@/lib/site";
import "./globals.css";

const manrope = localFont({
  src: "../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--sans",
  adjustFontFallback: "Arial",
  display: "swap",
});

const bodoni = localFont({
  src: [
    { path: "../../node_modules/@fontsource/bodoni-moda/files/bodoni-moda-latin-400-normal.woff2", style: "normal" },
    { path: "../../node_modules/@fontsource/bodoni-moda/files/bodoni-moda-latin-400-italic.woff2", style: "italic" },
  ],
  weight: "400",
  variable: "--serif",
  adjustFontFallback: "Times New Roman",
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
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/v5/og.jpg",
        width: 1200,
        height: 630,
        alt: "Millionaire Loading framed print from Noir Vault",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/v5/og.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050507",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html data-scroll-behavior="smooth" className={`${manrope.variable} ${bodoni.variable}`} lang="en-GB">
      <body>
        <link
          rel="preload"
          as="image"
          type="image/webp"
          imageSrcSet={heroPosterSrcSet()}
          imageSizes={HERO_IMAGE_SIZES}
          fetchPriority="high"
        />
        <BagProvider>
          <div className="app-shell">
            <SiteHeader />
            {children}
            <SiteFooter />
            <BagChrome />
          </div>
        </BagProvider>
      </body>
    </html>
  );
}
