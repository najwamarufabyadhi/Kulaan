"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ChecklistItem } from "@/lib/constants/checklist";

async function requireAuth() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    throw new Error("Unauthorized: Silakan login terlebih dahulu.");
  }
  return session.user;
}

// 1. Ambil checklist untuk absensi tertentu
export async function getAttendanceChecklists(attendanceId: string) {
  await requireAuth();

  const logs = await prisma.shiftChecklistLog.findMany({
    where: { attendanceId },
  });

  return logs.map((log) => ({
    ...log,
    items: JSON.parse(log.items) as ChecklistItem[],
  }));
}

// 2. Simpan atau perbarui pengisian checklist
export async function submitShiftChecklist(params: {
  attendanceId: string;
  type: "OPENING" | "CLOSING";
  items: ChecklistItem[];
}) {
  const user = await requireAuth();

  if (!params.items || params.items.length === 0) {
    return { success: false, error: "Daftar checklist tidak boleh kosong." };
  }

  const attendance = await prisma.attendance.findUnique({
    where: { id: params.attendanceId },
  });

  if (!attendance) {
    return { success: false, error: "Rekaman absensi tidak ditemukan." };
  }

  // Cek apakah sudah pernah mengisi checklist tipe ini
  const existing = await prisma.shiftChecklistLog.findFirst({
    where: {
      attendanceId: params.attendanceId,
      type: params.type,
    },
  });

  let result;
  if (existing) {
    result = await prisma.shiftChecklistLog.update({
      where: { id: existing.id },
      data: {
        items: JSON.stringify(params.items),
        completedAt: new Date(),
        completedBy: user.id,
      },
    });
  } else {
    result = await prisma.shiftChecklistLog.create({
      data: {
        attendanceId: params.attendanceId,
        type: params.type,
        items: JSON.stringify(params.items),
        completedAt: new Date(),
        completedBy: user.id,
      },
    });
  }

  revalidatePath("/absen");
  revalidatePath("/admin/absensi");
  return { success: true, data: result };
}
