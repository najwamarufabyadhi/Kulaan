"use client";

import { useEffect, useState, useTransition } from "react";
import { getSettings, updateSettings } from "@/server/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { MapPin, Navigation, Save, Loader2, Store, Clock, ShieldAlert } from "lucide-react";

export default function PengaturanPage() {
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [detectingGps, setDetectingGps] = useState(false);

  const [form, setForm] = useState({
    storeName: "Kedai Kopi Senja",
    storeLat: -6.2088,
    storeLng: 106.8456,
    radiusMeters: 100,
    lateToleranceMinutes: 10,
    earlyClockInMinutes: 30,
    maxGpsAccuracyMeters: 100,
    standbyResponseMinutes: 15,
    requireIzinNote: false,
  });

  useEffect(() => {
    async function load() {
      try {
        const s = await getSettings();
        if (s) {
          setForm({
            storeName: s.storeName,
            storeLat: s.storeLat ?? -6.2088,
            storeLng: s.storeLng ?? 106.8456,
            radiusMeters: s.radiusMeters,
            lateToleranceMinutes: s.lateToleranceMinutes,
            earlyClockInMinutes: s.earlyClockInMinutes,
            maxGpsAccuracyMeters: s.maxGpsAccuracyMeters,
            standbyResponseMinutes: s.standbyResponseMinutes,
            requireIzinNote: s.requireIzinNote,
          });
        }
      } catch {
        toast.error("Gagal memuat pengaturan.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function handleGetLocation() {
    if (!navigator.geolocation) {
      toast.error("Browser tidak mendukung GPS.");
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          storeLat: Number(pos.coords.latitude.toFixed(6)),
          storeLng: Number(pos.coords.longitude.toFixed(6)),
        }));
        toast.success(
          `Titik kedai dideteksi! (Akurasi: ±${Math.round(pos.coords.accuracy)}m)`
        );
        setDetectingGps(false);
      },
      (err) => {
        toast.error(`Gagal baca GPS: ${err.message}`);
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSettings(form);
      if (res.success) {
        toast.success("Pengaturan berhasil disimpan!");
      } else {
        toast.error(res.error || "Gagal menyimpan.");
      }
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Ala PosyMart */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Pengaturan Kedai
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-light text-brand-dark">
              Konfigurasi Sistem
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kelola lokasi GPS kedai, radius geofencing, dan aturan toleransi absensi
          </p>
        </div>
        <Button
          onClick={handleSubmit}
          disabled={isPending}
          className="bg-brand-primary hover:bg-brand-dark text-white gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold shadow-xs"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Simpan Semua Pengaturan
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Layout Simetris 2 Kolom (Symmetric Grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Kolom Kiri: Identitas & Lokasi GPS */}
          <div className="space-y-6">
            {/* Card 1: Identitas Kedai */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center text-brand-dark">
                  <Store className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Identitas Kedai</h3>
                  <p className="text-xs text-slate-400">Nama toko yang tampil pada aplikasi</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="storeName" className="text-xs font-semibold text-slate-700">
                  Nama Kedai *
                </Label>
                <Input
                  id="storeName"
                  value={form.storeName}
                  onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                  className="rounded-xl h-10 border-slate-200 font-medium"
                  required
                />
              </div>
            </div>

            {/* Card 2: Lokasi & Geofencing */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center text-brand-dark">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Titik GPS & Geofencing</h3>
                    <p className="text-xs text-slate-400">Validasi lokasi presisi saat karyawan clock-in</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGetLocation}
                  disabled={detectingGps}
                  className="gap-1.5 text-xs font-semibold rounded-xl text-brand-primary border-brand-primary/30 hover:bg-brand-light h-8"
                >
                  {detectingGps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Navigation className="w-3.5 h-3.5" />
                  )}
                  Deteksi GPS
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="storeLat" className="text-xs font-semibold text-slate-700">Latitude</Label>
                  <Input
                    id="storeLat"
                    type="number"
                    step="0.000001"
                    className="rounded-xl h-10 border-slate-200 font-mono text-xs"
                    value={form.storeLat}
                    onChange={(e) =>
                      setForm({ ...form, storeLat: parseFloat(e.target.value) || 0 })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="storeLng" className="text-xs font-semibold text-slate-700">Longitude</Label>
                  <Input
                    id="storeLng"
                    type="number"
                    step="0.000001"
                    className="rounded-xl h-10 border-slate-200 font-mono text-xs"
                    value={form.storeLng}
                    onChange={(e) =>
                      setForm({ ...form, storeLng: parseFloat(e.target.value) || 0 })
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="radiusMeters" className="text-xs font-semibold text-slate-700">
                    Radius Geofence (meter)
                  </Label>
                  <Input
                    id="radiusMeters"
                    type="number"
                    min={10}
                    max={1000}
                    className="rounded-xl h-10 border-slate-200"
                    value={form.radiusMeters}
                    onChange={(e) =>
                      setForm({ ...form, radiusMeters: parseInt(e.target.value) || 100 })
                    }
                    required
                  />
                  <p className="text-[11px] text-slate-400">Standar: 100 meter</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxGpsAccuracyMeters" className="text-xs font-semibold text-slate-700">
                    Maks. Akurasi GPS (m)
                  </Label>
                  <Input
                    id="maxGpsAccuracyMeters"
                    type="number"
                    min={10}
                    max={500}
                    className="rounded-xl h-10 border-slate-200"
                    value={form.maxGpsAccuracyMeters}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxGpsAccuracyMeters: parseInt(e.target.value) || 100,
                      })
                    }
                    required
                  />
                  <p className="text-[11px] text-slate-400">Filter fake/lemah GPS</p>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Aturan Waktu & Standby */}
          <div className="space-y-6">
            {/* Card 3: Aturan Waktu Absensi */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center text-brand-dark">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Aturan Jam & Toleransi</h3>
                  <p className="text-xs text-slate-400">Penentuan status ON_TIME, LATE, dan window absen</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="lateToleranceMinutes" className="text-xs font-semibold text-slate-700">
                    Toleransi Keterlambatan (menit)
                  </Label>
                  <Input
                    id="lateToleranceMinutes"
                    type="number"
                    min={0}
                    max={60}
                    className="rounded-xl h-10 border-slate-200"
                    value={form.lateToleranceMinutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lateToleranceMinutes: parseInt(e.target.value) || 0,
                      })
                    }
                    required
                  />
                  <p className="text-[11px] text-slate-400">
                    Misal 10 menit: Shift 07:00, absen 07:10 tetap Tepat Waktu. Lewat 07:10 dihitung Telat.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="earlyClockInMinutes" className="text-xs font-semibold text-slate-700">
                    Window Absen Masuk Dibuka (menit sebelum shift)
                  </Label>
                  <Input
                    id="earlyClockInMinutes"
                    type="number"
                    min={0}
                    max={120}
                    className="rounded-xl h-10 border-slate-200"
                    value={form.earlyClockInMinutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        earlyClockInMinutes: parseInt(e.target.value) || 30,
                      })
                    }
                    required
                  />
                  <p className="text-[11px] text-slate-400">
                    Default 30 menit sebelum jam shift dimulai.
                  </p>
                </div>
              </div>
            </div>

            {/* Card 4: Standby Darurat */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-orange-700">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Panggilan Darurat & Standby</h3>
                  <p className="text-xs text-slate-400">Aturan waktu konfirmasi saat admin memanggil staff standby</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="standbyResponseMinutes" className="text-xs font-semibold text-slate-700">
                  Batas Waktu Respons Standby (menit)
                </Label>
                <Input
                  id="standbyResponseMinutes"
                  type="number"
                  min={1}
                  max={60}
                  className="rounded-xl h-10 border-slate-200"
                  value={form.standbyResponseMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      standbyResponseMinutes: parseInt(e.target.value) || 15,
                    })
                  }
                  required
                />
                <p className="text-[11px] text-slate-400">
                  Waktu bagi karyawan cadangan untuk merespons tombol "Terima (Berangkat)" di HP mereka.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Symmetrical Save Bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <p className="text-xs text-slate-500 font-medium">
            Perubahan pengaturan akan langsung aktif untuk semua proses validasi absensi.
          </p>
          <Button
            type="submit"
            disabled={isPending}
            className="bg-brand-primary hover:bg-brand-dark text-white gap-2 rounded-xl px-6 py-2.5 text-xs font-semibold shadow-xs"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Simpan Pengaturan
          </Button>
        </div>
      </form>
    </div>
  );
}
