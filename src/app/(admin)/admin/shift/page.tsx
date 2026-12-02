"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getShifts,
  createShift,
  updateShift,
  toggleShiftActive,
  deleteShift,
} from "@/server/actions/shifts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Clock, Edit2, Trash2, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface ShiftItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  color: string;
  type: string;
  isActive: boolean;
}

export default function MasterShiftPage() {
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [openModal, setOpenModal] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftItem | null>(null);

  const [form, setForm] = useState({
    name: "",
    startTime: "07:00",
    endTime: "15:00",
    crossesMidnight: false,
    color: "#2B9E93",
    type: "REGULAR" as "REGULAR" | "STANDBY",
  });

  async function loadShifts() {
    try {
      const data = await getShifts();
      setShifts(data as unknown as ShiftItem[]);
    } catch {
      toast.error("Gagal memuat master shift.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadShifts();
  }, []);

  function handleOpenCreate() {
    setEditingShift(null);
    setForm({
      name: "",
      startTime: "07:00",
      endTime: "15:00",
      crossesMidnight: false,
      color: "#2B9E93",
      type: "REGULAR",
    });
    setOpenModal(true);
  }

  function handleOpenEdit(shift: ShiftItem) {
    setEditingShift(shift);
    setForm({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      crossesMidnight: shift.crossesMidnight,
      color: shift.color,
      type: shift.type as "REGULAR" | "STANDBY",
    });
    setOpenModal(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      let res;
      if (editingShift) {
        res = await updateShift(editingShift.id, form);
      } else {
        res = await createShift(form);
      }

      if (res.success) {
        toast.success(
          editingShift
            ? "Shift berhasil diperbarui!"
            : "Shift baru berhasil ditambahkan!"
        );
        setOpenModal(false);
        loadShifts();
      } else {
        toast.error(res.error || "Gagal menyimpan shift.");
      }
    });
  }

  async function handleToggle(id: string) {
    const res = await toggleShiftActive(id);
    if (res.success) {
      toast.success("Status shift diperbarui.");
      loadShifts();
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Hapus master shift "${name}"? Shift yang sudah memiliki riwayat absensi tidak dapat dihapus.`)) {
      return;
    }

    const res = await deleteShift(id);
    if (res.success) {
      toast.success("Shift berhasil dihapus.");
      loadShifts();
    } else {
      toast.error(res.error || "Gagal menghapus shift.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Ala PosyMart */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Master Shift Kedai
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-light text-brand-dark">
              {shifts.length} Jenis Shift
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Atur jenis shift kerja fleksibel (Pagi, Sore, Middle Standby) dan jam operasional kedai
          </p>
        </div>
        <Button
          onClick={handleOpenCreate}
          className="bg-brand-primary hover:bg-brand-dark text-white gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs"
        >
          <Plus className="w-4 h-4" /> Tambah Shift Baru
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center p-16">
          <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {shifts.map((shift) => (
            <div
              key={shift.id}
              className={`rounded-2xl border p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${
                shift.isActive
                  ? "bg-white border-slate-200/80"
                  : "bg-slate-50/70 border-slate-200/60 opacity-80"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-lg shadow-2xs shrink-0"
                      style={{ backgroundColor: shift.color }}
                    />
                    <h3 className="text-base font-bold text-slate-900">{shift.name}</h3>
                  </div>
                  {shift.type === "STANDBY" ? (
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs font-semibold">
                      Cadangan / Standby
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] text-xs font-semibold">
                      Reguler
                    </Badge>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center text-slate-500 shadow-2xs border border-slate-200/60">
                      <Clock className="w-4 h-4 text-brand-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {shift.startTime} – {shift.endTime} WIB
                      </p>
                      <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                        Jam Kerja Karyawan
                      </p>
                    </div>
                  </div>
                  {shift.crossesMidnight && (
                    <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold">
                      +1 hari
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleToggle(shift.id)}
                  className="text-xs rounded-xl px-2.5 h-8 font-medium"
                >
                  {shift.isActive ? (
                    <span className="text-emerald-600 flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> Nonaktif
                    </span>
                  )}
                </Button>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-xl border-slate-200 text-slate-600 hover:text-slate-900"
                    onClick={() => handleOpenEdit(shift)}
                    title="Edit shift"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                    onClick={() => handleDelete(shift.id, shift.name)}
                    title="Hapus shift"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Shift Sesuai Tema Hijau Login (Solid & Tanpa Border Hitam) */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              {editingShift ? "Edit Jam Shift" : "Tambah Shift Baru"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <label htmlFor="shiftName" className="text-xs font-bold text-slate-700">
                Nama Shift *
              </label>
              <input
                id="shiftName"
                placeholder="Contoh: Pagi, Sore, Middle Standby"
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="startTime" className="text-xs font-bold text-slate-700">
                  Jam Mulai (WIB) *
                </label>
                <input
                  id="startTime"
                  type="time"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                    colorScheme: "dark",
                  }}
                  className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="endTime" className="text-xs font-bold text-slate-700">
                  Jam Selesai (WIB) *
                </label>
                <input
                  id="endTime"
                  type="time"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                    colorScheme: "dark",
                  }}
                  className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="shiftType" className="text-xs font-bold text-slate-700">
                  Tipe Shift
                </label>
                <select
                  id="shiftType"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                  }}
                  className="w-full h-11 px-3.5 rounded-xl text-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs cursor-pointer"
                  value={form.type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      type: e.target.value as "REGULAR" | "STANDBY",
                    })
                  }
                >
                  <option value="REGULAR" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>
                    Reguler (Wajib Hadir)
                  </option>
                  <option value="STANDBY" style={{ backgroundColor: "#0b5d38", color: "#ffffff" }}>
                    Middle (Cadangan / Darurat)
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="shiftColor" className="text-xs font-bold text-slate-700">
                  Warna Label
                </label>
                <div
                  style={{
                    backgroundColor: "#0b5d38",
                    border: "none",
                  }}
                  className="flex items-center gap-2.5 h-11 px-3 rounded-xl shadow-xs"
                >
                  <input
                    type="color"
                    id="shiftColor"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="w-7 h-7 rounded-lg border-0 cursor-pointer p-0 bg-transparent shrink-0"
                  />
                  <span className="text-xs text-white font-mono font-bold">
                    {form.color}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="crossesMidnight"
                checked={form.crossesMidnight}
                onChange={(e) =>
                  setForm({ ...form, crossesMidnight: e.target.checked })
                }
                className="w-4 h-4 rounded text-[#0b5d38] focus:ring-[#0b5d38] accent-[#0b5d38] cursor-pointer"
              />
              <label htmlFor="crossesMidnight" className="text-xs text-slate-700 cursor-pointer font-medium select-none">
                Shift melewati tengah malam (misal 18:00 – 02:00)
              </label>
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
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan Shift
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
