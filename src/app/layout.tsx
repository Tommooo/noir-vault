import localFont from "next/font/local";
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
import "lenis/dist/lenis.css";
import "./globals.css";
export const metadata = {
  title: "NOIR VAULT — Framed editions",
  description:
    "Six photographic studies in black and gold. Explore scale and light in the wall studio.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html className={manrope.variable + " " + bodoni.variable} lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
