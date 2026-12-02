import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Output standalone untuk Docker deployment
  output: "standalone",

  // Pastikan native packages tidak dibundle oleh Webpack/Turbopack
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "better-sqlite3",
    "@prisma/adapter-better-sqlite3",
    "@prisma/adapter-pg",
    "pg",
    "bcryptjs",
  ],

  // Izinkan domain gambar dari upload folder (selfie)
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [],
  },

  // Header keamanan
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=*, geolocation=*, microphone=()",
          },
        ],
      },
    ];
  },

  // Redirect root ke halaman login
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
