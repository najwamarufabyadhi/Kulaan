"use client";

import { useEffect, useState } from "react";
import { getEmployeeMonthlySummary } from "@/server/actions/attendance";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Wallet, PhoneCall } from "lucide-react";
import { formatDateShort, formatTime } from "@/lib/time";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function EmployeeRiwayatPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [history, setHistory] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await getEmployeeMonthlySummary(year, month);
        setHistory(res.history);
        setSummary(res.summary);
      } catch {
        toast.error("Gagal memuat riwayat absensi.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [year, month]);

  const yearOptions = Array.from({ length: 3 }, (_, i) => now.getFullYear() - 1 + i);

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
      </div>
    );
  }

  const onTime = summary?.onTimeCount ?? 0;
  const late = summary?.lateCount ?? 0;
  const sick = summary?.sickCount ?? 0;
  const permit = summary?.permitCount ?? 0;
  const totalHours = ((summary?.totalWorkedMinutes ?? 0) / 60).toFixed(1);

  return (
    <div className="space-y-4 pb-4">
      {/* Header Halaman Riwayat + Filter Bulan/Tahun */}
      <div className="bg-white p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs space-y-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Riwayat &amp; Performa Saya
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Rekapitulasi jam kerja, ketepatan waktu, dan estimasi pendapatan bulan ini
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="flex-1 h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0b5d38]"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0b5d38]"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Kartu Estimasi Pendapatan Pribadi Bulan Ini */}
      <div
        style={{ backgroundColor: "#0b5d38" }}
        className="rounded-2xl sm:rounded-3xl p-5 text-white shadow-md space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                Estimasi Pendapatan • {MONTH_NAMES[month - 1]} {year}
              </p>
              <p className="text-2xl font-black tracking-tight mt-0.5">
                {formatRupiah(summary?.estimatedTotal ?? 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-[11px]">
          <div>
            <span className="text-emerald-200/80 block">Gaji Shift</span>
            <span className="font-bold">{formatRupiah(summary?.basePay ?? 0)}</span>
          </div>
          <div>
            <span className="text-emerald-200/80 block flex items-center gap-1">
              <PhoneCall className="w-3 h-3" /> Standby ({summary?.standbyFulfilled ?? 0}x)
            </span>
            <span className="font-bold">+{formatRupiah(summary?.bonusPay ?? 0)}</span>
          </div>
          <div>
            <span className="text-emerald-200/80 block">Potongan Telat</span>
            <span className="font-bold">-{formatRupiah(summary?.lateDeduction ?? 0)}</span>
          </div>
        </div>
      </div>

      {/* Ringkasan 3 Metrik Kehadiran */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 text-center shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Hadir</div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1">{onTime + late}</div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">{onTime} Tepat • {late} Telat</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 text-center shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Izin / Sakit</div>
          <div className="text-2xl sm:text-3xl font-black text-purple-600 mt-1">{sick + permit}</div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">{permit} Izin • {sick} Sakit</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 text-center shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Jam</div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 font-mono">{totalHours}</div>
          <div className="text-[10px] text-slate-400 mt-0.5 font-medium">Jam Kerja {MONTH_NAMES[month - 1]}</div>
        </div>
      </div>

      {/* List Riwayat */}
      <div className="space-y-2.5 pt-1">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
          Daftar Catatan Absensi ({history.length})
        </h2>

        {history.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-xs shadow-2xs">
            Belum ada rekaman riwayat absensi di bulan {MONTH_NAMES[month - 1]} {year}.
          </div>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-2.5 shadow-2xs hover:shadow-xs transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.assignment.shift.color }}
                  />
                  <span className="font-extrabold text-xs sm:text-sm text-slate-900 font-mono">
                    {formatDateShort(item.assignment.date)}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    ({item.assignment.shift.name})
                  </span>
                </div>

                {item.status === "ON_TIME" ? (
                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold">
                    Tepat Waktu
                  </Badge>
                ) : item.status === "LATE" ? (
                  <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px] font-bold">
                    Telat {item.lateMinutes}m
                  </Badge>
                ) : item.status === "SICK" ? (
                  <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-[10px] font-bold">
                    Sakit
                  </Badge>
                ) : item.status === "PERMIT" ? (
                  <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-[10px] font-bold">
                    Izin
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    {item.status}
                  </Badge>
                )}
              </div>

              {(item.clockInAt || item.clockOutAt) && (
                <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100 font-mono">
                  <span>Masuk: {item.clockInAt ? formatTime(item.clockInAt) + " WIB" : "—"}</span>
                  <span>Pulang: {item.clockOutAt ? formatTime(item.clockOutAt) + " WIB" : "—"}</span>
                  {item.workedMinutes ? (
                    <span className="font-bold text-slate-900">
                      {(item.workedMinutes / 60).toFixed(1)} jam
                    </span>
                  ) : null}
                </div>
              )}

              {item.note && (
                <p className="text-xs text-slate-600 italic bg-slate-50 p-2 rounded-xl border border-slate-100">
                  &ldquo;{item.note}&rdquo;
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
