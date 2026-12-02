"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getMonthlyPayrollRecap,
  updateEmployeePayrollRates,
  type EmployeePayrollRow,
  type MonthlyPayrollResult,
} from "@/server/actions/payroll";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Wallet,
  CalendarDays,
  Clock,
  AlertTriangle,
  Download,
  SlidersHorizontal,
  Loader2,
  CheckCircle2,
  PhoneCall,
} from "lucide-react";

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

export default function AdminRekapPayrollPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData] = useState<MonthlyPayrollResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Modal atur tarif karyawan
  const [editingRow, setEditingRow] = useState<EmployeePayrollRow | null>(null);
  const [rateForm, setRateForm] = useState({
    shiftRate: 100000,
    standbyBonus: 50000,
    latePenaltyPerMin: 0,
  });

  async function loadRecap(targetYear = year, targetMonth = month) {
    setLoading(true);
    try {
      const res = await getMonthlyPayrollRecap(targetYear, targetMonth);
      setData(res);
    } catch {
      toast.error("Gagal memuat rekap bulanan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecap(year, month);
  }, [year, month]);

  function handleOpenRateModal(row: EmployeePayrollRow) {
    setEditingRow(row);
    setRateForm({
      shiftRate: row.shiftRate,
      standbyBonus: row.standbyBonus,
      latePenaltyPerMin: row.latePenaltyPerMin,
    });
  }

  function handleSaveRates(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRow) return;

    startTransition(async () => {
      try {
        await updateEmployeePayrollRates(editingRow.userId, rateForm);
        toast.success(`Tarif payroll ${editingRow.name} diperbarui.`);
        setEditingRow(null);
        loadRecap(year, month);
      } catch {
        toast.error("Gagal menyimpan tarif payroll.");
      }
    });
  }

  function handleExportCsv() {
    if (!data || data.rows.length === 0) {
      toast.error("Tidak ada data untuk diekspor.");
      return;
    }

    const headers = [
      "Nama Karyawan",
      "Posisi",
      "Status Akun",
      "Jadwal Reguler",
      "Total Shift Hadir",
      "Tepat Waktu",
      "Telat",
      "Total Menit Telat",
      "Total Jam Kerja",
      "Izin",
      "Sakit",
      "Darurat Digantikan",
      "Alpha / Belum Absen",
      "Standby Terpenuhi",
      "Tarif per Shift (Rp)",
      "Gaji Pokok Shift (Rp)",
      "Bonus Standby (Rp)",
      "Potongan Telat (Rp)",
      "Estimasi Total Gaji (Rp)",
    ];

    const csvRows = data.rows.map((r) => [
      `"${r.name}"`,
      `"${r.position || "-"}"`,
      r.status,
      r.totalScheduled,
      r.totalAttended,
      r.onTimeCount,
      r.lateCount,
      r.totalLateMinutes,
      (r.totalWorkedMinutes / 60).toFixed(1),
      r.permitCount,
      r.sickCount,
      r.emergencyCount,
      r.absentCount,
      r.standbyFulfilled,
      r.shiftRate,
      r.basePay,
      r.bonusPay,
      r.lateDeduction,
      r.estimatedTotal,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.join(","), ...csvRows.map((row) => row.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rekap-payroll-${MONTH_NAMES[month - 1].toLowerCase()}-${year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Rekap CSV berhasil diunduh.");
  }

  const yearOptions = Array.from({ length: 4 }, (_, i) => now.getFullYear() - 1 + i);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Rekap Bulanan & Payroll
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D]">
              {MONTH_NAMES[month - 1]} {year}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Ringkasan kehadiran per barista, total jam kerja, bonus standby, dan estimasi gaji bulanan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0b5d38]"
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
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0b5d38]"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Button
            onClick={handleExportCsv}
            style={{ backgroundColor: "#0b5d38" }}
            className="hover:bg-[#08482b] text-white gap-2 rounded-xl px-4 h-10 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export CSV Rekap
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Estimasi Total Payroll
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#0b5d38] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
            {formatRupiah(data?.summary.totalEstimatedPayroll ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Untuk {data?.summary.totalEmployees ?? 0} karyawan aktif/terdaftar
          </p>
        </Card>

        <Card className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Shift Hadir
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
            {data?.summary.totalShiftsAttended ?? 0} Shift
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Termasuk tepat waktu & terlambat
          </p>
        </Card>

        <Card className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Akumulasi Jam Kerja
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
            {data?.summary.totalWorkedHours ?? 0} Jam
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Total durasi clock-in hingga clock-out
          </p>
        </Card>

        <Card className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Telat & Standby Darurat
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
            {data?.summary.totalLateMinutes ?? 0} mnt
          </p>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <PhoneCall className="w-3 h-3 text-emerald-600" />
            {data?.summary.totalStandbyFulfilled ?? 0} panggilan standby terpenuhi
          </p>
        </Card>
      </div>

      {/* Tabel Rekap Per Karyawan */}
      <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CalendarDays className="w-4 h-4 text-[#0b5d38]" />
            Rincian Kehadiran & Estimasi Gaji Karyawan
          </div>
          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
            {data?.rows.length ?? 0} Karyawan
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
            <p className="text-xs text-slate-500 font-medium">
              Menghitung rekap bulanan...
            </p>
          </div>
        ) : !data || data.rows.length === 0 ? (
          <div className="p-16 text-center text-slate-400 text-sm">
            Belum ada data karyawan untuk periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[960px]">
              <thead
                style={{ backgroundColor: "#0b5d38" }}
                className="text-white text-xs font-bold uppercase tracking-wider"
              >
                <tr>
                  <th className="py-3.5 px-4">Karyawan</th>
                  <th className="py-3.5 px-3 text-center">Hadir / Jadwal</th>
                  <th className="py-3.5 px-3 text-center">On-Time / Telat</th>
                  <th className="py-3.5 px-3 text-center">Izin / Sakit / Alpha</th>
                  <th className="py-3.5 px-3 text-center">Jam Kerja</th>
                  <th className="py-3.5 px-3 text-center">Standby</th>
                  <th className="py-3.5 px-4 text-right">Estimasi Gaji</th>
                  <th className="py-3.5 px-4 text-center">Tarif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((row) => {
                  const hours = (row.totalWorkedMinutes / 60).toFixed(1);
                  return (
                    <tr
                      key={row.userId}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[11px] text-slate-400 font-medium">
                          {row.position || "Barista"}
                          {row.status === "INACTIVE" && " • Nonaktif"}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span className="font-extrabold text-slate-900">
                          {row.totalAttended}
                        </span>
                        <span className="text-slate-400 text-xs">
                          {" "}
                          / {row.totalScheduled}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                            {row.onTimeCount}
                          </span>
                          <span className="text-slate-300">/</span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              row.lateCount > 0
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {row.lateCount} ({row.totalLateMinutes}m)
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <div className="text-xs font-medium text-slate-600 space-x-1.5">
                          <span>I:{row.permitCount}</span>
                          <span>•</span>
                          <span>S:{row.sickCount}</span>
                          <span>•</span>
                          <span
                            className={
                              row.absentCount > 0 ? "text-rose-600 font-bold" : ""
                            }
                          >
                            A:{row.absentCount}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono font-semibold text-slate-700">
                        {hours} jam
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        {row.standbyFulfilled > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0b5d38] font-bold text-[11px]">
                            {row.standbyFulfilled}x
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="font-extrabold text-slate-900">
                          {formatRupiah(row.estimatedTotal)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {formatRupiah(row.shiftRate)}/shift
                          {row.lateDeduction > 0 &&
                            ` • -${formatRupiah(row.lateDeduction)}`}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenRateModal(row)}
                          className="h-8 px-2.5 rounded-xl text-xs font-semibold border-slate-200 text-slate-700 hover:text-[#0b5d38] hover:border-[#0b5d38] gap-1 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Atur
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Atur Tarif Payroll (Solid White + Green Inputs tanpa Border Hitam) */}
      <Dialog
        open={!!editingRow}
        onOpenChange={(open) => !open && setEditingRow(null)}
      >
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Tarif Payroll: {editingRow?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveRates} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="shiftRate" className="text-xs font-bold text-slate-700">
                Tarif per Shift Hadir (Rp)
              </Label>
              <input
                id="shiftRate"
                type="number"
                min={0}
                step={5000}
                value={rateForm.shiftRate}
                onChange={(e) =>
                  setRateForm({ ...rateForm, shiftRate: Number(e.target.value) })
                }
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="standbyBonus" className="text-xs font-bold text-slate-700">
                Bonus per Panggilan Standby Darurat (Rp)
              </Label>
              <input
                id="standbyBonus"
                type="number"
                min={0}
                step={5000}
                value={rateForm.standbyBonus}
                onChange={(e) =>
                  setRateForm({
                    ...rateForm,
                    standbyBonus: Number(e.target.value),
                  })
                }
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="latePenaltyPerMin"
                className="text-xs font-bold text-slate-700"
              >
                Potongan per Menit Terlambat (Rp)
              </Label>
              <input
                id="latePenaltyPerMin"
                type="number"
                min={0}
                step={500}
                value={rateForm.latePenaltyPerMin}
                onChange={(e) =>
                  setRateForm({
                    ...rateForm,
                    latePenaltyPerMin: Number(e.target.value),
                  })
                }
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                required
              />
              <p className="text-[11px] text-slate-400">
                Isi 0 jika tidak memberlakukan potongan keterlambatan.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan Tarif
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
