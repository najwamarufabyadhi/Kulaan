"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getWeeklySchedule,
  assignShift,
  removeShiftAssignment,
  copyPreviousWeekSchedule,
} from "@/server/actions/schedules";
import {
  getAdminShiftSwapRequests,
  reviewShiftSwap,
} from "@/server/actions/swaps";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  Loader2,
  Calendar as CalendarIcon,
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { startOfWeek, addDays, format, isToday } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { formatDateShort } from "@/lib/time";

interface Employee {
  id: string;
  name: string;
  position: string | null;
}

interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  color: string;
  type: string;
}

interface Assignment {
  id: string;
  userId: string;
  shiftId: string;
  date: Date;
  note: string | null;
  shift: Shift;
  attendance: { status: string } | null;
}

export default function AturJadwalPage() {
  const [activeTab, setActiveTab] = useState<"GRID" | "SWAPS">("GRID");
  const [currentMonday, setCurrentMonday] = useState<Date>(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // State Permohonan Tukar Shift
  const [swapRequests, setSwapRequests] = useState<any[]>([]);
  const [loadingSwaps, setLoadingSwaps] = useState(false);

  // Modal Assign
  const [openAssignModal, setOpenAssignModal] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{
    userId: string;
    userName: string;
    date: Date;
    dateStr: string;
  } | null>(null);
  const [selectedShiftId, setSelectedShiftId] = useState("");

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentMonday, i));

  async function loadSchedule() {
    setLoading(true);
    try {
      const startStr = format(currentMonday, "yyyy-MM-dd");
      const data = await getWeeklySchedule(startStr);
      setEmployees(data.employees);
      setShifts(data.shifts);
      setAssignments(
        data.assignments.map((a) => ({
          ...a,
          date: new Date(a.date),
        }))
      );
    } catch {
      toast.error("Gagal memuat jadwal mingguan.");
    } finally {
      setLoading(false);
    }
  }

  async function loadSwaps() {
    setLoadingSwaps(true);
    try {
      const data = await getAdminShiftSwapRequests();
      setSwapRequests(data);
    } catch {
      toast.error("Gagal memuat data permohonan tukar shift.");
    } finally {
      setLoadingSwaps(false);
    }
  }

  useEffect(() => {
    loadSchedule();
    loadSwaps();
  }, [currentMonday]);

  function handlePrevWeek() {
    setCurrentMonday((prev) => addDays(prev, -7));
  }

  function handleNextWeek() {
    setCurrentMonday((prev) => addDays(prev, 7));
  }

  function handleCurrentWeek() {
    setCurrentMonday(startOfWeek(new Date(), { weekStartsOn: 1 }));
  }

  function handleCellClick(emp: Employee, d: Date) {
    setSelectedCell({
      userId: emp.id,
      userName: emp.name,
      date: d,
      dateStr: format(d, "yyyy-MM-dd"),
    });
    setSelectedShiftId(shifts[0]?.id || "");
    setOpenAssignModal(true);
  }

  function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCell || !selectedShiftId) return;

    startTransition(async () => {
      const res = await assignShift({
        userId: selectedCell.userId,
        shiftId: selectedShiftId,
        dateStr: selectedCell.dateStr,
      });

      if (res.success) {
        toast.success("Jadwal shift berhasil ditugaskan.");
        setOpenAssignModal(false);
        loadSchedule();
      } else {
        toast.error(res.error || "Gagal menugaskan shift.");
      }
    });
  }

  function handleRemoveAssignment(assignmentId: string) {
    if (!confirm("Hapus penugasan shift ini?")) return;

    startTransition(async () => {
      const res = await removeShiftAssignment(assignmentId);
      if (res.success) {
        toast.success("Penugasan shift dihapus.");
        loadSchedule();
      } else {
        toast.error(res.error || "Gagal menghapus penugasan.");
      }
    });
  }

  function handleCopyPrev() {
    if (
      !confirm(
        "Salin jadwal dari minggu sebelumnya? Shift yang sudah dibuat di minggu ini tidak akan ditimpa."
      )
    ) {
      return;
    }

    startTransition(async () => {
      const targetStr = format(currentMonday, "yyyy-MM-dd");
      const res = await copyPreviousWeekSchedule(targetStr);
      if (res.success) {
        toast.success(`${res.count} penugasan shift berhasil disalin!`);
        loadSchedule();
      } else {
        toast.error(res.error || "Gagal menyalin jadwal.");
      }
    });
  }

  function handleReviewSwap(requestId: string, decision: "APPROVED" | "REJECTED") {
    startTransition(async () => {
      const res = await reviewShiftSwap(requestId, decision);
      if (res.success) {
        if (decision === "APPROVED") {
          toast.success("Pertukaran shift disetujui! Jadwal otomatis diperbarui.");
        } else {
          toast.info("Permohonan tukar shift ditolak.");
        }
        loadSwaps();
        loadSchedule();
      } else {
        toast.error(res.error || "Gagal memproses permohonan.");
      }
    });
  }

  const pendingAdminSwaps = swapRequests.filter(
    (s) => s.adminStatus === "PENDING" && s.targetStatus === "ACCEPTED"
  );

  return (
    <div className="space-y-6">
      {/* Tab Navigasi Atas: Grid Mingguan vs Persetujuan Tukar Shift */}
      <div className="bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-2">
        <button
          onClick={() => setActiveTab("GRID")}
          style={activeTab === "GRID" ? { backgroundColor: "#0b5d38", color: "#ffffff" } : {}}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === "GRID" ? "shadow-xs" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarIcon className="w-4 h-4" />
          <span>Grid Penjadwalan Mingguan</span>
        </button>

        <button
          onClick={() => setActiveTab("SWAPS")}
          style={activeTab === "SWAPS" ? { backgroundColor: "#0b5d38", color: "#ffffff" } : {}}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer relative ${
            activeTab === "SWAPS" ? "shadow-xs" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Persetujuan Tukar Shift</span>
          {pendingAdminSwaps.length > 0 && (
            <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-black animate-pulse">
              {pendingAdminSwaps.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: Grid Mingguan */}
      {activeTab === "GRID" && (
        <div className="space-y-6">
          {/* Header Kontrol Jadwal */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Override Jadwal Shift
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Grid Mingguan
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Penjadwalan mingguan sistem grid (Karyawan × 7 Hari) • Klik kolom hari untuk menugaskan shift
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyPrev}
                disabled={isPending}
                className="gap-2 rounded-xl text-xs font-semibold h-10 border-slate-200 text-slate-700 hover:text-[#0b5d38] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#0b5d38]" />
                Salin Minggu Lalu
              </Button>

              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1 shadow-2xs">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer"
                  onClick={handlePrevWeek}
                  title="Minggu sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs font-bold px-2.5 h-8 rounded-lg text-slate-800 cursor-pointer"
                  onClick={handleCurrentWeek}
                >
                  Minggu Ini
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer"
                  onClick={handleNextWeek}
                  title="Minggu berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Info Periode Minggu */}
          <div className="flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-800">
              <CalendarIcon className="w-4 h-4 text-[#0b5d38]" />
              <span>
                Periode: {format(currentMonday, "d MMMM", { locale: localeId })} –{" "}
                {format(addDays(currentMonday, 6), "d MMMM yyyy", { locale: localeId })}
              </span>
            </div>
            <div className="text-xs text-slate-400 font-medium hidden sm:block">
              Total {assignments.length} penugasan shift minggu ini
            </div>
          </div>

          {/* Grid Kalender Mingguan */}
          {loading ? (
            <div className="flex justify-center p-16">
              <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
            </div>
          ) : employees.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400 text-sm shadow-xs">
              Belum ada karyawan aktif. Tambahkan atau setujui karyawan terlebih dahulu.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm min-w-[880px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 uppercase tracking-wider font-semibold">
                      <th className="p-4 w-48 font-bold sticky left-0 bg-slate-50 z-20 border-r border-slate-200 shadow-2xs">
                        Karyawan
                      </th>
                      {weekDays.map((d) => {
                        const todayFlag = isToday(d);
                        return (
                          <th
                            key={d.toISOString()}
                            className={`p-3.5 text-center border-r border-slate-200/80 font-bold ${
                              todayFlag ? "bg-emerald-50 text-[#0b5d38]" : "text-slate-700"
                            }`}
                            style={{ width: "calc((100% - 192px) / 7)" }}
                          >
                            <div className="text-[11px] uppercase tracking-wider">
                              {format(d, "EEE", { locale: localeId })}
                            </div>
                            <div className="text-base font-extrabold mt-0.5">
                              {format(d, "d MMM")}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4 font-medium text-slate-900 border-r border-slate-200 sticky left-0 bg-white z-10 shadow-2xs">
                          <div className="font-bold text-sm text-slate-900">{emp.name}</div>
                          <div className="text-xs text-slate-400 font-medium mt-0.5">
                            {emp.position || "Staff Kedai"}
                          </div>
                        </td>

                        {weekDays.map((d) => {
                          const dateStr = format(d, "yyyy-MM-dd");
                          const cellAssignments = assignments.filter(
                            (a) =>
                              a.userId === emp.id &&
                              format(a.date, "yyyy-MM-dd") === dateStr
                          );

                          return (
                            <td
                              key={d.toISOString()}
                              className="p-2 border-r border-slate-200/70 align-top relative group min-h-[96px] h-[96px]"
                            >
                              <div className="space-y-1.5">
                                {cellAssignments.map((a) => (
                                  <div
                                    key={a.id}
                                    className="text-xs rounded-xl p-2 flex items-center justify-between text-white shadow-xs"
                                    style={{ backgroundColor: a.shift.color }}
                                  >
                                    <div className="truncate pr-1">
                                      <span className="font-bold block truncate text-[11px]">
                                        {a.shift.name}
                                      </span>
                                      <span className="text-[10px] opacity-90 block font-mono">
                                        {a.shift.startTime}–{a.shift.endTime}
                                      </span>
                                    </div>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemoveAssignment(a.id);
                                      }}
                                      className="opacity-70 hover:opacity-100 p-1 hover:bg-black/20 rounded-md transition-opacity cursor-pointer"
                                      title="Hapus shift"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>

                              <button
                                onClick={() => handleCellClick(emp, d)}
                                className="w-full mt-1.5 py-1.5 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:text-[#0b5d38] hover:border-[#0b5d38] hover:bg-emerald-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-xs font-semibold cursor-pointer"
                                title="Tugaskan shift"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Persetujuan Tukar Shift (Approval Management) */}
      {activeTab === "SWAPS" && (
        <div className="space-y-6">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Persetujuan Tukar Shift Barista
                </h2>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {pendingAdminSwaps.length} Menunggu Approval
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Tinjau permohonan pertukaran jadwal yang telah disepakati oleh kedua barista. Sekali disetujui, jadwal shift otomatis ditukar secara atomik.
              </p>
            </div>
          </div>

          {/* Daftar Permintaan yang Menunggu Approval */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider px-1">
              Menunggu Tindakan Admin ({pendingAdminSwaps.length})
            </h3>

            {pendingAdminSwaps.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-xs shadow-xs">
                Tidak ada permohonan tukar shift yang menunggu persetujuan admin saat ini.
              </div>
            ) : (
              pendingAdminSwaps.map((req) => (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {req.requester.name}
                        </span>
                        <ArrowLeftRight className="w-4 h-4 text-[#0b5d38]" />
                        <span className="text-sm font-bold text-slate-900">
                          {req.targetUser.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        <strong>Alasan:</strong> &ldquo;{req.reason}&rdquo;
                      </p>
                    </div>

                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                      Disepakati Rekan
                    </span>
                  </div>

                  {/* Grid Perbandingan Shift */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        Jadwal Semula {req.requester.name}:
                      </span>
                      <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.requesterAssignment.date)}
                      </p>
                      <p className="text-xs font-semibold text-slate-600">
                        {req.requesterAssignment.shift.name} ({req.requesterAssignment.shift.startTime} – {req.requesterAssignment.shift.endTime})
                      </p>
                    </div>

                    <div className="sm:border-l sm:border-slate-200 sm:pl-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        Jadwal Semula {req.targetUser.name}:
                      </span>
                      <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.targetAssignment.date)}
                      </p>
                      <p className="text-xs font-semibold text-slate-600">
                        {req.targetAssignment.shift.name} ({req.targetAssignment.shift.startTime} – {req.targetAssignment.shift.endTime})
                      </p>
                    </div>
                  </div>

                  {/* Tombol Approval Admin */}
                  <div className="flex justify-end gap-2.5 pt-1">
                    <Button
                      variant="outline"
                      onClick={() => handleReviewSwap(req.id, "REJECTED")}
                      disabled={isPending}
                      className="border-rose-300 text-rose-600 hover:bg-rose-50 text-xs h-10 px-4 rounded-xl font-bold cursor-pointer"
                    >
                      <XCircle className="w-4 h-4 mr-1.5" /> Tolak
                    </Button>
                    <Button
                      onClick={() => handleReviewSwap(req.id, "APPROVED")}
                      disabled={isPending}
                      style={{ backgroundColor: "#0b5d38" }}
                      className="text-white text-xs h-10 px-5 rounded-xl font-bold shadow-xs hover:bg-[#08482b] cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" /> Setujui Penukaran
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Riwayat Penukaran Sebelumnya */}
          <div className="space-y-3 pt-4">
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider px-1">
              Riwayat Pertukaran Shift Sebelumnya
            </h3>

            {swapRequests.filter((s) => s.adminStatus !== "PENDING").length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
                Belum ada riwayat pertukaran shift.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Tanggal Pengajuan</th>
                      <th className="py-3 px-4">Pihak Terlibat</th>
                      <th className="py-3 px-4">Alasan</th>
                      <th className="py-3 px-4 text-center">Status Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {swapRequests
                      .filter((s) => s.adminStatus !== "PENDING")
                      .map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 font-mono">
                            {formatDateShort(req.createdAt)}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {req.requester.name} ↔ {req.targetUser.name}
                          </td>
                          <td className="py-3 px-4 text-slate-500 italic max-w-xs truncate">
                            &ldquo;{req.reason}&rdquo;
                          </td>
                          <td className="py-3 px-4 text-center">
                            {req.adminStatus === "APPROVED" ? (
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                Disetujui
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                                Ditolak
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Assign Shift (Manual Grid) */}
      <Dialog open={openAssignModal} onOpenChange={setOpenAssignModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Tugaskan Shift
            </DialogTitle>
          </DialogHeader>

          {selectedCell && (
            <form onSubmit={handleAssignSubmit} className="space-y-4 pt-2">
              <div className="p-3.5 bg-slate-50 rounded-xl text-xs space-y-1 text-slate-700 border-0">
                <p>
                  <strong className="text-slate-900">Karyawan:</strong> {selectedCell.userName}
                </p>
                <p>
                  <strong className="text-slate-900">Hari & Tanggal:</strong>{" "}
                  {format(selectedCell.date, "EEEE, d MMMM yyyy", {
                    locale: localeId,
                  })}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Pilih Shift</label>
                <div className="grid grid-cols-1 gap-2">
                  {shifts.map((s) => {
                    const isSelected = selectedShiftId === s.id;
                    return (
                      <label
                        key={s.id}
                        style={{
                          backgroundColor: isSelected ? "#0b5d38" : "#f1f5f9",
                          color: isSelected ? "#ffffff" : "#0f172a",
                          border: "none",
                        }}
                        className={`flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all shadow-xs ${
                          isSelected ? "shadow-md" : "hover:bg-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shiftId"
                            value={s.id}
                            checked={isSelected}
                            onChange={(e) => setSelectedShiftId(e.target.value)}
                            className="w-4 h-4 text-[#0b5d38] accent-[#0b5d38]"
                          />
                          <div>
                            <p
                              style={{ color: isSelected ? "#ffffff" : "#0f172a" }}
                              className="text-xs font-bold"
                            >
                              {s.name}
                            </p>
                            <p
                              style={{ color: isSelected ? "rgba(255,255,255,0.8)" : "#64748b" }}
                              className="text-[11px] font-mono"
                            >
                              {s.startTime} – {s.endTime} WIB
                            </p>
                          </div>
                        </div>
                        <span
                          className="w-3.5 h-3.5 rounded-full shadow-2xs"
                          style={{ backgroundColor: s.color }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
                  onClick={() => setOpenAssignModal(false)}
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
                  Simpan Jadwal
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
