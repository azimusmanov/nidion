import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Runs as a normal Next app on Vercel: static pages + the /api leaderboard routes.
  images: { unoptimized: true },
  // Lets phones on the same Wi-Fi load the dev server (npm run dev -- -H 0.0.0.0),
  // e.g. http://192.168.1.197:3000. Dev only; ignored in production.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
};

export default nextConfig;
