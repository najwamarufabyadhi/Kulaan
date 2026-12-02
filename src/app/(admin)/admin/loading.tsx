import { Loader2 } from "lucide-react";

export default function AdminLoading() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-slate-500">
      <Loader2 className="w-8 h-8 animate-spin text-[#0b5d38]" />
      <p className="text-xs font-semibold">Memuat halaman...</p>
    </div>
  );
}
