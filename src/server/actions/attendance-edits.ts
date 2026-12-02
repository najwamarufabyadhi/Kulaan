"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { correctAttendanceSchema } from "@/lib/validators";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized: Hanya admin yang dapat mengakses.");
  }
  return session.user;
}

export async function getAttendancesList(filters?: {
  startDate?: string;
  endDate?: string;
  userId?: string;
  status?: string;
}) {
  await requireAdmin();

  const whereClause: any = {};

  if (filters?.userId && filters.userId !== "ALL") {
    whereClause.userId = filters.userId;
  }

  if (filters?.status && filters.status !== "ALL") {
    whereClause.status = filters.status;
  }

  if (filters?.startDate || filters?.endDate) {
    whereClause.assignment = {};
    if (filters.startDate) {
      const s = new Date(filters.startDate);
      s.setHours(0, 0, 0, 0);
      whereClause.assignment.date = { ...(whereClause.assignment.date || {}), gte: s };
    }
    if (filters.endDate) {
      const e = new Date(filters.endDate);
      e.setHours(23, 59, 59, 999);
      whereClause.assignment.date = { ...(whereClause.assignment.date || {}), lte: e };
    }
  }

  return prisma.attendance.findMany({
    where: whereClause,
    include: {
      user: {
        select: { id: true, name: true, position: true, email: true },
      },
      assignment: {
        include: { shift: true },
      },
      checklists: true,
      edits: {
        include: {
          editor: {
            select: { name: true },
          },
        },
        orderBy: { editedAt: "desc" },
      },
    },
    orderBy: { submittedAt: "desc" },
  });
}

export async function correctAttendance(formData: unknown) {
  const admin = await requireAdmin();

  const validated = correctAttendanceSchema.safeParse(formData);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data koreksi tidak valid.",
    };
  }

  const existing = await prisma.attendance.findUnique({
    where: { id: validated.data.attendanceId },
  });

  if (!existing) {
    return { success: false, error: "Data absensi tidak ditemukan." };
  }

  // Rekam snapshot lama untuk audit log
  const oldValue = JSON.stringify({
    status: existing.status,
    clockInAt: existing.clockInAt,
    clockOutAt: existing.clockOutAt,
    workedMinutes: existing.workedMinutes,
    note: existing.note,
  });

  const updateData: any = {};
  if (validated.data.status) updateData.status = validated.data.status;
  if (validated.data.note !== undefined) updateData.note = validated.data.note;
  if (validated.data.clockInAt) updateData.clockInAt = new Date(validated.data.clockInAt);
  if (validated.data.clockOutAt) updateData.clockOutAt = new Date(validated.data.clockOutAt);

  // Jika waktu diperbarui, hitung ulang workedMinutes
  const clockIn = updateData.clockInAt || existing.clockInAt;
  const clockOut = updateData.clockOutAt || existing.clockOutAt;
  if (clockIn && clockOut) {
    const diff = Math.max(0, Math.round((clockOut.getTime() - clockIn.getTime()) / (1000 * 60)));
    updateData.workedMinutes = diff;
  }

  const newValue = JSON.stringify(updateData);

  // Jalankan update & catat audit log dalam satu transaksi
  await prisma.$transaction([
    prisma.attendance.update({
      where: { id: existing.id },
      data: updateData,
    }),
    prisma.attendanceEdit.create({
      data: {
        attendanceId: existing.id,
        editedBy: admin.id,
        oldValue,
        newValue,
        reason: validated.data.reason,
      },
    }),
  ]);

  revalidatePath("/admin/absensi");
  revalidatePath("/admin");
  return { success: true };
}

