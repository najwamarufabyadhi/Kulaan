"use client";

import { useEffect, useState, useTransition } from "react";
import { getMyMonthlySchedule } from "@/server/actions/schedules";
import {
  getMyUpcomingAssignments,
  getOtherBaristaUpcomingAssignments,
  createShiftSwapRequest,
  getMySwapRequests,
  respondShiftSwap,
} from "@/server/actions/swaps";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  Calendar as CalendarIcon,
  Clock,
  Coffee,
  Loader2,
  ArrowLeftRight,
  Send,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus,
} from "lucide-react";
import {
  format,
  addMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  isSameDay,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { formatDateShort } from "@/lib/time";

export default function EmployeeJadwalPage() {
  const [activeTab, setActiveTab] = useState<"KALENDER" | "TUKAR">("KALENDER");
  const [isPending, startTransition] = useTransition();

  // State Kalender
  const [currentDate, setCurrentDate] = useState(new Date());
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);

  // State Tukar Shift
  const [swapRequests, setSwapRequests] = useState<{ sent: any[]; received: any[] }>({
    sent: [],
    received: [],
  });
  const [myUpcoming, setMyUpcoming] = useState<any[]>([]);
  const [otherUpcoming, setOtherUpcoming] = useState<any[]>([]);
  const [loadingSwap, setLoadingSwap] = useState(false);

  // Modal Ajukan Tukar
  const [openSwapModal, setOpenSwapModal] = useState(false);
  const [selectedMyAssignId, setSelectedMyAssignId] = useState("");
  const [selectedTargetAssignId, setSelectedTargetAssignId] = useState("");
  const [selectedCoworkerId, setSelectedCoworkerId] = useState("ALL");
  const [swapReason, setSwapReason] = useState("");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  async function loadSchedule() {
    setLoadingSchedule(true);
    try {
      const data = await getMyMonthlySchedule(year, month);
      setAssignments(
        data.map((item) => ({
          ...item,
          date: new Date(item.date),
        }))
      );
    } catch {
      toast.error("Gagal memuat jadwal shift.");
    } finally {
      setLoadingSchedule(false);
    }
  }

  async function loadSwapData() {
    setLoadingSwap(true);
    try {
      const [reqs, myUp, othUp] = await Promise.all([
        getMySwapRequests(),
        getMyUpcomingAssignments(),
        getOtherBaristaUpcomingAssignments(),
      ]);
      setSwapRequests(reqs);
      setMyUpcoming(myUp);
      setOtherUpcoming(othUp);
    } catch {
      toast.error("Gagal memuat data tukar shift.");
    } finally {
      setLoadingSwap(false);
    }
  }

  useEffect(() => {
    loadSchedule();
  }, [year, month]);

  useEffect(() => {
    if (activeTab === "TUKAR") {
      loadSwapData();
    }
  }, [activeTab]);

  function handlePrevMonth() {
    setCurrentDate((prev) => addMonths(prev, -1));
  }

  function handleNextMonth() {
    setCurrentDate((prev) => addMonths(prev, 1));
  }

  function handleToday() {
    setCurrentDate(new Date());
  }

  async function handleOpenSwapModal() {
    await loadSwapData();
    setSelectedMyAssignId("");
    setSelectedTargetAssignId("");
    setSelectedCoworkerId("ALL");
    setSwapReason("");
    setOpenSwapModal(true);
  }

  const coworkers = Array.from(
    new Map(
      otherUpcoming.map((a) => [
        a.user.id,
        { id: a.user.id, name: a.user.name, position: a.user.position },
      ])
    ).values()
  );

  const filteredOtherUpcoming =
    selectedCoworkerId === "ALL"
      ? otherUpcoming
      : otherUpcoming.filter((a) => a.user.id === selectedCoworkerId);

  function handleSubmitSwap(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMyAssignId || !selectedTargetAssignId) {
      toast.error("Pilih jadwal kamu dan jadwal rekan yang ingin ditukar.");
      return;
    }

    startTransition(async () => {
      const res = await createShiftSwapRequest({
        requesterAssignmentId: selectedMyAssignId,
        targetAssignmentId: selectedTargetAssignId,
        reason: swapReason,
      });

      if (res.success) {
        toast.success("Permohonan tukar shift berhasil diajukan ke rekan barista!");
        setOpenSwapModal(false);
        loadSwapData();
      } else {
        toast.error(res.error || "Gagal mengajukan tukar shift.");
      }
    });
  }

  function handleRespondSwap(requestId: string, response: "ACCEPTED" | "DECLINED") {
    startTransition(async () => {
      const res = await respondShiftSwap(requestId, response);
      if (res.success) {
        if (response === "ACCEPTED") {
          toast.success("Permohonan disetujui! Menunggu konfirmasi persetujuan admin.");
        } else {
          toast.info("Permohonan tukar shift ditolak.");
        }
        loadSwapData();
        loadSchedule();
      } else {
        toast.error(res.error || "Gagal merespon.");
      }
    });
  }

  // Generate grid hari
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const pendingIncomingCount = swapRequests.received.filter((r) => r.targetStatus === "PENDING").length;

  return (
    <div className="space-y-4 pb-4">
      {/* 1. Header Tab Menu (Kalender Shift & Tukar Shift) */}
      <div className="bg-white p-2 sm:p-2.5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex items-center gap-1.5">
        <button
          onClick={() => setActiveTab("KALENDER")}
          style={activeTab === "KALENDER" ? { backgroundColor: "#0b5d38", color: "#ffffff" } : {}}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === "KALENDER" ? "shadow-xs" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarIcon className="w-4 h-4" />
          <span>Kalender Shift</span>
        </button>

        <button
          onClick={() => setActiveTab("TUKAR")}
          style={activeTab === "TUKAR" ? { backgroundColor: "#0b5d38", color: "#ffffff" } : {}}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer relative ${
            activeTab === "TUKAR" ? "shadow-xs" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Tukar Shift</span>
          {pendingIncomingCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-black animate-pulse">
              {pendingIncomingCount}
            </span>
          )}
        </button>
      </div>

      {/* 2. Konten Tab 1: Kalender Shift */}
      {activeTab === "KALENDER" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Jadwal Shift Saya
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                Kalender penugasan shift bulanan &amp; jam operasional kedai
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1 shadow-2xs self-start sm:self-auto">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer"
                onClick={handlePrevMonth}
                title="Bulan Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs font-bold px-3 h-8 rounded-lg text-slate-800 cursor-pointer"
                onClick={handleToday}
              >
                Bulan Ini
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer"
                onClick={handleNextMonth}
                title="Bulan Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-800 bg-white px-5 py-3 rounded-2xl border border-slate-200 shadow-2xs">
            <CalendarIcon className="w-4 h-4 text-[#0b5d38]" />
            <span>{format(currentDate, "MMMM yyyy", { locale: localeId })}</span>
          </div>

          {loadingSchedule ? (
            <div className="flex flex-col items-center justify-center p-16 space-y-3 bg-white rounded-2xl border border-slate-200">
              <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
              <p className="text-xs font-semibold text-slate-400">Memuat kalender shift...</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-bold text-slate-600 py-3">
                <div>Sen</div>
                <div>Sel</div>
                <div>Rab</div>
                <div>Kam</div>
                <div>Jum</div>
                <div>Sab</div>
                <div>Min</div>
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 text-xs">
                {days.map((day) => {
                  const inMonth = isSameMonth(day, currentDate);
                  const todayFlag = isToday(day);
                  const dayAssignments = assignments.filter((a) =>
                    isSameDay(a.date, day)
                  );

                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[78px] sm:min-h-[90px] p-1.5 flex flex-col justify-between transition-colors ${
                        !inMonth
                          ? "bg-slate-50/50 text-slate-300"
                          : todayFlag
                          ? "bg-emerald-50/60"
                          : "bg-white"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span
                          style={todayFlag ? { backgroundColor: "#0b5d38" } : {}}
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] ${
                            todayFlag
                              ? "text-white font-bold shadow-xs"
                              : inMonth
                              ? "font-semibold text-slate-700"
                              : "text-slate-300"
                          }`}
                        >
                          {format(day, "d")}
                        </span>
                      </div>

                      <div className="space-y-1 mt-1">
                        {dayAssignments.map((a) => (
                          <div
                            key={a.id}
                            className="p-1 rounded-lg text-[10px] text-white leading-tight font-bold truncate shadow-2xs"
                            style={{ backgroundColor: a.shift.color }}
                            title={`${a.shift.name} (${a.shift.startTime} - ${a.shift.endTime})`}
                          >
                            <span className="block truncate">{a.shift.name}</span>
                            <span className="block text-[8px] opacity-90 truncate font-mono">
                              {a.shift.startTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-2xs">
            <div className="text-xs font-bold text-slate-800">Keterangan Shift Kerja:</div>
            <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0b5d38]" />
                <span>Shift Pagi (07:00 - 15:00)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#8B5E3C]" />
                <span>Shift Sore (15:00 - 23:00)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#2563EB]" />
                <span>Shift Middle (Standby)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Konten Tab 2: Tukar Shift */}
      {activeTab === "TUKAR" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Tukar Shift Barista
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                Ajukan pertukaran jadwal kerja antar rekan barista &amp; tunggu approval admin
              </p>
            </div>

            <Button
              onClick={handleOpenSwapModal}
              style={{ backgroundColor: "#0b5d38" }}
              className="text-white rounded-xl text-xs font-bold h-10 px-4 gap-1.5 shadow-xs hover:bg-[#08482b] self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Ajukan Tukar Shift
            </Button>
          </div>

          {/* Permintaan Masuk (Incoming) */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider px-1 flex items-center gap-1.5">
              <span>Permintaan Masuk dari Rekan</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                {swapRequests.received.length}
              </span>
            </h3>

            {swapRequests.received.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
                Tidak ada permintaan tukar shift dari rekan barista saat ini.
              </div>
            ) : (
              swapRequests.received.map((req) => (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {req.requester.name} ({req.requester.position || "Barista"})
                      </p>
                      <p className="text-[11px] text-slate-500 italic mt-0.5">
                        &ldquo;{req.reason}&rdquo;
                      </p>
                    </div>

                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        req.targetStatus === "PENDING"
                          ? "bg-amber-100 text-amber-800"
                          : req.targetStatus === "ACCEPTED"
                          ? req.adminStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-blue-100 text-blue-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {req.targetStatus === "PENDING"
                        ? "Menunggu Responmu"
                        : req.targetStatus === "ACCEPTED"
                        ? req.adminStatus === "APPROVED"
                          ? "Disetujui Admin"
                          : "Menunggu Approval Admin"
                        : "Ditolak"}
                    </span>
                  </div>

                  {/* Detail Penukaran */}
                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl text-xs border border-slate-200/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">
                        Jadwal Rekan:
                      </span>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.requesterAssignment.date)}
                      </p>
                      <p className="text-[11px] text-slate-600 font-semibold">
                        {req.requesterAssignment.shift.name} ({req.requesterAssignment.shift.startTime})
                      </p>
                    </div>

                    <div className="border-l border-slate-200 pl-2">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">
                        Jadwal Milikmu:
                      </span>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.targetAssignment.date)}
                      </p>
                      <p className="text-[11px] text-slate-600 font-semibold">
                        {req.targetAssignment.shift.name} ({req.targetAssignment.shift.startTime})
                      </p>
                    </div>
                  </div>

                  {req.targetStatus === "PENDING" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleRespondSwap(req.id, "ACCEPTED")}
                        disabled={isPending}
                        style={{ backgroundColor: "#0b5d38" }}
                        className="flex-1 h-9 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs hover:bg-[#08482b] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Setuju Tukar
                      </button>
                      <button
                        onClick={() => handleRespondSwap(req.id, "DECLINED")}
                        disabled={isPending}
                        className="flex-1 h-9 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tolak
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Permintaan Terkirim (Outgoing) */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider px-1 flex items-center gap-1.5">
              <span>Pengajuan Saya yang Sedang Berjalan</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                {swapRequests.sent.length}
              </span>
            </h3>

            {swapRequests.sent.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
                Belum ada pengajuan tukar shift yang kamu kirimkan.
              </div>
            ) : (
              swapRequests.sent.map((req) => (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Ditujukan ke: {req.targetUser.name}
                      </p>
                      <p className="text-[11px] text-slate-500 italic mt-0.5">
                        Alasan: &ldquo;{req.reason}&rdquo;
                      </p>
                    </div>

                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        req.targetStatus === "PENDING"
                          ? "bg-amber-100 text-amber-800"
                          : req.targetStatus === "ACCEPTED"
                          ? req.adminStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-blue-100 text-blue-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {req.targetStatus === "PENDING"
                        ? "Menunggu Respon Rekan"
                        : req.targetStatus === "ACCEPTED"
                        ? req.adminStatus === "APPROVED"
                          ? "Disetujui Admin"
                          : "Menunggu Approval Admin"
                        : "Ditolak Rekan"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-xl text-xs border border-slate-200/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">
                        Jadwal Kamu:
                      </span>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.requesterAssignment.date)}
                      </p>
                      <p className="text-[11px] text-slate-600 font-semibold">
                        {req.requesterAssignment.shift.name} ({req.requesterAssignment.shift.startTime})
                      </p>
                    </div>

                    <div className="border-l border-slate-200 pl-2">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">
                        Ditukar Dengan:
                      </span>
                      <p className="font-extrabold text-slate-900 mt-0.5">
                        {formatDateShort(req.targetAssignment.date)}
                      </p>
                      <p className="text-[11px] text-slate-600 font-semibold">
                        {req.targetAssignment.shift.name} ({req.targetAssignment.shift.startTime})
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. Modal Formulir Ajukan Tukar Shift (Visual Card Picker + Filter Rekan) */}
      <Dialog open={openSwapModal} onOpenChange={setOpenSwapModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2 tracking-tight">
              <ArrowLeftRight className="w-5 h-5 text-[#0b5d38]" />
              Formulir Tukar Shift
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitSwap} className="space-y-4 pt-2">
            {/* 1. Pilih Jadwal Saya (Visual Cards) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                1. Pilih Jadwal Shift Kamu yang Ditukar:
              </Label>
              {myUpcoming.length === 0 ? (
                <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-xl border-0">
                  Kamu tidak memiliki jadwal shift mendatang yang aktif untuk ditukar.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {myUpcoming.map((a) => {
                    const isSelected = selectedMyAssignId === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelectedMyAssignId(a.id)}
                        style={{
                          backgroundColor: isSelected ? "#0b5d38" : "#f8fafc",
                          color: isSelected ? "#ffffff" : "#0f172a",
                          border: "none",
                        }}
                        className={`p-3 rounded-xl text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected ? "shadow-md" : "hover:bg-slate-100"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: isSelected ? "#ffffff" : a.shift.color,
                              }}
                            />
                            <span className="text-xs font-extrabold truncate">
                              {format(new Date(a.date), "EEE, d MMM", { locale: localeId })}
                            </span>
                          </div>
                          <p
                            style={{
                              color: isSelected ? "rgba(255,255,255,0.85)" : "#64748b",
                            }}
                            className="text-[11px] font-mono mt-0.5 truncate"
                          >
                            {a.shift.name} • {a.shift.startTime}–{a.shift.endTime}
                          </p>
                        </div>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Pilih Jadwal Rekan (Chip Filter Nama + Visual Cards) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                2. Pilih Jadwal Rekan yang Ingin Diambil:
              </Label>

              {otherUpcoming.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border-0">
                  Tidak ada jadwal rekan barista lain yang tersedia.
                </p>
              ) : (
                <>
                  {/* Chip Filter Nama Rekan */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCoworkerId("ALL")}
                      style={{
                        backgroundColor: selectedCoworkerId === "ALL" ? "#0b5d38" : "#f1f5f9",
                        color: selectedCoworkerId === "ALL" ? "#ffffff" : "#475569",
                      }}
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer"
                    >
                      Semua Rekan
                    </button>
                    {coworkers.map((c) => {
                      const active = selectedCoworkerId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCoworkerId(c.id)}
                          style={{
                            backgroundColor: active ? "#0b5d38" : "#f1f5f9",
                            color: active ? "#ffffff" : "#475569",
                          }}
                          className="px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer"
                        >
                          {c.name.split(" ")[0]}
                        </button>
                      );
                    })}
                  </div>

                  {/* Daftar Kartu Jadwal Rekan */}
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {filteredOtherUpcoming.map((a) => {
                      const isSelected = selectedTargetAssignId === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedTargetAssignId(a.id)}
                          style={{
                            backgroundColor: isSelected ? "#0b5d38" : "#f8fafc",
                            color: isSelected ? "#ffffff" : "#0f172a",
                            border: "none",
                          }}
                          className={`w-full p-3 rounded-xl text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isSelected ? "shadow-md" : "hover:bg-slate-100"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: isSelected ? "#ffffff" : a.shift.color,
                                }}
                              />
                              <span className="text-xs font-extrabold truncate">
                                {format(new Date(a.date), "EEEE, d MMM", { locale: localeId })}
                              </span>
                            </div>
                            <p
                              style={{
                                color: isSelected ? "rgba(255,255,255,0.85)" : "#64748b",
                              }}
                              className="text-[11px] font-mono mt-0.5"
                            >
                              {a.shift.name} ({a.shift.startTime}–{a.shift.endTime})
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-right">
                            <div>
                              <p className="text-xs font-bold leading-tight">
                                {a.user.name}
                              </p>
                              <p
                                style={{
                                  color: isSelected ? "rgba(255,255,255,0.8)" : "#94a3b8",
                                }}
                                className="text-[10px] font-medium"
                              >
                                {a.user.position || "Barista"}
                              </p>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Alasan */}
            <div className="space-y-1.5">
              <Label htmlFor="swapReason" className="text-xs font-bold text-slate-700">
                3. Alasan Pertukaran Shift:
              </Label>
              <textarea
                id="swapReason"
                rows={2}
                required
                placeholder="Contoh: Ada ujian kampus hari Jumat pagi, ingin tukar ke Sabtu sore..."
                value={swapReason}
                onChange={(e) => setSwapReason(e.target.value)}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full p-3 text-xs sm:text-sm rounded-xl text-white placeholder:text-white/60 focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOpenSwapModal(false)}
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending || myUpcoming.length === 0 || otherUpcoming.length === 0}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Kirim Pengajuan
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
