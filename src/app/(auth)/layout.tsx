import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login | kulaan",
  description: "Sistem absensi dan tata kelola karyawan kedai kopi",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        backgroundColor: "#0b5d38",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
      className="min-h-screen bg-[#0b5d38] flex items-center justify-center p-4 relative select-none font-sans"
    >
      {children}
    </div>
  );
}
