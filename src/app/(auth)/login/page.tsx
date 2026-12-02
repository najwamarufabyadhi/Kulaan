"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

function LiveClock() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!time) {
    return (
      <div style={{ textAlign: "center" }} className="text-center">
        <div
          style={{
            fontSize: "3.75rem",
            fontWeight: 900,
            color: "#000000",
            letterSpacing: "-0.025em",
            fontVariantNumeric: "tabular-nums",
          }}
          className="text-5xl sm:text-6xl font-extrabold text-black tracking-tight tabular-nums"
        >
          --:--:--
        </div>
        <div
          style={{
            fontSize: "1rem",
            fontWeight: 700,
            color: "#000000",
            marginTop: "0.5rem",
          }}
          className="text-sm sm:text-base font-bold text-black mt-2"
        >
          Memuat waktu...
        </div>
      </div>
    );
  }

  const timeString = format(time, "HH:mm:ss");
  const dateString = format(time, "EEEE, d - MMMM - yyyy", { locale: localeId });

  return (
    <div style={{ textAlign: "center", userSelect: "none" }} className="text-center select-none">
      {/* Jam Digital Realtime Sesuai Referensi Gambar */}
      <h1
        style={{
          fontSize: "clamp(3rem, 7vw, 4.25rem)",
          fontWeight: 900,
          color: "#000000",
          letterSpacing: "-0.03em",
          lineHeight: 1,
          fontVariantNumeric: "tabular-nums",
          margin: 0,
        }}
        className="text-5xl sm:text-6xl md:text-7xl font-black text-black tracking-tight tabular-nums leading-none"
      >
        {timeString}
      </h1>
      {/* Tanggal Hari Ini (Hari, D - MMMM - YYYY) */}
      <p
        style={{
          fontSize: "1.05rem",
          fontWeight: 700,
          color: "#000000",
          marginTop: "0.6rem",
          marginBottom: "0",
        }}
        className="text-sm sm:text-base font-bold text-black mt-2.5"
      >
        {dateString}
      </p>
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusMsg = searchParams.get("status");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const identifier = (form.get("username") as string) || "";
    const password = (form.get("password") as string) || "";

    try {
      // Login terpadu di server (mendukung username maupun email tanpa membocorkan email ke browser)
      const res = await fetch("/api/auth/login-identifier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const payload = await res.json();

      if (!res.ok || !payload?.success) {
        setError(payload?.error || "Username atau password salah.");
        setLoading(false);
        return;
      }

      const user = payload.user;

      if (user?.status === "PENDING") {
        setError("Akun Anda sedang menunggu persetujuan Admin / Owner Kedai.");
        setLoading(false);
        return;
      }
      if (user?.status === "REJECTED") {
        setError("Pendaftaran akun Anda ditolak oleh admin.");
        setLoading(false);
        return;
      }
      if (user?.status === "INACTIVE") {
        setError("Akun Anda telah dinonaktifkan. Hubungi admin.");
        setLoading(false);
        return;
      }

      toast.success(`Selamat datang, ${user?.name}!`);
      router.push(user?.role === "ADMIN" ? "/admin" : "/absen");
      router.refresh();
    } catch (err: any) {
      console.error("Login submit error:", err);
      setError(err?.message || "Terjadi kesalahan sistem. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function handleForgotPassword(e: React.MouseEvent) {
    e.preventDefault();
    toast.info("Silakan hubungi Admin / Owner Kedai untuk mereset kata sandi Anda.");
  }

  const pillInputStyle: React.CSSProperties = {
    width: "100%",
    backgroundColor: "#0b5d38",
    color: "#ffffff",
    borderRadius: "9999px",
    height: "3rem",
    paddingLeft: "1.5rem",
    paddingRight: "1.5rem",
    fontSize: "0.925rem",
    fontWeight: 500,
    border: "none",
    outline: "none",
    boxSizing: "border-box",
  };

  const pillButtonStyle: React.CSSProperties = {
    width: "100%",
    backgroundColor: "#0b5d38",
    color: "#ffffff",
    fontWeight: 700,
    height: "3rem",
    borderRadius: "9999px",
    fontSize: "0.95rem",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginTop: "0.5rem",
    boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
  };

  return (
    <div style={{ width: "100%" }} className="w-full">
      {/* Jam & Tanggal Digital Realtime */}
      <LiveClock />

      {/* Logo Brand (Menggantikan teks Kedai Kopi) */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          marginTop: "1rem",
          marginBottom: "1.5rem",
        }}
        className="flex justify-center mt-4 mb-6"
      >
        <img
          src="/logo-full-green.png"
          alt="Logo Kedai Kopi"
          style={{
            height: "2.75rem",
            width: "auto",
            objectFit: "contain",
          }}
          className="h-11 w-auto object-contain"
        />
      </div>

      {/* Pesan Peringatan / Error */}
      {statusMsg === "pending" && (
        <div
          style={{
            backgroundColor: "#fef3c7",
            border: "1px solid #fde68a",
            color: "#92400e",
            padding: "0.75rem",
            borderRadius: "0.75rem",
            fontSize: "0.8rem",
            textAlign: "center",
            marginBottom: "1rem",
          }}
        >
          Akun Anda sedang menunggu persetujuan admin sebelum dapat digunakan.
        </div>
      )}
      {statusMsg === "inactive" && (
        <div
          style={{
            backgroundColor: "#fee2e2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            padding: "0.75rem",
            borderRadius: "0.75rem",
            fontSize: "0.8rem",
            textAlign: "center",
            marginBottom: "1rem",
          }}
        >
          Akun Anda nonaktif. Hubungi admin kedai.
        </div>
      )}
      {error && (
        <div
          style={{
            backgroundColor: "#fee2e2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            padding: "0.75rem",
            borderRadius: "0.75rem",
            fontSize: "0.8rem",
            textAlign: "center",
            marginBottom: "1rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Form Input Sesuai Referensi Gambar (Pill Hijau Tua) */}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }} className="space-y-3.5">
        <div>
          <input
            id="username"
            name="username"
            type="text"
            placeholder="Masukkan username"
            required
            autoComplete="username"
            disabled={loading}
            style={pillInputStyle}
            className="w-full bg-[#0b5d38] text-white placeholder:text-emerald-100/70 rounded-full h-11 sm:h-12 px-6 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400 border-0 transition-all"
          />
        </div>

        <div>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="Masukkan password"
            required
            autoComplete="current-password"
            disabled={loading}
            style={pillInputStyle}
            className="w-full bg-[#0b5d38] text-white placeholder:text-emerald-100/70 rounded-full h-11 sm:h-12 px-6 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400 border-0 transition-all"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={pillButtonStyle}
          className="w-full bg-[#0b5d38] hover:bg-[#08482b] active:scale-[0.99] text-white font-bold h-11 sm:h-12 rounded-full text-sm sm:text-base shadow-md transition-all flex items-center justify-center cursor-pointer mt-1"
        >
          {loading ? (
            <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              Memproses...
            </span>
          ) : (
            "Login"
          )}
        </button>
      </form>

      {/* Link Bawah Sesuai Referensi */}
      <div style={{ textAlign: "center", marginTop: "1.25rem" }} className="text-center mt-5 space-y-1">
        <p
          style={{ fontSize: "0.8rem", color: "#1e293b", margin: 0 }}
          className="text-[11px] sm:text-xs text-slate-800 font-medium"
        >
          Belum punya akun?{" "}
          <Link
            href="/daftar"
            style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none" }}
            className="text-blue-600 hover:text-blue-700 font-semibold hover:underline"
          >
            Daftar sebagai Pegawai
          </Link>
        </p>
        <button
          type="button"
          onClick={handleForgotPassword}
          style={{
            fontSize: "0.75rem",
            color: "#3b82f6",
            background: "none",
            border: "none",
            cursor: "pointer",
            marginTop: "0.25rem",
            textDecoration: "underline",
          }}
          className="text-[11px] sm:text-xs text-blue-500 hover:text-blue-700 hover:underline block mx-auto cursor-pointer font-medium"
        >
          Lupa Password?
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        borderRadius: "1.5rem",
        boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        padding: "2.5rem 2rem",
        maxWidth: "32rem",
        width: "100%",
        margin: "0 auto",
        boxSizing: "border-box",
      }}
      className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-6 sm:p-10 md:p-12 w-full max-w-lg mx-auto"
    >
      <Suspense
        fallback={
          <div style={{ padding: "2rem", textAlign: "center", color: "#64748b" }}>
            Memuat form...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
