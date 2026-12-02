"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getEmployees,
  approveEmployee,
  rejectEmployee,
  toggleEmployeeStatus,
  createEmployeeManual,
  resetEmployeePassword,
  deleteEmployee,
} from "@/server/actions/employees";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  UserPlus,
  CheckCircle,
  XCircle,
  KeyRound,
  Power,
  Loader2,
  Mail,
  Phone,
  Briefcase,
  Users,
  Trash2,
  AlertTriangle,
} from "lucide-react";

interface EmployeeItem {
  id: string;
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  position: string | null;
  status: "PENDING" | "ACTIVE" | "REJECTED" | "INACTIVE";
  createdAt: Date;
  _count: {
    assignments: number;
    attendances: number;
  };
}

export default function KaryawanPage() {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<string>("ALL");
  const [isPending, startTransition] = useTransition();

  // Modals
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [openResetModal, setOpenResetModal] = useState<EmployeeItem | null>(null);
  const [openDeleteModal, setOpenDeleteModal] = useState<EmployeeItem | null>(null);

  // Forms
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    username: "",
    phone: "",
    position: "",
    password: "",
  });

  const [newPassword, setNewPassword] = useState("");

  async function loadData() {
    try {
      const data = await getEmployees();
      setEmployees(data as unknown as EmployeeItem[]);
    } catch {
      toast.error("Gagal memuat data karyawan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredEmployees = employees.filter((emp) => {
    if (tab === "ALL") return true;
    return emp.status === tab;
  });

  const pendingCount = employees.filter((e) => e.status === "PENDING").length;

  function handleApprove(id: string, name: string) {
    startTransition(async () => {
      const res = await approveEmployee(id);
      if (res.success) {
        toast.success(`Akun ${name} disetujui! Karyawan sekarang bisa login.`);
        loadData();
      } else {
        toast.error("Gagal menyetujui akun.");
      }
    });
  }

  function handleReject(id: string, name: string) {
    if (!confirm(`Tolak pendaftaran akun ${name}?`)) return;
    startTransition(async () => {
      const res = await rejectEmployee(id);
      if (res.success) {
        toast.info(`Akun ${name} ditolak.`);
        loadData();
      } else {
        toast.error("Gagal menolak akun.");
      }
    });
  }

  function handleToggleStatus(id: string, name: string) {
    startTransition(async () => {
      const res = await toggleEmployeeStatus(id);
      if (res.success) {
        toast.success(`Status akun ${name} diubah menjadi ${res.status}`);
        loadData();
      }
    });
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createEmployeeManual(createForm);
      if (res.success) {
        toast.success("Karyawan baru berhasil ditambahkan!");
        setOpenCreateModal(false);
        setCreateForm({
          name: "",
          email: "",
          username: "",
          phone: "",
          position: "",
          password: "",
        });
        loadData();
      } else {
        toast.error(res.error || "Gagal membuat karyawan.");
      }
    });
  }

  function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!openResetModal) return;

    startTransition(async () => {
      const res = await resetEmployeePassword(openResetModal.id, newPassword);
      if (res.success) {
        toast.success(`Password untuk ${openResetModal.name} berhasil direset!`);
        setOpenResetModal(null);
        setNewPassword("");
      } else {
        toast.error(res.error || "Gagal reset password.");
      }
    });
  }

  function handleConfirmDelete() {
    if (!openDeleteModal) return;
    startTransition(async () => {
      const res = await deleteEmployee(openDeleteModal.id);
      if (res.success) {
        toast.success(`Karyawan ${openDeleteModal.name} berhasil dihapus.`);
        setOpenDeleteModal(null);
        loadData();
      } else {
        toast.error(res.error || "Gagal menghapus karyawan.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Ala Kulaan / Kedai Kopi */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Data Pegawai
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0b5d38]">
              {employees.length} Total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Persetujuan pendaftaran akun baru, tambah akun manual, dan kelola status staf kedai
          </p>
        </div>
        <Button
          onClick={() => setOpenCreateModal(true)}
          style={{ backgroundColor: "#0b5d38" }}
          className="hover:bg-[#08482b] text-white gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-xs cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Tambah Karyawan Manual
        </Button>
      </div>

      {/* Tabs Filter (Simetris & Bersih) */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs w-full overflow-x-auto">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="bg-transparent p-0 flex h-auto gap-1 border-0">
            <TabsTrigger
              value="ALL"
              className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=active]:bg-brand-primary data-[state=active]:text-white transition-all"
            >
              Semua ({employees.length})
            </TabsTrigger>
            <TabsTrigger
              value="PENDING"
              className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=active]:bg-amber-500 data-[state=active]:text-white transition-all flex items-center gap-1.5"
            >
              Menunggu Persetujuan
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] bg-amber-600 text-white rounded-full">
                  {pendingCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="ACTIVE"
              className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=active]:bg-brand-primary data-[state=active]:text-white transition-all"
            >
              Aktif
            </TabsTrigger>
            <TabsTrigger
              value="INACTIVE"
              className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=active]:bg-brand-primary data-[state=active]:text-white transition-all"
            >
              Nonaktif
            </TabsTrigger>
            <TabsTrigger
              value="REJECTED"
              className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=active]:bg-brand-primary data-[state=active]:text-white transition-all"
            >
              Ditolak
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {loading ? (
        <div className="flex justify-center p-16">
          <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400 text-sm shadow-xs">
          Tidak ada data karyawan pada kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEmployees.map((emp) => (
            <div
              key={emp.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-brand-light text-brand-dark flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                      {emp.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm leading-tight">
                        {emp.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1 font-medium">
                        <Briefcase className="w-3 h-3 text-slate-400" />
                        {emp.position || "Staff Kedai"}
                      </p>
                    </div>
                  </div>

                  <div>
                    {emp.status === "ACTIVE" && (
                      <Badge className="bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] text-xs font-semibold">
                        Aktif
                      </Badge>
                    )}
                    {emp.status === "PENDING" && (
                      <Badge className="bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] text-xs font-semibold">
                        Pending
                      </Badge>
                    )}
                    {emp.status === "INACTIVE" && (
                      <Badge variant="secondary" className="text-xs">Nonaktif</Badge>
                    )}
                    {emp.status === "REJECTED" && (
                      <Badge variant="destructive" className="text-xs">Ditolak</Badge>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                  {emp.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{emp.phone}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Tombol aksi khusus PENDING */}
              {emp.status === "PENDING" && (
                <div className="flex gap-2 pt-4 mt-4 border-t border-slate-100">
                  <Button
                    size="sm"
                    onClick={() => handleApprove(emp.id, emp.name)}
                    disabled={isPending}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs rounded-xl h-9 font-semibold shadow-xs"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Setujui
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleReject(emp.id, emp.name)}
                    disabled={isPending}
                    className="flex-1 text-red-600 border-red-200 hover:bg-red-50 text-xs gap-1.5 rounded-xl h-9 font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Tolak
                  </Button>
                </div>
              )}

              {/* Tombol aksi untuk ACTIVE / INACTIVE / REJECTED */}
              {emp.status !== "PENDING" && (
                <div className="flex items-center justify-between gap-1.5 pt-4 mt-4 border-t border-slate-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleStatus(emp.id, emp.name)}
                    className="text-xs text-slate-500 hover:text-slate-900 rounded-xl px-2.5 h-8 font-medium cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5 mr-1" />
                    {emp.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setOpenResetModal(emp)}
                      className="text-xs gap-1.5 text-slate-700 border-slate-200 rounded-xl px-2.5 h-8 font-semibold shadow-2xs cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-slate-400" /> Reset Pass
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setOpenDeleteModal(emp)}
                      className="h-8 w-8 rounded-xl border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Hapus Karyawan Permanen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Karyawan Manual */}
      <Dialog open={openCreateModal} onOpenChange={setOpenCreateModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Tambah Karyawan Manual
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="mName" className="text-xs font-bold text-slate-700">
                Nama Lengkap *
              </Label>
              <input
                id="mName"
                placeholder="Misal: Joko Anwar"
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm({ ...createForm, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mEmail" className="text-xs font-bold text-slate-700">
                Email *
              </Label>
              <input
                id="mEmail"
                type="email"
                placeholder="joko@kedaikopi.com"
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                value={createForm.email}
                onChange={(e) =>
                  setCreateForm({ ...createForm, email: e.target.value })
                }
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mPos" className="text-xs font-bold text-slate-700">
                  Posisi / Jabatan
                </Label>
                <input
                  id="mPos"
                  placeholder="Barista"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                  }}
                  className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                  value={createForm.position}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, position: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mPhone" className="text-xs font-bold text-slate-700">
                  Nomor HP
                </Label>
                <input
                  id="mPhone"
                  placeholder="08123456789"
                  style={{
                    backgroundColor: "#0b5d38",
                    color: "#ffffff",
                    border: "none",
                    outline: "none",
                  }}
                  className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                  value={createForm.phone}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, phone: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mPass" className="text-xs font-bold text-slate-700">
                Password Awal *
              </Label>
              <input
                id="mPass"
                type="password"
                placeholder="Minimal 8 karakter"
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm({ ...createForm, password: e.target.value })
                }
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
                onClick={() => setOpenCreateModal(false)}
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
                Simpan & Aktifkan
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Reset Password */}
      <Dialog
        open={!!openResetModal}
        onOpenChange={(open) => !open && setOpenResetModal(null)}
      >
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Reset Password: {openResetModal?.name}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="newPass" className="text-xs font-bold text-slate-700">
                Password Baru *
              </Label>
              <input
                id="newPass"
                type="password"
                placeholder="Minimal 8 karakter"
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
                onClick={() => setOpenResetModal(null)}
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
                Simpan Password Baru
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Karyawan */}
      <Dialog
        open={!!openDeleteModal}
        onOpenChange={(open) => !open && setOpenDeleteModal(null)}
      >
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2 tracking-tight">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              Hapus Karyawan Permanen
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2 text-xs sm:text-sm text-slate-600">
            <p>
              Apakah Anda yakin ingin menghapus akun{" "}
              <strong className="text-slate-900">{openDeleteModal?.name}</strong>?
            </p>
            <div className="p-3.5 rounded-xl bg-red-50 text-red-700 text-xs font-medium">
              Tindakan ini akan menghapus data akun, jadwal shift, serta riwayat absensi karyawan tersebut secara permanen. Jika hanya ingin menghentikan akses sementara, gunakan tombol <strong>Nonaktifkan</strong>.
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
              onClick={() => setOpenDeleteModal(null)}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleConfirmDelete}
              style={{
                backgroundColor: "#dc2626",
                color: "#ffffff",
                border: "none",
              }}
              className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-red-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              {isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Ya, Hapus Permanen
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
