import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Runs as a normal Next app on Vercel: static pages + the /api leaderboard routes.
  images: { unoptimized: true },
};

export default nextConfig;
