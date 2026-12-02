"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coffee, Calendar, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/absen", label: "Presensi", icon: Coffee, exact: true },
  { href: "/jadwal", label: "Jadwal Shift", icon: Calendar },
  { href: "/absen/riwayat", label: "Riwayat", icon: Clock },
  { href: "/profil", label: "Profil", icon: User },
];

export default function EmployeeBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 z-30 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-around h-16 max-w-md md:max-w-xl mx-auto px-4">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 flex-1 py-1.5 transition-all select-none group relative",
                isActive
                  ? "text-[#0b5d38] font-bold"
                  : "text-slate-400 hover:text-slate-700 font-medium"
              )}
            >
              {/* Active top pill indicator */}
              {isActive && (
                <span
                  style={{ backgroundColor: "#0b5d38" }}
                  className="absolute -top-1 w-8 h-1 rounded-full shadow-xs"
                />
              )}

              <div
                style={isActive ? { backgroundColor: "#e6f4ed" } : {}}
                className={cn(
                  "p-1.5 rounded-xl transition-all duration-150",
                  isActive
                    ? "text-[#0b5d38] scale-105"
                    : "group-hover:bg-slate-100 text-slate-500"
                )}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 transition-transform",
                    isActive ? "stroke-[2.5]" : "stroke-2"
                  )}
                />
              </div>
              <span className="text-[11px] leading-tight tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
