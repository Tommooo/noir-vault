import type { NextConfig } from "next";
import { CANONICAL_SITE_URL, OLD_SITE_URL } from "./src/lib/site";

/**
 * Once NEXT_PUBLIC_SITE_URL is the shop's own domain, every old address sends people there.
 * The /api addresses stay put: the health check and Stripe's messages must not be bounced.
 */
const OLD_HOSTS = [new URL(OLD_SITE_URL).hostname, "noir-vault-preview.onrender.com"];
const moveToDomain =
  CANONICAL_SITE_URL === OLD_SITE_URL
    ? []
    : OLD_HOSTS.map((value) => ({
        source: "/:path((?!api/).*)",
        has: [{ type: "host" as const, value }],
        destination: `${CANONICAL_SITE_URL}/:path`,
        permanent: true,
      }));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["stripe"],
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      ...moveToDomain,
      { source: "/editions", destination: "/", permanent: true },
      { source: "/editions/:path*", destination: "/", permanent: true },
      { source: "/delivery", destination: "/shipping", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // iPhones only open the wall view when the file is labelled as what it is.
      {
        source: "/wall/:file*.usdz",
        headers: [
          { key: "Content-Type", value: "model/vnd.usdz+zip" },
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/wall/:file*.glb",
        headers: [
          { key: "Content-Type", value: "model/gltf-binary" },
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/downloads/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/og.jpg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
};

export default nextConfig;
