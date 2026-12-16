import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully static site -> `out/` folder. Deploys to Vercel (or anywhere) with no server.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
