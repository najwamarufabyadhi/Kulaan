"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCcw, Home } from "lucide-react";

export default function EmployeeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Employee route error:", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 p-7 max-w-sm w-full text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-slate-900">
            Koneksi Terganggu
          </h2>
          <p className="text-xs text-slate-500">
            Gagal memuat halaman. Pastikan internet stabil lalu coba lagi.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => reset()}
            style={{ backgroundColor: "#0b5d38" }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow-xs hover:bg-[#08482b] cursor-pointer"
          >
            <RefreshCcw className="w-3.5 h-3.5" /> Coba Lagi
          </button>
          <Link
            href="/absen"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
          >
            <Home className="w-3.5 h-3.5" /> Presensi
          </Link>
        </div>
      </div>
    </div>
  );
}
