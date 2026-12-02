"use client";

import { useState } from "react";
import AdminSidebar from "./AdminSidebar";
import { Menu, User as UserIcon } from "lucide-react";

interface AdminLayoutClientProps {
  user: { name?: string | null; email: string };
  badges?: { swaps: number; employees: number };
  children: React.ReactNode;
}

export default function AdminLayoutClient({
  user,
  badges = { swaps: 0, employees: 0 },
  children,
}: AdminLayoutClientProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const totalNotifications = badges.swaps + badges.employees;

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#f3f4f6] flex flex-col font-sans">
      {/* Top Navbar Sesuai Referensi Gambar (Hijau Gelap #0b5d38 dengan Teks Putih) */}
      <header
        style={{ backgroundColor: "#0b5d38" }}
        className="sticky top-0 left-0 right-0 h-14 w-full text-white flex items-center justify-between px-4 sm:px-6 z-40 shadow-sm border-b border-[#08482b]"
      >
        {/* Sisi Kiri: Hamburger Menu (untuk layar < lg / minimized) + Label Dashboard Admin */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="relative p-1.5 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer lg:hidden"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
            {totalNotifications > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#0b5d38]" />
            )}
          </button>
          <span className="font-bold text-sm sm:text-base tracking-wide truncate">
            Dashboard Admin
          </span>
        </div>

        {/* Sisi Kanan: Status Admin + Avatar Lingkaran */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs sm:text-sm font-medium text-white/95 truncate max-w-[150px] sm:max-w-none">
            Admin: <strong className="font-bold">{user.name || "Administrator"}</strong>
          </span>
          <div className="w-8 h-8 rounded-full border-2 border-white/80 bg-white/20 flex items-center justify-center text-white shadow-2xs shrink-0">
            <UserIcon className="w-4 h-4" />
          </div>
        </div>
      </header>

      {/* Kontainer Bawah: Sidebar + Konten Halaman */}
      <div className="flex flex-1 min-w-0 w-full">
        {/* Sidebar Navigasi */}
        <AdminSidebar
          user={user}
          badges={badges}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Area Konten Utama (min-w-0 mencegah tabel lebar merusak layout saat window di-minimize) */}
        <main className="flex-1 min-w-0 w-full min-h-[calc(100vh-3.5rem)] p-3 sm:p-5 lg:p-6">
          <div className="max-w-7xl mx-auto w-full min-w-0">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

