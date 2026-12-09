import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Profile and Organizations became tabs of Settings.
  async redirects() {
    return [
      { source: "/profile", destination: "/settings", permanent: false },
      { source: "/organizations", destination: "/settings#team", permanent: false },
    ];
  },
};

export default nextConfig;
