import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com", // Za testne slike
      },
      {
        protocol: "https",
        hostname: "bgnhonfcmynmtywfmphq.supabase.co", // Tvoj Supabase projekat
      },
    ],
  },
};

export default nextConfig;
