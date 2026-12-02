"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  getTodayEmployeeShift,
  submitClockIn,
  submitClockOut,
  submitPermit,
} from "@/server/actions/attendance";
import { respondStandby } from "@/server/actions/standby";
import { submitShiftChecklist } from "@/server/actions/checklist";
import {
  DEFAULT_OPENING_CHECKLIST,
  DEFAULT_CLOSING_CHECKLIST,
  ChecklistItem,
} from "@/lib/constants/checklist";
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
  Clock,
  MapPin,
  Camera,
  CheckCircle2,
  AlertTriangle,
  HeartPulse,
  Coffee,
  RotateCcw,
  Loader2,
  Calendar,
  ListTodo,
  ArrowLeftRight,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { formatTime, formatDateLong, formatDateShort } from "@/lib/time";

export default function AbsenPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Kamera Selfie
  const [cameraActive, setCameraActive] = useState(false);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // GPS
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsData, setGpsData] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);

  // Modal Izin/Sakit
  const [openPermitModal, setOpenPermitModal] = useState(false);
  const [permitType, setPermitType] = useState<"PERMIT" | "SICK">("SICK");
  const [permitNote, setPermitNote] = useState("");

  // SOP Checklist State
  const [openChecklistModal, setOpenChecklistModal] = useState(false);
  const [checklistType, setChecklistType] = useState<"OPENING" | "CLOSING">("OPENING");
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);

  // Live Digital Clock
  const [liveTime, setLiveTime] = useState("");
  const [liveDate, setLiveDate] = useState("");

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      setLiveTime(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setLiveDate(
        now.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      );
    }
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    try {
      const res = await getTodayEmployeeShift();
      setData(res);
    } catch (err: any) {
      toast.error(err.message || "Gagal memuat jadwal hari ini.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    return () => {
      stopCamera();
    };
  }, []);

  async function startCamera() {
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch {
      toast.error("Tidak dapat mengakses kamera. Pastikan izin kamera aktif.");
      setCameraActive(false);
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  function takePhoto() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    const w = videoRef.current.videoWidth || 480;
    const h = videoRef.current.videoHeight || 360;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, w, h);

      // Watermark anti-manipulasi (waktu WIB + koordinat GPS jika tersedia)
      const nowStr = new Date().toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const gpsText = gpsData
        ? `GPS: ${gpsData.lat.toFixed(5)}, ${gpsData.lng.toFixed(5)}`
        : "kulaan Presensi";
      const barH = Math.max(28, Math.round(h * 0.1));
      ctx.fillStyle = "rgba(11, 93, 56, 0.82)";
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.max(10, Math.round(barH * 0.42))}px sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillText(`kulaan • ${nowStr} WIB • ${gpsText}`, 10, h - barH / 2);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
      setSelfieDataUrl(dataUrl);
      stopCamera();
      toast.success("Foto selfie tersimpan!");
    }
  }

  function retakePhoto() {
    setSelfieDataUrl(null);
    startCamera();
  }

  function getGPSLocation(): Promise<{ lat: number; lng: number; accuracy: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Browser tidak mendukung GPS/Geolocation."));
        return;
      }
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsLoading(false);
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        (err) => {
          setGpsLoading(false);
          reject(new Error(`GPS gagal: ${err.message}. Pastikan GPS aktif.`));
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });
  }

  async function handleClockIn() {
    if (!data?.assignment) return;
    if (!selfieDataUrl) {
      toast.error("Wajib ambil foto selfie terlebih dahulu sebelum absen masuk!");
      startCamera();
      return;
    }

    try {
      const loc = await getGPSLocation();
      setGpsData(loc);

      startTransition(async () => {
        const res = await submitClockIn({
          assignmentId: data.assignment.id,
          lat: loc.lat,
          lng: loc.lng,
          accuracy: loc.accuracy,
          selfieDataUrl: selfieDataUrl,
        });

        if (res.success) {
          if (res.status === "LATE") {
            toast.warning(`Absen Masuk berhasil dicatat. Status: TELAT ${res.lateMinutes} menit.`);
          } else {
            toast.success("Absen Masuk berhasil! Tepat waktu.");
          }
          loadData();
        } else {
          toast.error(res.error || "Gagal melakukan absen masuk.");
        }
      });
    } catch (err: any) {
      toast.error(err.message || "Gagal mendapatkan lokasi GPS.");
    }
  }

  async function handleClockOut() {
    if (!data?.assignment?.attendance) return;

    try {
      const loc = await getGPSLocation();

      startTransition(async () => {
        const res = await submitClockOut({
          attendanceId: data.assignment.attendance.id,
          lat: loc.lat,
          lng: loc.lng,
          accuracy: loc.accuracy,
        });

        if (res.success) {
          toast.success("Absen Pulang berhasil dicatat! Terima kasih untuk hari ini.");
          loadData();
        } else {
          toast.error(res.error || "Gagal melakukan absen pulang.");
        }
      });
    } catch (err: any) {
      toast.error(err.message || "Gagal mendapatkan lokasi GPS.");
    }
  }

  function handlePermitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.assignment) return;

    startTransition(async () => {
      const res = await submitPermit({
        assignmentId: data.assignment.id,
        type: permitType,
        note: permitNote,
      });

      if (res.success) {
        toast.success(`Laporan ${permitType === "SICK" ? "Sakit" : "Izin"} berhasil dikirim.`);
        setOpenPermitModal(false);
        loadData();
      } else {
        toast.error(res.error || "Gagal mengirim laporan.");
      }
    });
  }

  function handleRespondCall(response: "ACCEPTED" | "DECLINED") {
    const callId = data?.assignment?.standbyCall?.id;
    if (!callId) return;

    startTransition(async () => {
      const res = await respondStandby({
        standbyCallId: callId,
        response,
      });

      if (res.success) {
        if (response === "ACCEPTED") {
          toast.success("Panggilan diterima! Segera menuju kedai dan lakukan absen masuk.");
        } else {
          toast.info("Panggilan ditolak.");
        }
        loadData();
      } else {
        toast.error(res.error || "Gagal merespons panggilan.");
      }
    });
  }

  function handleOpenChecklist(type: "OPENING" | "CLOSING") {
    setChecklistType(type);
    const existingLog = data?.assignment?.attendance?.checklists?.find(
      (c: any) => c.type === type
    );
    if (existingLog && existingLog.items) {
      try {
        setChecklistItems(
          typeof existingLog.items === "string"
            ? JSON.parse(existingLog.items)
            : existingLog.items
        );
      } catch {
        setChecklistItems(
          type === "OPENING" ? DEFAULT_OPENING_CHECKLIST : DEFAULT_CLOSING_CHECKLIST
        );
      }
    } else {
      setChecklistItems(
        type === "OPENING" ? DEFAULT_OPENING_CHECKLIST : DEFAULT_CLOSING_CHECKLIST
      );
    }
    setOpenChecklistModal(true);
  }

  function handleToggleChecklistItem(id: string) {
    setChecklistItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  }

  function handleCheckAllItems() {
    setChecklistItems((prev) => prev.map((item) => ({ ...item, checked: true })));
  }

  function handleSaveChecklist() {
    const attendanceId = data?.assignment?.attendance?.id;
    if (!attendanceId) {
      toast.error("Kamu harus absen masuk terlebih dahulu sebelum mengisi SOP.");
      return;
    }

    startTransition(async () => {
      const res = await submitShiftChecklist({
        attendanceId,
        type: checklistType,
        items: checklistItems,
      });

      if (res.success) {
        toast.success(
          `SOP ${checklistType === "OPENING" ? "Opening" : "Closing"} Bar berhasil disimpan!`
        );
        setOpenChecklistModal(false);
        loadData();
      } else {
        toast.error(res.error || "Gagal menyimpan SOP checklist.");
      }
    });
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <Loader2 className="w-10 h-10 animate-spin text-[#0b5d38]" />
        <p className="text-xs font-semibold text-slate-500">Memuat status presensi barista...</p>
      </div>
    );
  }

  const assignment = data?.assignment;
  const attendance = assignment?.attendance;
  const shift = assignment?.shift;
  const setting = data?.setting;

  return (
    <div className="space-y-4 pb-4">
      {/* 1. Header Jam Digital Realtime & Status Barista (Tema Hijau Gelap Kulaan #0b5d38) */}
      <div
        style={{ backgroundColor: "#0b5d38" }}
        className="rounded-2xl sm:rounded-3xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden"
      >
        <div className="absolute -right-4 -bottom-6 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                kulaan • {setting?.storeName || "Kedai Kopi"}
              </p>
            </div>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1 font-mono">
              {liveTime || "00:00:00"}
            </p>
            <p className="text-xs font-medium text-emerald-100/90 mt-0.5">
              {liveDate || formatDateLong(new Date())}
            </p>
          </div>

          <div className="sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
            <span className="inline-block px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold text-white tracking-wide uppercase">
              {data?.user?.position || "Barista Kedai"}
            </span>
            <p className="text-sm font-bold text-white mt-1">
              Halo, {data?.user?.name || "Karyawan"} 👋
            </p>
          </div>
        </div>
      </div>

      {/* 1.5. Notifikasi Permintaan Tukar Shift dari Rekan */}
      {(data?.pendingSwapCount ?? 0) > 0 && (
        <Link
          href="/jadwal"
          className="block rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs hover:bg-emerald-100/70 transition-all"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={{ backgroundColor: "#0b5d38" }}
                className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {data.pendingSwapCount} Permintaan Tukar Shift Masuk
                </p>
                <p className="text-[11px] text-slate-600 font-medium">
                  Rekan barista mengajak bertukar jadwal. Ketuk untuk meninjau.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#0b5d38] shrink-0" />
          </div>
        </Link>
      )}

      {/* 2. Notifikasi Panggilan Standby Darurat */}
      {assignment?.standbyCall && (
        <div
          className={`rounded-2xl border p-4 shadow-sm transition-all ${
            assignment.standbyCall.status === "CALLED"
              ? "border-amber-300 bg-amber-50"
              : assignment.standbyCall.status === "ACCEPTED"
              ? "border-emerald-300 bg-emerald-50"
              : "border-slate-200 bg-slate-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                assignment.standbyCall.status === "CALLED"
                  ? "bg-amber-500 text-white animate-bounce"
                  : "bg-emerald-600 text-white"
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="font-extrabold text-sm text-slate-900">
                {assignment.standbyCall.status === "CALLED" && "🚨 PANGGILAN STANDBY DARURAT!"}
                {assignment.standbyCall.status === "ACCEPTED" && "✅ Panggilan Standby Diterima"}
                {assignment.standbyCall.status === "DECLINED" && "❌ Panggilan Standby Ditolak"}
                {assignment.standbyCall.status === "ARRIVED" && "☕ Sudah Tiba di Kedai"}
              </h3>
              <p className="text-xs text-slate-700 mt-1">
                <strong>Alasan:</strong> &ldquo;{assignment.standbyCall.reason}&rdquo;
              </p>
              {assignment.standbyCall.replacedAttendance?.user && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Menggantikan barista: <strong>{assignment.standbyCall.replacedAttendance.user.name}</strong>
                </p>
              )}
            </div>
          </div>

          {assignment.standbyCall.status === "CALLED" && (
            <div className="flex gap-2 pt-3 mt-3 border-t border-amber-200">
              <Button
                size="sm"
                onClick={() => handleRespondCall("ACCEPTED")}
                disabled={isPending}
                style={{ backgroundColor: "#0b5d38" }}
                className="flex-1 text-white font-bold text-xs h-10 gap-1.5 rounded-xl shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" /> Terima &amp; Berangkat
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleRespondCall("DECLINED")}
                disabled={isPending}
                className="flex-1 border-rose-300 text-rose-600 hover:bg-rose-50 text-xs h-10 rounded-xl font-bold"
              >
                Tidak Bisa
              </Button>
            </div>
          )}

          {assignment.standbyCall.status === "ACCEPTED" && (
            <div className="p-3 mt-2 rounded-xl bg-emerald-100/80 text-xs text-emerald-900 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Panggilan disetujui. Segera meluncur ke kedai dan lakukan Absen Masuk di bawah.</span>
            </div>
          )}
        </div>
      )}

      {/* 3. Kartu Shift Kerja Barista Hari Ini */}
      {!assignment ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
            <Coffee className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Libur / Tidak Ada Shift Hari Ini</h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Kamu tidak memiliki jadwal shift bertugas hari ini.
            </p>
          </div>

          {data?.nextAssignment ? (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-left space-y-2 max-w-sm mx-auto">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0b5d38]">
                  Jadwal Shift Berikutnya
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: data.nextAssignment.shift.color }}
                />
              </div>
              <p className="text-sm font-extrabold text-slate-900">
                {formatDateShort(data.nextAssignment.date)} • Shift {data.nextAssignment.shift.name}
              </p>
              <p className="text-xs font-mono font-semibold text-slate-600">
                {data.nextAssignment.shift.startTime} – {data.nextAssignment.shift.endTime} WIB
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              Belum ada jadwal mendatang yang ditugaskan.
            </p>
          )}

          <Link
            href="/jadwal"
            style={{ backgroundColor: "#0b5d38" }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow-xs hover:bg-[#08482b] transition-all"
          >
            <Calendar className="w-3.5 h-3.5" />
            Lihat Jadwal Lengkap
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            {/* Strip Warna Shift */}
            <div
              className="h-2 w-full"
              style={{ backgroundColor: shift?.color || "#0b5d38" }}
            />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Jadwal Shift Hari Ini
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {shift.name}
                  </h2>
                </div>
                <div
                  style={{ backgroundColor: `${shift.color}18`, color: shift.color }}
                  className="px-3.5 py-1.5 rounded-xl font-bold text-xs tracking-wide shadow-2xs border"
                >
                  {shift.startTime} – {shift.endTime} WIB
                </div>
              </div>

              {/* Status Kehadiran Terkini */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Status Kehadiran:</span>
                  <span className="font-bold">
                    {!attendance ? (
                      <span className="text-slate-400 bg-slate-200/70 px-2.5 py-0.5 rounded-full">
                        Belum Absen Masuk
                      </span>
                    ) : attendance.status === "ON_TIME" ? (
                      <span className="text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        Hadir Tepat Waktu
                      </span>
                    ) : attendance.status === "LATE" ? (
                      <span className="text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                        Terlambat ({attendance.lateMinutes} menit)
                      </span>
                    ) : attendance.status === "SICK" ? (
                      <span className="text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                        Sakit
                      </span>
                    ) : attendance.status === "PERMIT" ? (
                      <span className="text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                        Izin
                      </span>
                    ) : (
                      attendance.status
                    )}
                  </span>
                </div>

                {attendance?.clockInAt && (
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                    <span className="text-slate-500">Jam Masuk:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {formatTime(attendance.clockInAt)} WIB
                    </span>
                  </div>
                )}

                {attendance?.clockOutAt && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Jam Pulang:</span>
                    <span className="font-mono font-bold text-slate-800">
                      {formatTime(attendance.clockOutAt)} WIB (
                      {Math.round((attendance.workedMinutes || 0) / 60)} jam kerja)
                    </span>
                  </div>
                )}
              </div>

              {/* Indikator Validasi Lokasi Kedai */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0b5d38]" />
                  <span className="text-slate-700 font-medium">
                    Radius Kedai ({setting?.radiusMeters || 50}m)
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#0b5d38]">
                  GPS Siap Validasi
                </span>
              </div>
            </div>
          </div>

          {/* 4. Area Kamera Selfie Wajib (Hanya muncul jika belum Clock-In) */}
          {!attendance?.clockInAt && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-900">
                  <Camera className="w-4 h-4 text-[#0b5d38]" />
                  Foto Selfie Kehadiran (Wajib)
                </span>
                {selfieDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={retakePhoto}
                    className="text-xs text-[#0b5d38] hover:bg-[#e6f4ed] gap-1 h-8 rounded-xl font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Ambil Ulang
                  </Button>
                )}
              </div>

              {/* Viewport Kamera / Hasil Foto dengan Frame Oval Panduan Wajah */}
              <div className="w-full aspect-[4/3] bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-slate-200 relative shadow-inner">
                {selfieDataUrl ? (
                  <img
                    src={selfieDataUrl}
                    alt="Selfie Presensi"
                    className="w-full h-full object-cover"
                  />
                ) : cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {/* Panduan Oval Wajah untuk Barista */}
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-48 h-60 rounded-full border-2 border-dashed border-white/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mx-auto text-white">
                      <Camera className="w-7 h-7" />
                    </div>
                    <p className="text-xs text-white/80 max-w-xs mx-auto">
                      Ambil foto selfie di area kedai kopi untuk memverifikasi kehadiran shift.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={startCamera}
                      style={{ backgroundColor: "#0b5d38" }}
                      className="text-white text-xs gap-1.5 rounded-xl font-bold px-4 py-2 mt-2 shadow-xs"
                    >
                      <Camera className="w-4 h-4" /> Buka Kamera
                    </Button>
                  </div>
                )}
              </div>

              {cameraActive && (
                <Button
                  type="button"
                  onClick={takePhoto}
                  style={{ backgroundColor: "#0b5d38" }}
                  className="w-full text-white font-bold py-4 rounded-xl gap-2 text-sm shadow-md hover:bg-[#08482b]"
                >
                  <Camera className="w-4 h-4" /> Ambil Foto Sekarang
                </Button>
              )}
            </div>
          )}

          {/* 5. SOP Operasional Bar Kopi (Opening & Closing Checklist) */}
          {attendance?.clockInAt && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-[#0b5d38] shrink-0">
                    <ListTodo className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      SOP Operasional Bar Kopi
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Standar kebersihan &amp; kalibrasi mesin shift
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* SOP Opening */}
                {(() => {
                  const openingLog = attendance.checklists?.find((c: any) => c.type === "OPENING");
                  const isDone = !!openingLog;
                  return (
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                        isDone
                          ? "bg-emerald-50/70 border-emerald-200"
                          : "bg-amber-50/80 border-amber-200"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          )}
                          SOP Opening Bar
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {isDone ? "Sudah diselesaikan" : "Wajib diisi saat buka bar"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenChecklist("OPENING")}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
                      >
                        {isDone ? "Lihat" : "Isi SOP"}
                      </button>
                    </div>
                  );
                })()}

                {/* SOP Closing */}
                {(() => {
                  const closingLog = attendance.checklists?.find((c: any) => c.type === "CLOSING");
                  const isDone = !!closingLog;
                  return (
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                        isDone
                          ? "bg-emerald-50/70 border-emerald-200"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Coffee className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          SOP Closing Bar
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {isDone ? "Sudah diselesaikan" : "Isi sebelum clock out"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenChecklist("CLOSING")}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
                      >
                        {isDone ? "Lihat" : "Isi SOP"}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 6. Tombol Aksi Utama Presensi (Besar & Thumb-Friendly) */}
          <div className="space-y-3 pt-1">
            {!attendance?.clockInAt && (
              <button
                type="button"
                onClick={handleClockIn}
                disabled={isPending || gpsLoading}
                style={{ backgroundColor: "#0b5d38" }}
                className="w-full h-14 rounded-2xl text-white font-extrabold text-base shadow-lg hover:bg-[#08482b] active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {isPending || gpsLoading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Memverifikasi GPS &amp; Foto...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-6 h-6" />
                    <span>Absen Masuk (Clock In)</span>
                  </>
                )}
              </button>
            )}

            {attendance?.clockInAt && !attendance?.clockOutAt && (
              <button
                type="button"
                onClick={handleClockOut}
                disabled={isPending || gpsLoading}
                className="w-full h-14 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white font-extrabold text-base shadow-lg transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {isPending || gpsLoading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Memvalidasi Lokasi GPS Pulang...</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-6 h-6" />
                    <span>Absen Pulang (Clock Out)</span>
                  </>
                )}
              </button>
            )}

            {attendance?.clockInAt && attendance?.clockOutAt && (
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-1 shadow-xs">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="font-extrabold text-emerald-950 text-sm">Shift Selesai Tercatat!</p>
                <p className="text-xs text-emerald-800">
                  Terima kasih atas kerja kerasmu hari ini. Sampai jumpa di shift berikutnya!
                </p>
              </div>
            )}

            {/* Tombol Lapor Izin / Sakit */}
            {!attendance?.clockInAt && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPermitType("SICK");
                    setOpenPermitModal(true);
                  }}
                  className="flex items-center justify-center gap-1.5 h-11 rounded-xl bg-white border border-purple-200 text-purple-700 hover:bg-purple-50 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <HeartPulse className="w-4 h-4" /> Lapor Sakit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPermitType("PERMIT");
                    setOpenPermitModal(true);
                  }}
                  className="flex items-center justify-center gap-1.5 h-11 rounded-xl bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <Coffee className="w-4 h-4" /> Lapor Izin
                </button>
              </div>
            )}
          </div>

          {/* 7. Tips Operasional Barista F&B */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-start gap-3">
            <span className="text-xl">💡</span>
            <div className="text-xs text-slate-600 space-y-0.5">
              <strong className="text-slate-900 block font-bold">Standard Operasional Barista:</strong>
              <p>Pastikan mengenakan apron bersih, cuci tangan higienis, dan cek kalibrasi mesin espresso sebelum melayani pesanan.</p>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lapor Izin / Sakit */}
      <Dialog open={openPermitModal} onOpenChange={setOpenPermitModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              {permitType === "SICK" ? "Formulir Lapor Sakit" : "Formulir Lapor Izin"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handlePermitSubmit} className="space-y-4 pt-2">
            <p className="text-xs text-slate-500">
              Laporan akan langsung tercatat secara realtime ke Dashboard Admin Kedai.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="permitNote" className="text-xs font-bold text-slate-700">
                Alasan / Penjelasan {permitType === "SICK" && <span className="text-rose-500">* (Wajib)</span>}
              </Label>
              <textarea
                id="permitNote"
                rows={3}
                required={permitType === "SICK"}
                placeholder={
                  permitType === "SICK"
                    ? "Jelaskan gejala sakit (misal: demam tinggi, flu berat, dll)..."
                    : "Jelaskan keperluan izin tidak dapat bertugas shift..."
                }
                value={permitNote}
                onChange={(e) => setPermitNote(e.target.value)}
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
                onClick={() => setOpenPermitModal(false)}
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
                Kirim Laporan
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Dialog SOP Checklist Barista */}
      <Dialog open={openChecklistModal} onOpenChange={setOpenChecklistModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2 tracking-tight">
              <ListTodo className="w-5 h-5 text-[#0b5d38]" />
              {checklistType === "OPENING" ? "SOP Opening Bar Kedai" : "SOP Closing Bar Kedai"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-100">
              <span>Pastikan semua langkah dicek:</span>
              <button
                type="button"
                onClick={handleCheckAllItems}
                className="text-[#0b5d38] font-bold hover:underline cursor-pointer"
              >
                Centang Semua
              </button>
            </div>

            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {checklistItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklistItem(item.id)}
                  style={{
                    backgroundColor: item.checked ? "#ecfdf5" : "#f8fafc",
                    border: "none",
                  }}
                  className={`flex items-start gap-3 p-3.5 rounded-xl transition-all cursor-pointer select-none shadow-2xs ${
                    item.checked
                      ? "ring-1 ring-emerald-400"
                      : "hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => {}}
                    className="mt-0.5 w-4 h-4 rounded text-[#0b5d38] accent-[#0b5d38] cursor-pointer"
                  />
                  <div className="flex-1">
                    <p
                      className={`text-xs leading-snug ${
                        item.checked ? "text-[#0b5d38] font-bold" : "text-slate-800 font-medium"
                      }`}
                    >
                      {item.label}
                    </p>
                    {item.category && (
                      <span className="inline-block text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-bold">
                        {item.category}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOpenChecklistModal(false)}
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveChecklist}
                disabled={isPending}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan SOP Checklist
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
