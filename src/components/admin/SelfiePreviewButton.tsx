"use client";

import { useState } from "react";
import { Camera } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SelfiePreviewButtonProps {
  src: string;
  employeeName: string;
  subtitle?: string;
}

export default function SelfiePreviewButton({
  src,
  employeeName,
  subtitle,
}: SelfiePreviewButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 mx-auto bg-slate-100 shadow-2xs hover:ring-2 hover:ring-[#0b5d38] transition-all cursor-pointer block"
        title={`Lihat foto selfie ${employeeName}`}
      >
        <img
          src={src}
          alt={`Selfie ${employeeName}`}
          className="w-full h-full object-cover"
        />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          style={{ backgroundColor: "#ffffff" }}
          className="sm:max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl border-0 ring-0 outline-none"
        >
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0b5d38]" />
              Foto Absen Masuk: {employeeName}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-1">
            {subtitle && (
              <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
            )}
            <div className="rounded-2xl overflow-hidden bg-slate-100 shadow-inner">
              <img
                src={src}
                alt={`Selfie ${employeeName}`}
                className="w-full max-h-[65vh] object-contain mx-auto"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
