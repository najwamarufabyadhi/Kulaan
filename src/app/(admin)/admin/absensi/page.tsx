"use client";

import { useEffect, useState, useTransition } from "react";
import { getAttendancesList, correctAttendance } from "@/server/actions/attendance-edits";
import { getEmployees } from "@/server/actions/employees";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Download,
  Filter,
  Edit3,
  History,
  RotateCcw,
  Loader2,
  Calendar,
  Clock,
  User,
  ListTodo,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { formatDateShort, formatTime } from "@/lib/time";
import SelfiePreviewButton from "@/components/admin/SelfiePreviewButton";

export default function AdminAbsensiPage() {
  const [attendances, setAttendances] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Filters
  const [userId, setUserId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modals
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [auditItem, setAuditItem] = useState<any | null>(null);
  const [sopItem, setSopItem] = useState<any | null>(null);

  // Form Koreksi
  const [correctForm, setCorrectForm] = useState({
    status: "",
    note: "",
    reason: "",
  });

  async function loadData() {
    setLoading(true);
    try {
      const [attData, empData] = await Promise.all([
        getAttendancesList({
          userId: userId !== "ALL" ? userId : undefined,
          status: status !== "ALL" ? status : undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        getEmployees("ACTIVE"),
      ]);
      setAttendances(attData);
      setEmployees(empData);
    } catch {
      toast.error("Gagal memuat rekap absensi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [userId, status, startDate, endDate]);

  function handleResetFilter() {
    setUserId("ALL");
    setStatus("ALL");
    setStartDate("");
    setEndDate("");
  }

  function handleOpenCorrect(item: any) {
    setEditingItem(item);
    setCorrectForm({
      status: item.status,
      note: item.note || "",
      reason: "",
    });
  }

  function handleCorrectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;

    startTransition(async () => {
      const res = await correctAttendance({
        attendanceId: editingItem.id,
        status: correctForm.status,
        note: correctForm.note || undefined,
        reason: correctForm.reason,
      });

      if (res.success) {
        toast.success("Absensi berhasil dikoreksi dan dicatat di audit log.");
        setEditingItem(null);
        loadData();
      } else {
        toast.error(res.error || "Gagal mengoreksi absensi.");
      }
    });
  }

  function handleExportCSV() {
    const params = new URLSearchParams();
    if (userId !== "ALL") params.set("userId", userId);
    if (status !== "ALL") params.set("status", status);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    window.open(`/api/absen/export?${params.toString()}`, "_blank");
  }

  const isFiltered = userId !== "ALL" || status !== "ALL" || startDate !== "" || endDate !== "";

  return (
    <div className="space-y-6">
      {/* Header Halaman (Simetris & Sejajar) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Rekap Data Absensi Karyawan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pantau riwayat kehadiran lengkap seluruh staf, lakukan koreksi ber-audit log, dan unduh laporan CSV
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            onClick={handleExportCSV}
            style={{ backgroundColor: "#0b5d38" }}
            className="hover:bg-[#08482b] text-white font-bold text-xs h-10 px-5 rounded-xl shadow-xs gap-2 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" /> Ekspor ke CSV
          </Button>
        </div>
      </div>

      {/* Filter Card (Grid 4 Kolom Simetris dengan Tinggi Seragam) */}
      <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Filter className="w-3.5 h-3.5 text-brand-primary" />
              <span>Filter & Pencarian</span>
            </div>
            {isFiltered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilter}
                className="h-7 text-xs text-brand-primary hover:text-brand-dark hover:bg-brand-light gap-1 px-2.5 font-semibold"
              >
                <RotateCcw className="w-3 h-3" /> Reset Filter
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Karyawan</Label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-all"
              >
                <option value="ALL">Semua Karyawan</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.position || "Staff"})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Status Kehadiran</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-all"
              >
                <option value="ALL">Semua Status</option>
                <option value="ON_TIME">Tepat Waktu</option>
                <option value="LATE">Telat</option>
                <option value="PERMIT">Izin</option>
                <option value="SICK">Sakit</option>
                <option value="EMERGENCY">Darurat (Digantikan)</option>
                <option value="NEEDS_FIX">Lupa Absen Pulang</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Dari Tanggal</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 rounded-xl border-slate-200 text-xs font-medium text-slate-800 focus-visible:ring-brand-primary"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Sampai Tanggal</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 rounded-xl border-slate-200 text-xs font-medium text-slate-800 focus-visible:ring-brand-primary"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Tabel Absensi (Alignment Simetris & Kolom Berukuran Pasti) */}
      <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900">
            Daftar Absensi Tercatat
          </div>
          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
            Total {attendances.length} Data
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
            <p className="text-xs text-slate-500 font-medium">Memuat data absensi...</p>
          </div>
        ) : attendances.length === 0 ? (
          <div className="p-16 text-center text-slate-400 text-sm">
            Tidak ada rekaman absensi yang cocok dengan kriteria filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead style={{ backgroundColor: "#0b5d38" }} className="text-white text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 w-32">Tanggal</th>
                  <th className="py-3.5 px-4 w-52">Karyawan</th>
                  <th className="py-3.5 px-4 w-36 text-center">Shift</th>
                  <th className="py-3.5 px-4 w-36 text-center">Status</th>
                  <th className="py-3.5 px-4 w-44 text-center">Jam Kerja</th>
                  <th className="py-3.5 px-4 w-28 text-center">Durasi</th>
                  <th className="py-3.5 px-4 w-32 text-center">SOP Bar</th>
                  <th className="py-3.5 px-4 w-20 text-center">Foto</th>
                  <th className="py-3.5 px-4 min-w-[200px]">Keterangan</th>
                  <th className="py-3.5 px-4 w-32 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendances.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Tanggal */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-800">
                      {formatDateShort(item.assignment.date)}
                    </td>

                    {/* Karyawan */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 text-sm">{item.user.name}</div>
                      <div className="text-xs text-slate-400 font-medium">
                        {item.user.position || "Staff Kedai"}
                      </div>
                    </td>

                    {/* Shift */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      <span
                        className="inline-block px-2.5 py-1 rounded-lg text-xs text-white font-semibold shadow-2xs"
                        style={{ backgroundColor: item.assignment.shift.color }}
                      >
                        {item.assignment.shift.name}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      {item.status === "ON_TIME" ? (
                        <Badge className="bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] text-xs font-semibold">
                          Tepat Waktu
                        </Badge>
                      ) : item.status === "LATE" ? (
                        <Badge className="bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] text-xs font-semibold">
                          Telat {item.lateMinutes} mnt
                        </Badge>
                      ) : item.status === "SICK" ? (
                        <Badge className="bg-[#F3E8FF] text-[#7E22CE] border-[#E9D5FF] text-xs font-semibold">
                          Sakit
                        </Badge>
                      ) : item.status === "PERMIT" ? (
                        <Badge className="bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] text-xs font-semibold">
                          Izin
                        </Badge>
                      ) : item.status === "EMERGENCY" ? (
                        <Badge className="bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA] text-xs font-semibold">
                          Darurat
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          {item.status}
                        </Badge>
                      )}
                    </td>

                    {/* Jam Masuk / Pulang */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-center text-slate-700">
                      <div className="font-medium">
                        In: {item.clockInAt ? `${formatTime(item.clockInAt)} WIB` : "—"}
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Out: {item.clockOutAt ? `${formatTime(item.clockOutAt)} WIB` : "—"}
                      </div>
                    </td>

                    {/* Durasi */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-center font-semibold text-slate-800">
                      {item.workedMinutes ? `${Math.round(item.workedMinutes / 60)} jam` : "—"}
                    </td>

                    {/* SOP Bar Checklist */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      {item.checklists && item.checklists.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSopItem(item)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                          title="Lihat SOP Checklist Barista"
                        >
                          <ListTodo className="w-3.5 h-3.5 text-[#0b5d38]" />
                          <span>{item.checklists.length} Checklist</span>
                        </button>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Foto Masuk */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      {item.selfieInPath ? (
                        <SelfiePreviewButton
                          src={item.selfieInPath}
                          employeeName={item.user.name}
                          subtitle={`${formatDateShort(item.assignment.date)} • Shift ${item.assignment.shift.name}${item.clockInAt ? ` • Masuk ${formatTime(item.clockInAt)} WIB` : ""}`}
                        />
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Keterangan */}
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {item.note || <span className="text-slate-300">—</span>}
                    </td>

                    {/* Aksi */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        {item.edits.length > 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                            onClick={() => setAuditItem(item)}
                            title="Lihat Riwayat Audit Log Koreksi"
                          >
                            <History className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 rounded-lg border-slate-200 text-slate-700 hover:bg-brand-light hover:text-brand-dark hover:border-brand-primary gap-1 text-xs font-semibold transition-all"
                          onClick={() => handleOpenCorrect(item)}
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Koreksi
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal Koreksi Manual Admin */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Koreksi Absensi Manual
            </DialogTitle>
          </DialogHeader>

          {editingItem && (
            <form onSubmit={handleCorrectSubmit} className="space-y-4 pt-2">
              <div className="p-3.5 bg-slate-50 rounded-xl text-xs space-y-1.5 border-0">
                <div className="flex justify-between">
                  <span className="text-slate-500">Karyawan:</span>
                  <span className="font-semibold text-slate-800">{editingItem.user.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tanggal:</span>
                  <span className="font-medium text-slate-800">{formatDateShort(editingItem.assignment.date)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Shift Terjadwal:</span>
                  <span className="font-medium text-slate-800">{editingItem.assignment.shift.name}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cStatus" className="text-xs font-bold text-slate-700">Status Baru</Label>
                <select
                  id="cStatus"
                  value={correctForm.status}
                  onChange={(e) => setCorrectForm({ ...correctForm, status: e.target.value })}
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                  }}
                  className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs cursor-pointer"
                >
                  <option value="ON_TIME" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Tepat Waktu (Hadir)</option>
                  <option value="LATE" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Telat</option>
                  <option value="PERMIT" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Izin</option>
                  <option value="SICK" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Sakit</option>
                  <option value="EMERGENCY" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Berhalangan (Darurat)</option>
                  <option value="NEEDS_FIX" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Lupa Absen Pulang</option>
                  <option value="ABSENT" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>Tidak Hadir (Bolos)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cNote" className="text-xs font-bold text-slate-700">Keterangan / Catatan Tambahan</Label>
                <input
                  id="cNote"
                  value={correctForm.note}
                  onChange={(e) => setCorrectForm({ ...correctForm, note: e.target.value })}
                  placeholder="Opsional catatan"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                  }}
                  className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cReason" className="text-xs font-bold text-slate-700">
                  Alasan Koreksi <span className="text-red-500">* (Wajib Masuk Audit Log)</span>
                </Label>
                <textarea
                  id="cReason"
                  rows={2}
                  required
                  value={correctForm.reason}
                  onChange={(e) => setCorrectForm({ ...correctForm, reason: e.target.value })}
                  placeholder="Misal: Pegawai hadir tepat waktu namun GPS handphone error saat clock-in"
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
                  onClick={() => setEditingItem(null)}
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
                  Simpan Koreksi
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Riwayat Audit Log */}
      <Dialog open={!!auditItem} onOpenChange={(open) => !open && setAuditItem(null)}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-lg rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-amber-600" />
              Audit Log Koreksi Absensi
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2 max-h-[60vh] overflow-y-auto pr-1">
            {auditItem?.edits.map((edit: any) => (
              <div key={edit.id} className="p-3.5 rounded-xl border-0 bg-slate-50 text-xs space-y-1.5">
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>Diedit oleh: {edit.editor.name}</span>
                  <span className="text-slate-400 font-normal">
                    {formatDateShort(edit.editedAt)} {formatTime(edit.editedAt)} WIB
                  </span>
                </div>
                <p className="text-slate-700">
                  <strong>Alasan:</strong> "{edit.reason}"
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  <div className="bg-red-50 p-2 rounded-lg text-red-700 truncate">
                    Lama: {edit.oldValue}
                  </div>
                  <div className="bg-emerald-50 p-2 rounded-lg text-emerald-700 truncate">
                    Baru: {edit.newValue}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Detail SOP Checklist Barista */}
      <Dialog open={!!sopItem} onOpenChange={(open) => !open && setSopItem(null)}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
              <ListTodo className="w-5 h-5 text-[#0b5d38]" />
              SOP Checklist Bar: {sopItem?.user?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2 max-h-[60vh] overflow-y-auto pr-1">
            {sopItem?.checklists?.map((log: any) => {
              const items = typeof log.items === "string" ? JSON.parse(log.items) : log.items;
              return (
                <div key={log.id} className="p-4 rounded-xl border-0 bg-slate-50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
                      SOP {log.type === "OPENING" ? "Opening Bar" : "Closing Bar"}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {formatTime(log.completedAt)} WIB
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {items.map((it: any) => (
                      <div key={it.id} className="flex items-start gap-2 text-xs">
                        {it.checked ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-slate-300 mt-0.5 shrink-0" />
                        )}
                        <span className={it.checked ? "text-slate-900 font-medium" : "text-slate-400 line-through"}>
                          {it.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
