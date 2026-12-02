"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, LogOut } from "lucide-react";
import { authClient, signOut } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface EmployeeHeaderProps {
  user: { name?: string | null; email: string; position?: string | null };
}

export default function EmployeeHeader({ user }: EmployeeHeaderProps) {
  const router = useRouter();
  const [time, setTime] = useState("");
  const [openPassModal, setOpenPassModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    }
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  async function handleLogout() {
    if (confirm("Apakah kamu yakin ingin keluar dari akun karyawan?")) {
      await signOut();
      router.push("/login");
      router.refresh();
    }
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
        toast.error(error.message || "Gagal mengubah password. Pastikan password lama benar.");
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

  // Ambil inisial nama
  const initials = (user.name || user.email || "K")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header
      style={{ backgroundColor: "#0b5d38" }}
      className="sticky top-0 z-40 text-white shadow-md border-b border-[#08482b]"
    >
      <div className="max-w-md md:max-w-xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Sisi Kiri: Logo Kulaan + Profil Karyawan */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo-icon-white.png"
            alt="kulaan"
            className="w-9 h-9 object-contain shrink-0"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-bold text-white leading-tight truncate max-w-[140px] sm:max-w-[200px]">
                {user.name || "Karyawan"}
              </p>
            </div>
            <p className="text-[11px] text-emerald-100/85 font-medium leading-tight mt-0.5 truncate">
              {user.position || "Barista"} •{" "}
              <span className="text-white font-semibold">{time || "kulaan"}</span>
            </p>
          </div>
        </div>

        {/* Sisi Kanan: Ubah Password & Logout */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setOpenPassModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-all border border-white/15 cursor-pointer"
            title="Ubah Password"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Password</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-red-600/90 hover:border-red-600 text-white text-xs font-semibold transition-all shadow-2xs border border-white/15 cursor-pointer"
            title="Keluar"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      {/* Modal Ubah Password Mandiri */}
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
              <Label htmlFor="currPass" className="text-xs font-bold text-slate-700">
                Password Lama *
              </Label>
              <input
                id="currPass"
                type="password"
                required
                placeholder="Masukkan password saat ini"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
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
              <Label htmlFor="newEmpPass" className="text-xs font-bold text-slate-700">
                Password Baru * (Min. 8 karakter)
              </Label>
              <input
                id="newEmpPass"
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
              <Label htmlFor="confEmpPass" className="text-xs font-bold text-slate-700">
                Konfirmasi Password Baru *
              </Label>
              <input
                id="confEmpPass"
                type="password"
                required
                minLength={8}
                placeholder="Ulangi password baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                style={{
                  backgroundColor: "#0b5d38",
                  color: "#ffffff",
                  border: "none",
                  outline: "none",
                }}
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
    </header>
  );
}
