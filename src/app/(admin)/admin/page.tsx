import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateShort, formatTime } from "@/lib/time";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  CheckCircle,
  Clock,
  AlertCircle,
  Coffee,
  XCircle,
  MapPin,
  Calendar,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import LiveClockGreen from "@/components/admin/LiveClockGreen";
import SelfiePreviewButton from "@/components/admin/SelfiePreviewButton";

export const metadata: Metadata = { title: "Dashboard Kehadiran" };

export default async function AdminDashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Ambil data penugasan, absensi hari ini, dan permohonan tukar shift
  const [assignments, pendingUsersCount, standbyCount, pendingSwapsCount] = await Promise.all([
    prisma.shiftAssignment.findMany({
      where: {
        date: today,
      },
      include: {
        user: true,
        shift: true,
        attendance: {
          include: {
            checklists: true,
          },
        },
      },
      orderBy: {
        shift: { startTime: "asc" },
      },
    }),
    prisma.user.count({ where: { status: "PENDING" } }),
    prisma.shiftAssignment.count({
      where: {
        date: today,
        shift: { type: "STANDBY" },
      },
    }),
    (prisma as any).shiftSwapRequest?.count
      ? (prisma as any).shiftSwapRequest.count({
          where: {
            adminStatus: "PENDING",
            targetStatus: "ACCEPTED",
          },
        })
      : Promise.resolve(0),
  ]);

  // Hitung metrik kehadiran
  let hadirOnTime = 0;
  let hadirLate = 0;
  let permitCount = 0;
  let sickCount = 0;
  let belumAbsenCount = 0;

  assignments.forEach((a) => {
    if (!a.attendance) {
      belumAbsenCount++;
    } else if (a.attendance.status === "ON_TIME") {
      hadirOnTime++;
    } else if (a.attendance.status === "LATE") {
      hadirLate++;
    } else if (a.attendance.status === "PERMIT") {
      permitCount++;
    } else if (a.attendance.status === "SICK") {
      sickCount++;
    }
  });

  const stats = [
    {
      label: "Tepat Waktu",
      value: hadirOnTime,
      icon: CheckCircle,
      color: "text-[#10B981]",
      bg: "bg-[#DCFCE7]",
      sub: "Hadir on-time",
      trend: `${assignments.length > 0 ? Math.round((hadirOnTime / assignments.length) * 100) : 0}% hadir`,
    },
    {
      label: "Terlambat",
      value: hadirLate,
      icon: Clock,
      color: "text-[#F59E0B]",
      bg: "bg-[#FEF3C7]",
      sub: "Lewat toleransi",
      trend: `${hadirLate} orang`,
    },
    {
      label: "Izin & Sakit",
      value: permitCount + sickCount,
      icon: Coffee,
      color: "text-[#0284C7]",
      bg: "bg-[#E0F2FE]",
      sub: `Izin: ${permitCount} • Sakit: ${sickCount}`,
      trend: "Laporan masuk",
    },
    {
      label: "Belum Absen",
      value: belumAbsenCount,
      icon: Users,
      color: "text-[#64748B]",
      bg: "bg-[#F1F5F9]",
      sub: "Menunggu clock-in",
      trend: `Dari total ${assignments.length}`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Alert Akun Pending (Bila Ada) */}
      {pendingUsersCount > 0 && (
        <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-2xl shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-amber-950 font-medium">
                Ada <strong>{pendingUsersCount} pendaftaran akun karyawan baru</strong> menunggu persetujuan Anda.
              </p>
              <p className="text-[11px] text-amber-700">
                Karyawan tidak bisa login sebelum disetujui admin.
              </p>
            </div>
          </div>
          <Link
            href="/admin/karyawan"
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition-colors shadow-xs shrink-0"
          >
            Tinjau Sekarang
          </Link>
        </div>
      )}

      {/* Alert Permohonan Tukar Shift Menunggu Approval */}
      {pendingSwapsCount > 0 && (
        <div className="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-200 rounded-2xl shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-[#0b5d38] shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-emerald-950 font-medium">
                Ada <strong>{pendingSwapsCount} permohonan tukar shift barista</strong> menunggu persetujuan Anda.
              </p>
              <p className="text-[11px] text-emerald-700">
                Kedua rekan barista sudah sepakat dan menunggu konfirmasi akhir admin.
              </p>
            </div>
          </div>
          <Link
            href="/admin/jadwal"
            style={{ backgroundColor: "#0b5d38" }}
            className="px-4 py-2 text-white rounded-xl text-xs font-semibold hover:bg-[#08482b] transition-colors shadow-xs shrink-0"
          >
            Tinjau Tukar Shift
          </Link>
        </div>
      )}

      {/* Grid 4 Kartu Metrik Kehadiran */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center ${s.color} shadow-xs`}
              >
                <s.icon className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                {s.trend}
              </span>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{s.value}</p>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 mt-0.5">{s.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Kartu Utama: Data Absensi (Sesuai Referensi Gambar) */}
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/90 p-6 sm:p-8 space-y-6">
        {/* Jam Realtime Hijau di Pojok Kiri Atas Kartu Sesuai Gambar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <div>
            <LiveClockGreen />
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
              Data Absensi
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/absensi"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 text-[#0b5d38] hover:bg-[#0b5d38] hover:text-white transition-all shadow-2xs"
            >
              Lihat Laporan Lengkap <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Tabel Data Absensi dengan Header Hijau Solid Sesuai Referensi Gambar */}
        <div className="rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[680px]">
              <thead style={{ backgroundColor: "#0b5d38" }} className="text-white text-[11px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-3">Nama</th>
                  <th className="py-3 px-2.5">Tanggal</th>
                  <th className="py-3 px-2.5">Shift</th>
                  <th className="py-3 px-2.5">Masuk</th>
                  <th className="py-3 px-2.5">Pulang</th>
                  <th className="py-3 px-2.5">Status Masuk</th>
                  <th className="py-3 px-2.5">Status Pulang</th>
                  <th className="py-3 px-2.5 text-center">Status</th>
                  <th className="py-3 px-2.5 text-center">SOP Bar</th>
                  <th className="py-3 px-2.5">Keterangan</th>
                  <th className="py-3 px-2.5 text-center">Foto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-8 text-center text-slate-400 text-xs">
                      Belum ada jadwal penugasan shift untuk hari ini.
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => {
                    const att = a.attendance;
                    const isLate = att?.status === "LATE";
                    const isOnTime = att?.status === "ON_TIME";

                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {a.user.name}
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-mono text-xs">
                          {formatDateShort(a.date)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          <span
                            className="inline-block px-2 py-0.5 rounded text-[11px] text-white font-medium"
                            style={{ backgroundColor: a.shift.color }}
                          >
                            {a.shift.name}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-slate-800">
                          {att?.clockInAt ? formatTime(att.clockInAt) : "-"}
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-slate-800">
                          {att?.clockOutAt ? formatTime(att.clockOutAt) : "-"}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {!att ? (
                            <span className="text-slate-400">Belum Masuk</span>
                          ) : isOnTime ? (
                            <span className="text-emerald-700 font-medium">Hadir Tepat Waktu</span>
                          ) : isLate ? (
                            <span className="text-amber-700 font-medium">Terlambat ({att.lateMinutes} menit)</span>
                          ) : att.status === "SICK" ? (
                            <span className="text-purple-700 font-medium">Sakit</span>
                          ) : att.status === "PERMIT" ? (
                            <span className="text-blue-700 font-medium">Izin</span>
                          ) : (
                            att.status
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {att?.clockOutAt ? (
                            <span className="text-emerald-700 font-medium">Absen Pulang Berhasil</span>
                          ) : att?.clockInAt ? (
                            <span className="text-slate-400">Sedang Bertugas</span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {!att ? (
                            <Badge variant="outline" className="text-slate-400 border-slate-200 text-[11px]">
                              Belum
                            </Badge>
                          ) : att.status === "ON_TIME" ? (
                            <Badge className="bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] text-[11px] font-semibold">
                              hadir
                            </Badge>
                          ) : att.status === "LATE" ? (
                            <Badge className="bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] text-[11px] font-semibold">
                              telat
                            </Badge>
                          ) : att.status === "SICK" ? (
                            <Badge className="bg-[#F3E8FF] text-[#7E22CE] border-[#E9D5FF] text-[11px] font-semibold">
                              sakit
                            </Badge>
                          ) : att.status === "PERMIT" ? (
                            <Badge className="bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] text-[11px] font-semibold">
                              izin
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[11px]">{att.status}</Badge>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {att?.checklists && att.checklists.length > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              {att.checklists.length} SOP Selesai
                            </span>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 italic">
                          {att?.note || "-"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {att?.selfieInPath ? (
                            <SelfiePreviewButton
                              src={att.selfieInPath}
                              employeeName={a.user.name}
                              subtitle={`${formatDateShort(a.date)} • Shift ${a.shift.name}${att.clockInAt ? ` • Masuk ${formatTime(att.clockInAt)} WIB` : ""}`}
                            />
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Filter Bawah: Pemilih Tanggal & Tombol Tampilkan Hijau Sesuai Gambar */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-3">
          <input
            type="date"
            defaultValue={new Date().toISOString().split("T")[0]}
            className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium text-slate-800 shadow-2xs focus:ring-2 focus:ring-[#0b5d38]"
          />
          <Link
            href="/admin/absensi"
            style={{ backgroundColor: "#0b5d38" }}
            className="w-full sm:w-auto px-8 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm hover:bg-[#08482b] transition-all shadow-md text-center"
          >
            Tampilkan
          </Link>
        </div>
      </div>
    </div>
  );
}
