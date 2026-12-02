"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";
import Link from "next/link";
import { registerSchema } from "@/lib/validators";

export default function DaftarPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setGlobalError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const values = {
      name: form.get("name") as string,
      email: form.get("email") as string,
      username: form.get("username") as string,
      phone: form.get("phone") as string,
      password: form.get("password") as string,
      confirmPassword: form.get("confirmPassword") as string,
    };

    // Validasi client-side
    const result = registerSchema.safeParse(values);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach((err) => {
        const field = String(err.path[0] ?? "");
        if (field && !fieldErrors[field]) fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
      });

      if (error) {
        setGlobalError(error.message || "Gagal mendaftar. Coba lagi.");
        return;
      }

      if (data) {
        setSuccess(true);
        toast.success("Pendaftaran berhasil! Menunggu persetujuan admin.");
      }
    } catch {
      setGlobalError("Terjadi kesalahan. Coba lagi nanti.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-8 sm:p-10 w-full max-w-lg mx-auto text-center space-y-4">
        <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-700">
          <CheckCircle className="w-9 h-9" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Pendaftaran Terkirim!</h2>
        <p className="text-sm text-slate-600">
          Akun Anda telah berhasil dibuat dengan status <strong>Menunggu Persetujuan Admin</strong>. Anda dapat login setelah disetujui oleh Owner / Admin Kedai.
        </p>
        <div className="pt-2">
          <Button
            className="w-full bg-[#0b5d38] hover:bg-[#08482b] text-white font-bold h-12 rounded-full text-sm"
            onClick={() => router.push("/login")}
          >
            Kembali ke Halaman Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-6 sm:p-10 w-full max-w-lg mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-xl sm:text-2xl font-black text-[#0b5d38] tracking-wider uppercase">
          Daftar Pegawai
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Pendaftaran karyawan baru membutuhkan persetujuan admin kedai
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Nama Lengkap */}
        <div className="space-y-1">
          <Label htmlFor="name" className="text-xs font-semibold text-slate-700">
            Nama Lengkap *
          </Label>
          <Input
            id="name"
            name="name"
            placeholder="Misal: Joko Anwar"
            className="rounded-xl h-10 border-slate-200 text-xs"
            required
            disabled={loading}
          />
          {errors.name && <p className="text-xs text-red-500">{errors.name}</p>}
        </div>

        {/* Email */}
        <div className="space-y-1">
          <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
            Email *
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="joko@email.com"
            className="rounded-xl h-10 border-slate-200 text-xs"
            required
            disabled={loading}
          />
          {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
        </div>

        {/* Username & No HP */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="username" className="text-xs font-semibold text-slate-700">
              Username
            </Label>
            <Input
              id="username"
              name="username"
              placeholder="joko123"
              className="rounded-xl h-10 border-slate-200 text-xs"
              disabled={loading}
            />
            {errors.username && <p className="text-xs text-red-500">{errors.username}</p>}
          </div>

          <div className="space-y-1">
            <Label htmlFor="phone" className="text-xs font-semibold text-slate-700">
              Nomor HP
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="08123456789"
              className="rounded-xl h-10 border-slate-200 text-xs"
              disabled={loading}
            />
            {errors.phone && <p className="text-xs text-red-500">{errors.phone}</p>}
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1">
          <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
            Password *
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Min 8 karakter, ada huruf kapital & angka"
            className="rounded-xl h-10 border-slate-200 text-xs"
            required
            disabled={loading}
          />
          {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
        </div>

        {/* Konfirmasi Password */}
        <div className="space-y-1">
          <Label htmlFor="confirmPassword" className="text-xs font-semibold text-slate-700">
            Konfirmasi Password *
          </Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            placeholder="Ulangi password"
            className="rounded-xl h-10 border-slate-200 text-xs"
            required
            disabled={loading}
          />
          {errors.confirmPassword && (
            <p className="text-xs text-red-500">{errors.confirmPassword}</p>
          )}
        </div>

        {globalError && (
          <Alert className="border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-700 text-xs">
              {globalError}
            </AlertDescription>
          </Alert>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#0b5d38] hover:bg-[#08482b] text-white font-bold h-11 sm:h-12 rounded-full text-sm shadow-md transition-all flex items-center justify-center cursor-pointer mt-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Mendaftarkan...
            </>
          ) : (
            "Daftar Sekarang"
          )}
        </button>
      </form>

      <p className="text-center text-xs text-slate-700 mt-4">
        Sudah punya akun?{" "}
        <Link href="/login" className="text-blue-600 hover:underline font-semibold">
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}
