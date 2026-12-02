import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatTime, formatDateShort } from "@/lib/time";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.role !== "ADMIN") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const userId = searchParams.get("userId");

  const whereClause: any = {};
  if (userId && userId !== "ALL") whereClause.userId = userId;

  if (startDate || endDate) {
    whereClause.assignment = {};
    if (startDate) {
      const s = new Date(startDate);
      s.setHours(0, 0, 0, 0);
      whereClause.assignment.date = { ...(whereClause.assignment.date || {}), gte: s };
    }
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      whereClause.assignment.date = { ...(whereClause.assignment.date || {}), lte: e };
    }
  }

  const attendances = await prisma.attendance.findMany({
    where: whereClause,
    include: {
      user: true,
      assignment: { include: { shift: true } },
    },
    orderBy: { submittedAt: "desc" },
  });

  // Susun CSV
  const headersRow = [
    "Tanggal",
    "Nama Karyawan",
    "Posisi",
    "Shift",
    "Jam Shift",
    "Status",
    "Jam Masuk",
    "Jam Pulang",
    "Menit Telat",
    "Total Jam Kerja (Menit)",
    "Jarak GPS Masuk (m)",
    "Keterangan / Alasan",
  ];

  const rows = attendances.map((a) => {
    const shift = a.assignment.shift;
    return [
      `"${formatDateShort(a.assignment.date)}"`,
      `"${a.user.name}"`,
      `"${a.user.position || "-"}"`,
      `"${shift.name}"`,
      `"${shift.startTime} - ${shift.endTime}"`,
      `"${a.status}"`,
      `"${a.clockInAt ? formatTime(a.clockInAt) : "-"}"`,
      `"${a.clockOutAt ? formatTime(a.clockOutAt) : "-"}"`,
      a.lateMinutes ?? 0,
      a.workedMinutes ?? 0,
      a.clockInDistanceM ? Math.round(a.clockInDistanceM) : "-",
      `"${(a.note || "").replace(/"/g, '""')}"`,
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headersRow.join(","), ...rows].join("\r\n");

  const filename = `rekap-absensi-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

