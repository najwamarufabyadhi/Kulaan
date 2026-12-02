"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validateGeoLocation } from "@/lib/geo";
import { saveImageDataUrl } from "@/lib/storage";
import { computeLateMinutes, computeWorkedMinutes, todayWIB } from "@/lib/time";
import { clockInSchema, clockOutSchema, permitSchema } from "@/lib/validators";

async function requireEmployee() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "EMPLOYEE") {
    throw new Error("Unauthorized: Akses khusus karyawan.");
  }
  if (session.user.status !== "ACTIVE") {
    throw new Error("Akunmu belum aktif atau menunggu persetujuan admin.");
  }
  return session.user;
}

export async function getTodayEmployeeShift() {
  const user = await requireEmployee();

  const today = todayWIB();
  const setting = await prisma.setting.findFirst();

  const [assignment, nextAssignment, pendingSwapCount] = await Promise.all([
    prisma.shiftAssignment.findFirst({
      where: {
        userId: user.id,
        date: today,
      },
      include: {
        shift: true,
        attendance: {
          include: {
            checklists: true,
          },
        },
        standbyCall: {
          include: {
            caller: { select: { name: true } },
            replacedAttendance: {
              include: { user: true },
            },
          },
        },
      },
    }),
    prisma.shiftAssignment.findFirst({
      where: {
        userId: user.id,
        date: { gt: today },
      },
      include: {
        shift: true,
      },
      orderBy: { date: "asc" },
    }),
    (prisma as any).shiftSwapRequest?.count
      ? (prisma as any).shiftSwapRequest.count({
          where: {
            targetUserId: user.id,
            targetStatus: "PENDING",
          },
        })
      : Promise.resolve(0),
  ]);

  return {
    assignment,
    nextAssignment,
    pendingSwapCount,
    setting,
    user,
  };
}

export async function submitClockIn(params: {
  assignmentId: string;
  lat: number;
  lng: number;
  accuracy: number;
  selfieDataUrl: string;
}) {
  const user = await requireEmployee();

  const validated = clockInSchema.safeParse(params);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data absen tidak valid.",
    };
  }

  const assignment = await prisma.shiftAssignment.findUnique({
    where: { id: validated.data.assignmentId },
    include: { shift: true, attendance: true },
  });

  if (!assignment || assignment.userId !== user.id) {
    return { success: false, error: "Penugasan shift tidak valid." };
  }

  if (assignment.attendance?.clockInAt) {
    return { success: false, error: "Kamu sudah melakukan absen masuk untuk shift ini." };
  }

  // Ambil setting kedai untuk validasi geofencing
  const setting = await prisma.setting.findFirst();
  let distanceM = 0;

  if (setting && setting.storeLat && setting.storeLng) {
    const geoResult = validateGeoLocation({
      employeeLat: validated.data.lat,
      employeeLng: validated.data.lng,
      employeeAccuracy: validated.data.accuracy,
      storeLat: setting.storeLat,
      storeLng: setting.storeLng,
      radiusMeters: setting.radiusMeters,
      maxGpsAccuracyMeters: setting.maxGpsAccuracyMeters,
    });

    distanceM = geoResult.distanceM;

    if (!geoResult.valid) {
      return {
        success: false,
        error: geoResult.reason || "Lokasi kamu berada di luar radius kedai.",
        distanceM,
      };
    }
  }

  const now = new Date();
  const tolerance = setting?.lateToleranceMinutes ?? 10;
  const lateMinutes = computeLateMinutes(
    now,
    assignment.date,
    assignment.shift.startTime,
    tolerance
  );

  const status = lateMinutes > 0 ? "LATE" : "ON_TIME";
  const selfiePath = await saveImageDataUrl(
    validated.data.selfieDataUrl,
    "selfies",
    `${user.id}-${assignment.id}`
  );

  await prisma.attendance.upsert({
    where: { assignmentId: assignment.id },
    update: {
      clockInAt: now,
      clockInLat: validated.data.lat,
      clockInLng: validated.data.lng,
      clockInAccuracy: validated.data.accuracy,
      clockInDistanceM: distanceM,
      status,
      lateMinutes,
      selfieInPath: selfiePath,
    },
    create: {
      userId: user.id,
      assignmentId: assignment.id,
      clockInAt: now,
      clockInLat: validated.data.lat,
      clockInLng: validated.data.lng,
      clockInAccuracy: validated.data.accuracy,
      clockInDistanceM: distanceM,
      status,
      lateMinutes,
      selfieInPath: selfiePath,
    },
  });

  revalidatePath("/absen");
  revalidatePath("/admin");
  return {
    success: true,
    status,
    lateMinutes,
    distanceM,
  };
}

export async function submitClockOut(params: {
  attendanceId: string;
  lat: number;
  lng: number;
  accuracy: number;
}) {
  const user = await requireEmployee();

  const validated = clockOutSchema.safeParse(params);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data absen pulang tidak valid.",
    };
  }

  const attendance = await prisma.attendance.findUnique({
    where: { id: validated.data.attendanceId },
  });

  if (!attendance || attendance.userId !== user.id) {
    return { success: false, error: "Data absensi tidak ditemukan." };
  }

  if (!attendance.clockInAt) {
    return { success: false, error: "Kamu belum absen masuk." };
  }

  if (attendance.clockOutAt) {
    return { success: false, error: "Kamu sudah melakukan absen pulang." };
  }

  const setting = await prisma.setting.findFirst();
  let distanceM = 0;

  if (setting && setting.storeLat && setting.storeLng) {
    const geoResult = validateGeoLocation({
      employeeLat: validated.data.lat,
      employeeLng: validated.data.lng,
      employeeAccuracy: validated.data.accuracy,
      storeLat: setting.storeLat,
      storeLng: setting.storeLng,
      radiusMeters: setting.radiusMeters,
      maxGpsAccuracyMeters: setting.maxGpsAccuracyMeters,
    });
    distanceM = geoResult.distanceM;

    if (!geoResult.valid) {
      return {
        success: false,
        error: geoResult.reason || "Lokasi kamu berada di luar radius kedai saat absen pulang.",
      };
    }
  }

  const now = new Date();
  const workedMinutes = computeWorkedMinutes(attendance.clockInAt, now);

  await prisma.attendance.update({
    where: { id: attendance.id },
    data: {
      clockOutAt: now,
      clockOutLat: validated.data.lat,
      clockOutLng: validated.data.lng,
      clockOutAccuracy: validated.data.accuracy,
      clockOutDistanceM: distanceM,
      workedMinutes,
    },
  });

  revalidatePath("/absen");
  revalidatePath("/admin");
  return { success: true, workedMinutes };
}

export async function submitPermit(params: {
  assignmentId: string;
  type: "PERMIT" | "SICK";
  note?: string;
}) {
  const user = await requireEmployee();

  const validated = permitSchema.safeParse(params);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data laporan tidak valid.",
    };
  }

  const assignment = await prisma.shiftAssignment.findUnique({
    where: { id: validated.data.assignmentId },
  });

  if (!assignment || assignment.userId !== user.id) {
    return { success: false, error: "Shift tidak ditemukan." };
  }

  await prisma.attendance.upsert({
    where: { assignmentId: assignment.id },
    update: {
      status: validated.data.type,
      note: validated.data.note || null,
      submittedAt: new Date(),
    },
    create: {
      userId: user.id,
      assignmentId: assignment.id,
      status: validated.data.type,
      note: validated.data.note || null,
      submittedAt: new Date(),
    },
  });

  revalidatePath("/absen");
  revalidatePath("/admin");
  return { success: true };
}

export async function getEmployeeAttendanceHistory(year?: number, month?: number) {
  const user = await requireEmployee();

  const whereClause: any = { userId: user.id };
  if (year && month) {
    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);
    whereClause.assignment = {
      date: { gte: startDate, lte: endDate },
    };
  }

  return prisma.attendance.findMany({
    where: whereClause,
    include: {
      assignment: {
        include: { shift: true },
      },
    },
    orderBy: { submittedAt: "desc" },
    take: 50,
  });
}

export async function getEmployeeMonthlySummary(year: number, month: number) {
  const user = await requireEmployee();

  const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const [dbUser, assignments, history] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        shiftRate: true,
        standbyBonus: true,
        latePenaltyPerMin: true,
      },
    }),
    prisma.shiftAssignment.findMany({
      where: {
        userId: user.id,
        date: { gte: startDate, lte: endDate },
      },
      include: {
        shift: true,
        attendance: true,
        standbyCall: true,
      },
    }),
    prisma.attendance.findMany({
      where: {
        userId: user.id,
        assignment: {
          date: { gte: startDate, lte: endDate },
        },
      },
      include: {
        assignment: {
          include: { shift: true },
        },
      },
      orderBy: { submittedAt: "desc" },
    }),
  ]);

  let onTimeCount = 0;
  let lateCount = 0;
  let permitCount = 0;
  let sickCount = 0;
  let standbyFulfilled = 0;
  let totalLateMinutes = 0;
  let totalWorkedMinutes = 0;

  for (const a of assignments) {
    const att = a.attendance;
    if (!att) continue;
    if (att.status === "ON_TIME") onTimeCount++;
    else if (att.status === "LATE") lateCount++;
    else if (att.status === "PERMIT") permitCount++;
    else if (att.status === "SICK") sickCount++;

    if (att.lateMinutes && att.lateMinutes > 0) totalLateMinutes += att.lateMinutes;
    if (att.workedMinutes && att.workedMinutes > 0) totalWorkedMinutes += att.workedMinutes;

    const attended = att.status === "ON_TIME" || att.status === "LATE";
    if (a.shift.type === "STANDBY" && (attended || a.standbyCall?.status === "ARRIVED")) {
      standbyFulfilled++;
    }
  }

  const shiftRate = dbUser?.shiftRate ?? 100000;
  const standbyBonus = dbUser?.standbyBonus ?? 50000;
  const latePenaltyPerMin = dbUser?.latePenaltyPerMin ?? 0;

  const totalAttended = onTimeCount + lateCount;
  const basePay = totalAttended * shiftRate;
  const bonusPay = standbyFulfilled * standbyBonus;
  const lateDeduction = totalLateMinutes * latePenaltyPerMin;
  const estimatedTotal = Math.max(0, basePay + bonusPay - lateDeduction);

  return {
    history,
    summary: {
      onTimeCount,
      lateCount,
      permitCount,
      sickCount,
      totalAttended,
      standbyFulfilled,
      totalLateMinutes,
      totalWorkedMinutes,
      shiftRate,
      basePay,
      bonusPay,
      lateDeduction,
      estimatedTotal,
    },
  };
}

