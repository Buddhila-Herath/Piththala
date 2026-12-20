import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false, // S02: don't advertise the framework
  reactStrictMode: true,
  productionBrowserSourceMaps: false, // F03
  serverExternalPackages: ["@node-rs/argon2", "pino", "sharp"],
  // D4: the pinned common/breached password list is read at runtime; ship it with the standalone server.
  outputFileTracingIncludes: { "/**": ["./data/passwords/common-10plus.txt"] },
  images: {
    remotePatterns: process.env.R2_PUBLIC_URL ? [new URL(`${process.env.R2_PUBLIC_URL.replace(/\/$/, "")}/**`)] : [],
    dangerouslyAllowSVG: false, // P03: SVG can carry script
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "1mb" }, // B04
    // unauthorized() and forbidden() give private pages real 401/403 responses with noindex (03 A09).
    authInterrupts: true,
  },
};

export default withNextIntl(nextConfig);
