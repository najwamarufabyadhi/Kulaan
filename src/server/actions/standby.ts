"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { callStandbySchema, respondStandbySchema } from "@/lib/validators";
import { addMinutes } from "date-fns";
import { todayWIB } from "@/lib/time";

async function requireUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) throw new Error("Unauthorized");
  return session.user;
}

export async function getStandbyData() {
  const user = await requireUser();
  const today = todayWIB();

  const [calls, middleAssignments, activeRegularAssignments, setting] = await Promise.all([
    prisma.standbyCall.findMany({
      include: {
        caller: { select: { name: true } },
        standbyAssignment: {
          include: {
            user: true,
            shift: true,
          },
        },
        replacedAttendance: {
          include: {
            user: true,
            assignment: { include: { shift: true } },
          },
        },
      },
      orderBy: { calledAt: "desc" },
      take: 20,
    }),
    // Karyawan yang terjadwal shift STANDBY hari ini
    prisma.shiftAssignment.findMany({
      where: {
        date: today,
        shift: { type: "STANDBY" },
      },
      include: {
        user: true,
        shift: true,
        standbyCall: true,
      },
    }),
    // Karyawan reguler hari ini
    prisma.shiftAssignment.findMany({
      where: {
        date: today,
        shift: { type: "REGULAR" },
      },
      include: {
        user: true,
        shift: true,
        attendance: true,
      },
    }),
    prisma.setting.findFirst(),
  ]);

  return {
    calls,
    middleAssignments,
    activeRegularAssignments,
    setting,
    isAdmin: user.role === "ADMIN",
  };
}

export async function createStandbyCall(params: {
  standbyAssignmentId: string;
  replacedAttendanceId?: string;
  reason: string;
}) {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new Error("Hanya admin yang dapat memanggil standby.");

  const validated = callStandbySchema.safeParse(params);
  if (!validated.success) {
    return { success: false, error: validated.error.issues[0]?.message || "Data tidak valid" };
  }

  const setting = await prisma.setting.findFirst();
  const timeoutMinutes = setting?.standbyResponseMinutes ?? 15;
  const timeoutAt = addMinutes(new Date(), timeoutMinutes);

  // Jika ada replacedAttendance, tandai statusnya menjadi EMERGENCY (Berhalangan darurat)
  if (validated.data.replacedAttendanceId) {
    const existingAtt = await prisma.attendance.findUnique({
      where: { id: validated.data.replacedAttendanceId },
    });

    if (existingAtt && existingAtt.clockInAt && !existingAtt.clockOutAt) {
      const now = new Date();
      const worked = Math.max(0, Math.round((now.getTime() - existingAtt.clockInAt.getTime()) / (1000 * 60)));
      await prisma.attendance.update({
        where: { id: existingAtt.id },
        data: {
          status: "EMERGENCY",
          clockOutAt: now,
          workedMinutes: worked,
          note: `Digantikan Standby: ${validated.data.reason}`,
        },
      });
    }
  }

  await prisma.standbyCall.create({
    data: {
      standbyAssignmentId: validated.data.standbyAssignmentId,
      replacedAttendanceId: validated.data.replacedAttendanceId || null,
      calledBy: user.id,
      reason: validated.data.reason,
      status: "CALLED",
      responseTimeoutAt: timeoutAt,
    },
  });

  revalidatePath("/admin/darurat");
  revalidatePath("/admin");
  revalidatePath("/absen");
  return { success: true };
}

export async function respondStandby(params: {
  standbyCallId: string;
  response: "ACCEPTED" | "DECLINED";
}) {
  const user = await requireUser();

  const validated = respondStandbySchema.safeParse(params);
  if (!validated.success) {
    return { success: false, error: "Pilihan respons tidak valid." };
  }

  const call = await prisma.standbyCall.findUnique({
    where: { id: validated.data.standbyCallId },
    include: { standbyAssignment: true },
  });

  if (!call) return { success: false, error: "Panggilan tidak ditemukan." };
  if (call.standbyAssignment.userId !== user.id && user.role !== "ADMIN") {
    return { success: false, error: "Unauthorized." };
  }

  await prisma.standbyCall.update({
    where: { id: call.id },
    data: {
      status: validated.data.response,
      respondedAt: new Date(),
    },
  });

  revalidatePath("/absen");
  revalidatePath("/admin/darurat");
  revalidatePath("/admin");
  return { success: true };
}

export async function cancelStandbyCall(callId: string) {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new Error("Unauthorized.");

  await prisma.standbyCall.update({
    where: { id: callId },
    data: { status: "CANCELLED" },
  });

  revalidatePath("/admin/darurat");
  return { success: true };
}

