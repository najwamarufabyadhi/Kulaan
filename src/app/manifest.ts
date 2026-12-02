import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Absensi Kedai Kopi",
    short_name: "Absensi Kedai",
    description: "Aplikasi Absensi & Tata Kelola Shift Karyawan Kedai Kopi",
    start_url: "/absen",
    display: "standalone",
    background_color: "#F5F8F8",
    theme_color: "#2B9E93",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}

