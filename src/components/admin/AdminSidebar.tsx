"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Users,
  FileText,
  Clock,
  Calendar,
  AlertTriangle,
  Settings,
  Wallet,
  ArrowLeft,
  LogOut,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

// Menu navigasi yang disesuaikan persis dengan gambar referensi & fungsi sistem
const navItems = [
  {
    href: "/admin",
    label: "Dashboard",
    icon: Home,
    iconColor: "text-amber-500",
    activeColor: "text-[#0b5d38]",
    exact: true,
  },
  {
    href: "/admin/karyawan",
    label: "Data Pegawai",
    icon: Users,
    iconColor: "text-purple-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/absensi",
    label: "Laporan",
    icon: FileText,
    iconColor: "text-emerald-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/rekap",
    label: "Rekap & Payroll",
    icon: Wallet,
    iconColor: "text-lime-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/shift",
    label: "Shift",
    icon: Clock,
    iconColor: "text-amber-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/jadwal",
    label: "Override Jadwal Shift",
    icon: Calendar,
    iconColor: "text-teal-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/darurat",
    label: "Panggilan Standby",
    icon: AlertTriangle,
    iconColor: "text-orange-300",
    activeColor: "text-[#0b5d38]",
  },
  {
    href: "/admin/pengaturan",
    label: "Pengaturan Kedai",
    icon: Settings,
    iconColor: "text-slate-300",
    activeColor: "text-[#0b5d38]",
  },
];

interface AdminSidebarProps {
  user: { name?: string | null; email: string };
  badges?: { swaps: number; employees: number };
  isOpen?: boolean;
  onClose?: () => void;
}

export default function AdminSidebar({
  user,
  badges = { swaps: 0, employees: 0 },
  isOpen,
  onClose,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Overlay background for mobile */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden backdrop-blur-xs"
        />
      )}

      {/* Sidebar Container (Sticky di Desktop lg+, Slide-over Drawer di Layar Kecil / Minimized) */}
      <aside
        style={{ backgroundColor: "#0b5d38" }}
        className={cn(
          "fixed left-0 top-14 h-[calc(100vh-3.5rem)] w-64 text-white flex flex-col z-40 transition-transform duration-200 ease-in-out shadow-xl border-r border-[#08482b] overflow-y-auto",
          "lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:w-56 xl:w-64 lg:translate-x-0 lg:shrink-0 lg:shadow-none lg:z-20",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand Header / Logo Tanpa Tulisan Kulaan */}
        <div className="pt-6 pb-6 px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo-icon-white.png"
              alt="Logo Kedai Kopi"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-white font-extrabold text-2xl tracking-tight leading-none">
                kulaan
              </span>
              <span className="text-emerald-200/80 text-[10px] font-semibold tracking-wider uppercase mt-0.5">
                Absensi & Shift
              </span>
            </div>
          </div>
        </div>

        {/* Menu Navigasi Sesuai Label & Urutan Gambar Referensi */}
        <nav className="flex-1 px-0 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <div key={item.href} className="pr-4 pl-0">
                <Link
                  href={item.href}
                  onClick={onClose}
                  style={
                    isActive
                      ? {
                          backgroundColor: "#ffffff",
                          color: "#0b5d38",
                          borderTopRightRadius: "9999px",
                          borderBottomRightRadius: "9999px",
                          boxShadow: "0 2px 4px rgba(0, 0, 0, 0.08)",
                        }
                      : {}
                  }
                  className={cn(
                    "flex items-center gap-3 px-6 py-2.5 text-xs sm:text-sm font-semibold transition-all select-none",
                    isActive
                      ? "bg-white text-[#0b5d38] font-bold rounded-r-full shadow-md"
                      : "text-white/90 hover:text-white hover:bg-white/10 rounded-r-full"
                  )}
                >
                  <item.icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      isActive ? item.activeColor : item.iconColor
                    )}
                  />
                  <span className="truncate flex-1">{item.label}</span>
                  {item.href === "/admin/jadwal" && badges.swaps > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-rose-500 text-white shadow-2xs shrink-0">
                      {badges.swaps}
                    </span>
                  )}
                  {item.href === "/admin/karyawan" && badges.employees > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-amber-400 text-slate-950 shadow-2xs shrink-0">
                      {badges.employees}
                    </span>
                  )}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Tombol Logout Sesuai Gambar Referensi (Pill Button [ ← Logout ] di Bawah) */}
        <div className="p-6 pt-3 pb-8">
          <button
            onClick={handleLogout}
            style={{
              borderColor: "rgba(255, 255, 255, 0.35)",
              backgroundColor: "rgba(0, 0, 0, 0.12)",
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl border hover:bg-red-600/90 hover:border-red-600 text-white text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
