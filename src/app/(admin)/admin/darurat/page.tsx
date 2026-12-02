"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getStandbyData,
  createStandbyCall,
  cancelStandbyCall,
} from "@/server/actions/standby";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  PhoneCall,
  Clock,
  ShieldAlert,
  Loader2,
  Users,
  MessageCircle,
} from "lucide-react";
import { formatDateShort, formatTime } from "@/lib/time";

function formatWhatsAppUrl(phone: string, message: string) {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export default function StandbyEmergencyPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Modal Panggil
  const [openModal, setOpenModal] = useState(false);
  const [standbyAssignmentId, setStandbyAssignmentId] = useState("");
  const [replacedAttendanceId, setReplacedAttendanceId] = useState("");
  const [reason, setReason] = useState("");

  async function loadData() {
    try {
      const res = await getStandbyData();
      setData(res);
      if (res.middleAssignments.length > 0 && !standbyAssignmentId) {
        setStandbyAssignmentId(res.middleAssignments[0].id);
      }
    } catch {
      toast.error("Gagal memuat data standby.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000); // Polling status standby setiap 15 detik
    return () => clearInterval(interval);
  }, []);

  function handleCallSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!standbyAssignmentId) {
      toast.error("Pilih karyawan standby terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const res = await createStandbyCall({
        standbyAssignmentId,
        replacedAttendanceId: replacedAttendanceId || undefined,
        reason,
      });

      if (res.success) {
        toast.success("Panggilan standby darurat berhasil dikirim!");
        setOpenModal(false);
        setReason("");
        setReplacedAttendanceId("");
        loadData();
      } else {
        toast.error(res.error || "Gagal memanggil standby.");
      }
    });
  }

  async function handleCancel(callId: string) {
    if (!confirm("Batalkan panggilan standby ini?")) return;
    const res = await cancelStandbyCall(callId);
    if (res.success) {
      toast.info("Panggilan standby dibatalkan.");
      loadData();
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-16">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  const middleAssignments = data?.middleAssignments || [];
  const calls = data?.calls || [];
  const activeRegular = data?.activeRegularAssignments || [];

  return (
    <div className="space-y-6">
      {/* Header Ala PosyMart */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-orange-600" />
              Panggilan Standby (Keadaan Darurat)
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
              {middleAssignments.length} Siaga Hari Ini
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Panggil karyawan shift Middle/Cadangan saat ada staf berhalangan mendadak atau lonjakan pelanggan
          </p>
        </div>
        <Button
          onClick={() => setOpenModal(true)}
          disabled={middleAssignments.length === 0}
          className="bg-orange-600 hover:bg-orange-700 text-white gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs"
        >
          <PhoneCall className="w-4 h-4" /> Panggil Standby Sekarang
        </Button>
      </div>

      {/* Info Karyawan Middle Siaga Hari Ini (Symmetric Cards) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Karyawan Shift Middle (Standby) Siaga Hari Ini
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Karyawan standby siaga on-call dan tidak dihitung mangkir bila tidak dipanggil
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full w-fit">
            Batas respons: {data?.setting?.standbyResponseMinutes || 15} menit
          </span>
        </div>

        {middleAssignments.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-400 italic p-4 text-center">
            Tidak ada karyawan yang dijadwalkan shift Middle hari ini. Jadwalkan di menu Atur Shift bila butuh cadangan siaga.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {middleAssignments.map((m: any) => (
              <div
                key={m.id}
                className="p-4 rounded-xl border border-slate-200/70 bg-slate-50/60 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-sm shadow-2xs">
                    {m.user.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm leading-tight">{m.user.name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {m.user.position || "Barista"} • {m.shift.name} ({m.shift.startTime}–{m.shift.endTime})
                    </p>
                  </div>
                </div>
                <Badge className="bg-orange-500 text-white text-xs font-semibold">Siaga</Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabel Riwayat Pemanggilan Standby */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Riwayat Panggilan Darurat</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Log pemanggilan karyawan standby dan status tanggapan mereka
          </p>
        </div>

        {calls.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            Belum ada riwayat pemanggilan standby darurat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200/70 text-xs text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3.5 px-5">Waktu Panggil</th>
                  <th className="py-3.5 px-4">Karyawan Dipanggil</th>
                  <th className="py-3.5 px-4">Menggantikan</th>
                  <th className="py-3.5 px-4">Alasan Darurat</th>
                  <th className="py-3.5 px-4">Status Respons</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calls.map((c: any) => (
                  <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-4 px-5 whitespace-nowrap text-xs">
                      <div className="font-bold text-slate-900">
                        {formatTime(c.calledAt)} WIB
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateShort(c.calledAt)}
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900 text-sm">
                        {c.standbyAssignment.user.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        Dipanggil oleh: {c.caller.name}
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-xs">
                      {c.replacedAttendance ? (
                        <div>
                          <span className="font-semibold text-red-600">
                            {c.replacedAttendance.user.name}
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-0.5">
                            Shift: {c.replacedAttendance.assignment.shift.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-medium">Bantuan Kedai Ramai</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-xs max-w-xs truncate text-slate-700 italic">
                      "{c.reason}"
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {c.status === "CALLED" && (
                        <Badge className="bg-amber-100 text-amber-800 animate-pulse text-xs font-semibold">
                          Menunggu Jawaban
                        </Badge>
                      )}
                      {c.status === "ACCEPTED" && (
                        <Badge className="bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] text-xs font-semibold">
                          Diterima (Menuju Kedai)
                        </Badge>
                      )}
                      {c.status === "DECLINED" && (
                        <Badge className="bg-red-100 text-red-800 text-xs font-semibold">Tidak Bisa</Badge>
                      )}
                      {c.status === "ARRIVED" && (
                        <Badge className="bg-brand-primary text-white text-xs font-semibold">Sudah Tiba</Badge>
                      )}
                      {c.status === "CANCELLED" && (
                        <Badge variant="secondary" className="text-xs">Dibatalkan</Badge>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      {c.status === "CALLED" && (
                        <div className="inline-flex items-center gap-1.5">
                          {c.standbyAssignment?.user?.phone && (
                            <a
                              href={formatWhatsAppUrl(
                                c.standbyAssignment.user.phone,
                                `Halo ${c.standbyAssignment.user.name}, ada panggilan Standby Darurat di kedai (${c.reason}). Mohon buka aplikasi absensi untuk konfirmasi.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ backgroundColor: "#0b5d38" }}
                              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-white text-xs font-semibold hover:bg-[#08482b] transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                            </a>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCancel(c.id)}
                            className="text-xs text-red-600 border-red-200 hover:bg-red-50 rounded-xl h-8 font-semibold"
                          >
                            Batalkan
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Panggil Standby */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 text-lg font-black tracking-tight">
              <PhoneCall className="w-5 h-5 text-orange-600" /> Panggil Karyawan Standby
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCallSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="sUser" className="text-xs font-bold text-slate-700">
                Pilih Karyawan Standby (Middle) *
              </Label>
              <select
                id="sUser"
                value={standbyAssignmentId}
                onChange={(e) => setStandbyAssignmentId(e.target.value)}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs cursor-pointer"
                required
              >
                {middleAssignments.map((m: any) => (
                  <option key={m.id} value={m.id} style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>
                    {m.user.name} ({m.user.position || "Barista"})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rUser" className="text-xs font-bold text-slate-700">
                Karyawan yang Digantikan (Opsional)
              </Label>
              <select
                id="rUser"
                value={replacedAttendanceId}
                onChange={(e) => setReplacedAttendanceId(e.target.value)}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs cursor-pointer"
              >
                <option value="" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>-- Tidak Ada / Tambahan Kedai Ramai --</option>
                {activeRegular
                  .filter((a: any) => a.attendance)
                  .map((a: any) => (
                    <option key={a.attendance.id} value={a.attendance.id} style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>
                      {a.user.name} (Shift {a.shift.name})
                    </option>
                  ))}
              </select>
              <p className="text-[11px] text-slate-500 font-medium">
                Jika dipilih, absensi karyawan yang digantikan akan otomatis berstatus &ldquo;Darurat&rdquo; tanpa penalti mangkir.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sReason" className="text-xs font-bold text-slate-700">
                Alasan Pemanggilan Darurat *
              </Label>
              <textarea
                id="sReason"
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Barista Pagi mendadak pusing/kecelakaan, butuh pengganti segera"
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
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
                onClick={() => setOpenModal(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending}
                style={{
                  backgroundColor: "#ea580c",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-orange-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Kirim Panggilan Standby
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
