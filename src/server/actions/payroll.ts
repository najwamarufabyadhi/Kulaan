"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayWIB } from "@/lib/time";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Akses ditolak. Hanya Admin yang diizinkan.");
  }
  return session;
}

export interface EmployeePayrollRow {
  userId: string;
  name: string;
  position: string | null;
  status: string;
  shiftRate: number;
  standbyBonus: number;
  latePenaltyPerMin: number;
  totalScheduled: number;
  totalAttended: number;
  onTimeCount: number;
  lateCount: number;
  permitCount: number;
  sickCount: number;
  emergencyCount: number;
  absentCount: number;
  standbyFulfilled: number;
  totalLateMinutes: number;
  totalWorkedMinutes: number;
  basePay: number;
  bonusPay: number;
  lateDeduction: number;
  estimatedTotal: number;
}

export interface MonthlyPayrollResult {
  year: number;
  month: number;
  rows: EmployeePayrollRow[];
  summary: {
    totalEmployees: number;
    totalShiftsAttended: number;
    totalWorkedHours: number;
    totalLateMinutes: number;
    totalStandbyFulfilled: number;
    totalEstimatedPayroll: number;
  };
}

export async function getMonthlyPayrollRecap(
  year: number,
  month: number
): Promise<MonthlyPayrollResult> {
  await requireAdmin();

  const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);
  const todayStart = todayWIB();

  const [employees, assignments] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: "EMPLOYEE",
        status: { in: ["ACTIVE", "INACTIVE"] },
      },
      select: {
        id: true,
        name: true,
        position: true,
        status: true,
        shiftRate: true,
        standbyBonus: true,
        latePenaltyPerMin: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.shiftAssignment.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      include: {
        shift: true,
        attendance: true,
        standbyCall: true,
      },
    }),
  ]);

  // Kelompokkan assignment berdasarkan userId
  const assignmentsByUser = new Map<string, typeof assignments>();
  for (const a of assignments) {
    const list = assignmentsByUser.get(a.userId) ?? [];
    list.push(a);
    assignmentsByUser.set(a.userId, list);
  }

  const rows: EmployeePayrollRow[] = employees.map((emp) => {
    const userAssignments = assignmentsByUser.get(emp.id) ?? [];

    let totalScheduled = 0;
    let onTimeCount = 0;
    let lateCount = 0;
    let permitCount = 0;
    let sickCount = 0;
    let emergencyCount = 0;
    let absentCount = 0;
    let standbyFulfilled = 0;
    let totalLateMinutes = 0;
    let totalWorkedMinutes = 0;

    for (const a of userAssignments) {
      // Shift STANDBY hanya dihitung sebagai jadwal reguler bila dipanggil/dijalankan
      if (a.shift.type !== "STANDBY") {
        totalScheduled++;
      }

      const att = a.attendance;
      if (!att) {
        if (a.shift.type !== "STANDBY" && a.date < todayStart) {
          absentCount++;
        }
        continue;
      }

      switch (att.status) {
        case "ON_TIME":
          onTimeCount++;
          break;
        case "LATE":
          lateCount++;
          break;
        case "PERMIT":
          permitCount++;
          break;
        case "SICK":
          sickCount++;
          break;
        case "EMERGENCY":
          emergencyCount++;
          break;
        case "ABSENT":
        case "NEEDS_FIX":
          absentCount++;
          break;
      }

      if (att.lateMinutes && att.lateMinutes > 0) {
        totalLateMinutes += att.lateMinutes;
      }
      if (att.workedMinutes && att.workedMinutes > 0) {
        totalWorkedMinutes += att.workedMinutes;
      }

      const attendedShift = att.status === "ON_TIME" || att.status === "LATE";
      if (
        a.shift.type === "STANDBY" &&
        (attendedShift || a.standbyCall?.status === "ARRIVED")
      ) {
        standbyFulfilled++;
      }
    }

    const totalAttended = onTimeCount + lateCount;
    const basePay = totalAttended * emp.shiftRate;
    const bonusPay = standbyFulfilled * emp.standbyBonus;
    const lateDeduction = totalLateMinutes * emp.latePenaltyPerMin;
    const estimatedTotal = Math.max(0, basePay + bonusPay - lateDeduction);

    return {
      userId: emp.id,
      name: emp.name,
      position: emp.position,
      status: emp.status,
      shiftRate: emp.shiftRate,
      standbyBonus: emp.standbyBonus,
      latePenaltyPerMin: emp.latePenaltyPerMin,
      totalScheduled,
      totalAttended,
      onTimeCount,
      lateCount,
      permitCount,
      sickCount,
      emergencyCount,
      absentCount,
      standbyFulfilled,
      totalLateMinutes,
      totalWorkedMinutes,
      basePay,
      bonusPay,
      lateDeduction,
      estimatedTotal,
    };
  });

  const summary = rows.reduce(
    (acc, r) => {
      acc.totalShiftsAttended += r.totalAttended;
      acc.totalWorkedHours += r.totalWorkedMinutes / 60;
      acc.totalLateMinutes += r.totalLateMinutes;
      acc.totalStandbyFulfilled += r.standbyFulfilled;
      acc.totalEstimatedPayroll += r.estimatedTotal;
      return acc;
    },
    {
      totalEmployees: rows.length,
      totalShiftsAttended: 0,
      totalWorkedHours: 0,
      totalLateMinutes: 0,
      totalStandbyFulfilled: 0,
      totalEstimatedPayroll: 0,
    }
  );

  summary.totalWorkedHours = Math.round(summary.totalWorkedHours * 10) / 10;

  return { year, month, rows, summary };
}

export async function updateEmployeePayrollRates(
  userId: string,
  data: {
    shiftRate: number;
    standbyBonus: number;
    latePenaltyPerMin: number;
  }
) {
  await requireAdmin();

  const shiftRate = Math.max(0, Math.round(Number(data.shiftRate) || 0));
  const standbyBonus = Math.max(0, Math.round(Number(data.standbyBonus) || 0));
  const latePenaltyPerMin = Math.max(
    0,
    Math.round(Number(data.latePenaltyPerMin) || 0)
  );

  await prisma.user.update({
    where: { id: userId },
    data: {
      shiftRate,
      standbyBonus,
      latePenaltyPerMin,
    },
  });

  revalidatePath("/admin/rekap");
  return { success: true };
}
