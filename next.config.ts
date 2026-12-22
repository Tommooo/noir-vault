import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["stripe"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
