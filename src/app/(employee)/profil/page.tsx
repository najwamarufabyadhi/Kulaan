"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getMyProfile, updateMyProfile } from "@/server/actions/profile";
import { authClient, signOut } from "@/lib/auth-client";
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
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { formatDateShort } from "@/lib/time";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

const greenInputStyle: React.CSSProperties = {
  backgroundColor: "#0b5d38",
  color: "#ffffff",
  border: "none",
  outline: "none",
};

export default function EmployeeProfilPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [profile, setProfile] = useState<any>(null);
  const [form, setForm] = useState({
    name: "",
    username: "",
    phone: "",
    bankName: "",
    bankAccount: "",
    image: null as string | null,
  });

  // Modal Ubah Password
  const [openPassModal, setOpenPassModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await getMyProfile();
        setProfile(data);
        setForm({
          name: data.name || "",
          username: data.username || "",
          phone: data.phone || "",
          bankName: data.bankName || "",
          bankAccount: data.bankAccount || "",
          image: data.image || null,
        });
      } catch {
        toast.error("Gagal memuat data profil.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Crop center square
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        setForm((prev) => ({ ...prev, image: dataUrl }));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateMyProfile(form);
      if (res.success) {
        toast.success("Profil berhasil disimpan!");
        router.refresh();
      } else {
        toast.error(res.error || "Gagal memperbarui profil.");
      }
    });
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi password baru tidak cocok.");
      return;
    }
    setChangingPass(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        toast.error(
          error.message || "Gagal mengubah password. Pastikan password lama benar."
        );
      } else {
        toast.success("Password berhasil diperbarui!");
        setOpenPassModal(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      toast.error("Terjadi kesalahan saat mengubah password.");
    } finally {
      setChangingPass(false);
    }
  }

  async function handleLogout() {
    if (confirm("Apakah kamu yakin ingin keluar dari akun karyawan?")) {
      await signOut();
      router.push("/login");
      router.refresh();
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
      </div>
    );
  }

  const initials = (form.name || profile?.email || "K")
    .split(" ")
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-4 pb-6">
      {/* 1. Hero Kartu Profil & Foto Avatar */}
      <div
        style={{ backgroundColor: "#0b5d38" }}
        className="rounded-2xl sm:rounded-3xl p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row items-center gap-4"
      >
        <div className="relative shrink-0">
          {form.image ? (
            <img
              src={form.image}
              alt={form.name}
              className="w-20 h-20 rounded-full object-cover border-2 border-white/80 shadow-sm"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-white/20 border-2 border-white/80 flex items-center justify-center text-2xl font-black tracking-wide">
              {initials}
            </div>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white text-[#0b5d38] flex items-center justify-center shadow-md hover:bg-emerald-50 transition-colors cursor-pointer"
            title="Ganti Foto Profil"
          >
            <Camera className="w-4 h-4" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarPick}
            className="hidden"
          />
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="text-lg sm:text-xl font-black tracking-tight truncate">
              {form.name || profile?.name}
            </h1>
            <Badge className="bg-emerald-400/20 text-emerald-100 border-emerald-300/30 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Aktif
            </Badge>
          </div>
          <p className="text-xs text-emerald-100/90 font-semibold mt-0.5">
            {profile?.position || "Barista Kedai"} • {profile?.email}
          </p>
          <p className="text-[11px] text-emerald-200/75 mt-1">
            Bergabung sejak {profile?.createdAt ? formatDateShort(profile.createdAt) : "-"}
          </p>

          {form.image && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, image: null }))}
              className="inline-flex items-center gap-1 text-[11px] text-emerald-200 hover:text-white mt-2 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Hapus Foto
            </button>
          )}
        </div>
      </div>

      {/* 2. Form Pengaturan Data Pribadi & Rekening */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <User className="w-4 h-4 text-[#0b5d38]" />
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            Data Pribadi &amp; Rekening Gaji
          </h2>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pName" className="text-xs font-bold text-slate-700">
            Nama Lengkap *
          </Label>
          <input
            id="pName"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Nama lengkap kamu"
            style={greenInputStyle}
            className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="pUsername" className="text-xs font-bold text-slate-700">
              Username Login
            </Label>
            <input
              id="pUsername"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="misal: agus"
              style={greenInputStyle}
              className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pPhone" className="text-xs font-bold text-slate-700">
              Nomor HP / WhatsApp
            </Label>
            <input
              id="pPhone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0812xxxxxxxx"
              style={greenInputStyle}
              className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium font-mono focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="pBank" className="text-xs font-bold text-slate-700">
              Nama Bank / E-Wallet
            </Label>
            <input
              id="pBank"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              placeholder="Contoh: BCA / Mandiri / SeaBank"
              style={greenInputStyle}
              className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pRek" className="text-xs font-bold text-slate-700">
              Nomor Rekening
            </Label>
            <input
              id="pRek"
              value={form.bankAccount}
              onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
              placeholder="Nomor rekening penerima gaji"
              style={greenInputStyle}
              className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-mono font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending}
            style={{
              backgroundColor: "#0b5d38",
              color: "#ffffff",
              border: "none",
            }}
            className="w-full h-11 rounded-xl text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Simpan Perubahan Profil
          </button>
        </div>
      </form>

      {/* 3. Info Pekerjaan & Tarif Payroll (Read-Only) */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#0b5d38]" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Info Jabatan &amp; Tarif Saya
            </h2>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
            Diatur Admin
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50">
            <span className="text-slate-400 block text-[11px] font-medium">Posisi / Jabatan</span>
            <span className="font-bold text-slate-900 mt-0.5 block">
              {profile?.position || "Barista Kedai"}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50">
            <span className="text-slate-400 block text-[11px] font-medium">Tarif per Shift</span>
            <span className="font-bold text-[#0b5d38] font-mono mt-0.5 block">
              {formatRupiah(profile?.shiftRate ?? 100000)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50">
            <span className="text-slate-400 block text-[11px] font-medium">Bonus Standby</span>
            <span className="font-bold text-emerald-700 font-mono mt-0.5 block">
              +{formatRupiah(profile?.standbyBonus ?? 50000)}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50">
            <span className="text-slate-400 block text-[11px] font-medium">Potongan Telat/Mnt</span>
            <span className="font-bold text-slate-700 font-mono mt-0.5 block">
              {formatRupiah(profile?.latePenaltyPerMin ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Keamanan & Akun */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <ShieldCheck className="w-4 h-4 text-[#0b5d38]" />
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            Keamanan &amp; Akun
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setOpenPassModal(true)}
            className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-[#0b5d38]" />
            Ubah Password
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="h-11 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar dari Akun
          </button>
        </div>
      </div>

      {/* Modal Ubah Password */}
      <Dialog open={openPassModal} onOpenChange={setOpenPassModal}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2 tracking-tight">
              <KeyRound className="w-5 h-5 text-[#0b5d38]" />
              Ubah Password Saya
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleChangePassword} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="profCurrPass" className="text-xs font-bold text-slate-700">
                Password Lama *
              </Label>
              <input
                id="profCurrPass"
                type="password"
                required
                placeholder="Masukkan password saat ini"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                style={greenInputStyle}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profNewPass" className="text-xs font-bold text-slate-700">
                Password Baru * (Min. 8 karakter)
              </Label>
              <input
                id="profNewPass"
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={greenInputStyle}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profConfPass" className="text-xs font-bold text-slate-700">
                Konfirmasi Password Baru *
              </Label>
              <input
                id="profConfPass"
                type="password"
                required
                minLength={8}
                placeholder="Ulangi password baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                style={greenInputStyle}
                className="w-full h-11 px-4 rounded-xl text-white placeholder:text-white/60 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-[#08482b] transition-all shadow-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOpenPassModal(false)}
                className="rounded-xl h-11 px-5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={changingPass}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                }}
                className="rounded-xl h-11 px-6 text-xs font-bold text-white shadow-md hover:bg-[#08482b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {changingPass && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Simpan Password
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
