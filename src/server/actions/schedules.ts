"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startOfWeek, endOfWeek, addDays, format } from "date-fns";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized: Hanya admin yang dapat mengakses.");
  }
  return session.user;
}

export async function getWeeklySchedule(startDateStr: string) {
  await requireAdmin();

  const start = new Date(startDateStr);
  start.setHours(0, 0, 0, 0);
  const end = addDays(start, 6);
  end.setHours(23, 59, 59, 999);

  const [employees, shifts, assignments] = await Promise.all([
    prisma.user.findMany({
      where: { role: "EMPLOYEE", status: "ACTIVE" },
      select: { id: true, name: true, position: true },
      orderBy: { name: "asc" },
    }),
    prisma.shift.findMany({
      where: { isActive: true },
      orderBy: { startTime: "asc" },
    }),
    prisma.shiftAssignment.findMany({
      where: {
        date: {
          gte: start,
          lte: end,
        },
      },
      include: {
        shift: true,
        attendance: true,
      },
    }),
  ]);

  return { employees, shifts, assignments };
}

export async function assignShift(params: {
  userId: string;
  shiftId: string;
  dateStr: string; // "YYYY-MM-DD"
  note?: string;
}) {
  const admin = await requireAdmin();

  const date = new Date(params.dateStr);
  date.setHours(0, 0, 0, 0);

  // Cek apakah penugasan sudah ada
  const existing = await prisma.shiftAssignment.findUnique({
    where: {
      userId_date_shiftId: {
        userId: params.userId,
        date,
        shiftId: params.shiftId,
      },
    },
  });

  if (existing) {
    return { success: false, error: "Karyawan sudah ditugaskan pada shift ini di tanggal tersebut." };
  }

  await prisma.shiftAssignment.create({
    data: {
      userId: params.userId,
      shiftId: params.shiftId,
      date,
      note: params.note || null,
      createdBy: admin.id,
    },
  });

  revalidatePath("/admin/jadwal");
  revalidatePath("/admin");
  return { success: true };
}

export async function removeShiftAssignment(assignmentId: string) {
  await requireAdmin();

  // Cek apakah sudah ada data absensi
  const attendance = await prisma.attendance.findUnique({
    where: { assignmentId },
  });

  if (attendance) {
    return {
      success: false,
      error: "Penugasan tidak dapat dihapus karena sudah memiliki rekaman absensi.",
    };
  }

  await prisma.shiftAssignment.delete({
    where: { id: assignmentId },
  });

  revalidatePath("/admin/jadwal");
  return { success: true };
}

export async function copyPreviousWeekSchedule(targetMondayStr: string) {
  const admin = await requireAdmin();

  const targetMonday = new Date(targetMondayStr);
  targetMonday.setHours(0, 0, 0, 0);
  const prevMonday = addDays(targetMonday, -7);
  const prevSunday = addDays(targetMonday, -1);
  prevSunday.setHours(23, 59, 59, 999);

  // Ambil penugasan minggu sebelumnya
  const prevAssignments = await prisma.shiftAssignment.findMany({
    where: {
      date: {
        gte: prevMonday,
        lte: prevSunday,
      },
    },
  });

  if (prevAssignments.length === 0) {
    return { success: false, error: "Tidak ada jadwal di minggu sebelumnya untuk disalin." };
  }

  let createdCount = 0;
  for (const assign of prevAssignments) {
    // Hitung offset hari dari senin sebelumnya
    const dayOffset = Math.round(
      (assign.date.getTime() - prevMonday.getTime()) / (1000 * 60 * 60 * 24)
    );
    const targetDate = addDays(targetMonday, dayOffset);
    targetDate.setHours(0, 0, 0, 0);

    try {
      await prisma.shiftAssignment.upsert({
        where: {
          userId_date_shiftId: {
            userId: assign.userId,
            shiftId: assign.shiftId,
            date: targetDate,
          },
        },
        update: {},
        create: {
          userId: assign.userId,
          shiftId: assign.shiftId,
          date: targetDate,
          note: assign.note,
          createdBy: admin.id,
        },
      });
      createdCount++;
    } catch {
      // Abaikan jika bentrok
    }
  }

  revalidatePath("/admin/jadwal");
  return { success: true, count: createdCount };
}

export async function getMyMonthlySchedule(year: number, month: number) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) throw new Error("Unauthorized");

  const start = new Date(year, month - 1, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(year, month, 0);
  end.setHours(23, 59, 59, 999);

  return prisma.shiftAssignment.findMany({
    where: {
      userId: session.user.id,
      date: {
        gte: start,
        lte: end,
      },
    },
    include: {
      shift: true,
      attendance: true,
    },
    orderBy: { date: "asc" },
  });
}
