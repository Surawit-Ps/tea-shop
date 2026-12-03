import type { NextConfig } from "next";

// All API calls and images go through Next to the Go backend (same origin, no CORS).
// next.config is evaluated at build time and serialized into the standalone server, so
// BACKEND_URL must be set when running `next build` (the Dockerfile passes it as a build arg).
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone", // minimal server.js for the Docker image
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
      { source: "/static/:path*", destination: `${BACKEND_URL}/static/:path*` },
      { source: "/uploads/:path*", destination: `${BACKEND_URL}/uploads/:path*` },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
