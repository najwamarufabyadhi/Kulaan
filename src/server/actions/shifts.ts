"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { shiftSchema } from "@/lib/validators";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized: Hanya admin yang dapat mengakses.");
  }
  return session.user;
}

export async function getShifts() {
  await requireAdmin();
  return prisma.shift.findMany({
    orderBy: { startTime: "asc" },
  });
}

export async function createShift(formData: unknown) {
  await requireAdmin();

  const validated = shiftSchema.safeParse(formData);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data shift tidak valid",
    };
  }

  // Cek apakah crossesMidnight otomatis
  const [sh, sm] = validated.data.startTime.split(":").map(Number);
  const [eh, em] = validated.data.endTime.split(":").map(Number);
  const crosses = validated.data.crossesMidnight || (eh < sh || (eh === sh && em < sm));

  await prisma.shift.create({
    data: {
      ...validated.data,
      crossesMidnight: crosses,
    },
  });

  revalidatePath("/admin/shift");
  revalidatePath("/admin/jadwal");
  return { success: true };
}

export async function updateShift(id: string, formData: unknown) {
  await requireAdmin();

  const validated = shiftSchema.safeParse(formData);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data shift tidak valid",
    };
  }

  const [sh, sm] = validated.data.startTime.split(":").map(Number);
  const [eh, em] = validated.data.endTime.split(":").map(Number);
  const crosses = validated.data.crossesMidnight || (eh < sh || (eh === sh && em < sm));

  await prisma.shift.update({
    where: { id },
    data: {
      ...validated.data,
      crossesMidnight: crosses,
    },
  });

  revalidatePath("/admin/shift");
  revalidatePath("/admin/jadwal");
  return { success: true };
}

export async function toggleShiftActive(id: string) {
  await requireAdmin();

  const shift = await prisma.shift.findUnique({ where: { id } });
  if (!shift) return { success: false, error: "Shift tidak ditemukan" };

  await prisma.shift.update({
    where: { id },
    data: { isActive: !shift.isActive },
  });

  revalidatePath("/admin/shift");
  return { success: true };
}

export async function deleteShift(id: string) {
  await requireAdmin();

  // Cek apakah sudah pernah digunakan pada ShiftAssignment
  const assignmentCount = await prisma.shiftAssignment.count({
    where: { shiftId: id },
  });

  if (assignmentCount > 0) {
    return {
      success: false,
      error: "Shift tidak bisa dihapus permanen karena sudah pernah ditugaskan ke karyawan. Nonaktifkan saja shift ini.",
    };
  }

  await prisma.shift.delete({ where: { id } });

  revalidatePath("/admin/shift");
  revalidatePath("/admin/jadwal");
  return { success: true };
}

