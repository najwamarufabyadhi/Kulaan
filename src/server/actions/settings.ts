"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { settingSchema } from "@/lib/validators";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized: Hanya admin yang dapat mengakses.");
  }
  return session.user;
}

export async function getSettings() {
  await requireAdmin();

  let setting = await prisma.setting.findFirst();
  if (!setting) {
    setting = await prisma.setting.create({
      data: {
        storeName: "Kedai Kopi",
        radiusMeters: 100,
        lateToleranceMinutes: 10,
        earlyClockInMinutes: 30,
        maxGpsAccuracyMeters: 100,
        standbyResponseMinutes: 15,
        requireIzinNote: false,
      },
    });
  }
  return setting;
}

export async function updateSettings(data: unknown) {
  await requireAdmin();

  const validated = settingSchema.safeParse(data);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data pengaturan tidak valid",
    };
  }

  const existing = await prisma.setting.findFirst();
  if (existing) {
    await prisma.setting.update({
      where: { id: existing.id },
      data: validated.data,
    });
  } else {
    await prisma.setting.create({
      data: validated.data,
    });
  }

  revalidatePath("/admin/pengaturan");
  revalidatePath("/admin");
  return { success: true };
}

