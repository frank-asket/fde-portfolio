import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Produces a minimal self-contained server for the Docker image. Vercel ignores it.
  output: "standalone",
};

export default nextConfig;
