"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "better-auth/crypto";
import { createEmployeeSchema } from "@/lib/validators";

export type UserStatus = "PENDING" | "ACTIVE" | "REJECTED" | "INACTIVE";

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized: Hanya admin yang dapat mengakses.");
  }
  return session.user;
}

export async function getEmployees(statusFilter?: UserStatus | "ALL") {
  await requireAdmin();

  const whereClause: { role: "EMPLOYEE"; status?: UserStatus } = {
    role: "EMPLOYEE",
  };

  if (statusFilter && statusFilter !== "ALL") {
    whereClause.status = statusFilter;
  }

  return prisma.user.findMany({
    where: whereClause,
    orderBy: [
      { status: "asc" }, // PENDING biasanya tampil di atas
      { createdAt: "desc" },
    ],
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      phone: true,
      position: true,
      status: true,
      role: true,
      approvedAt: true,
      createdAt: true,
      _count: {
        select: {
          assignments: true,
          attendances: true,
        },
      },
    },
  });
}

export async function approveEmployee(userId: string) {
  const admin = await requireAdmin();

  await prisma.user.update({
    where: { id: userId },
    data: {
      status: "ACTIVE",
      approvedBy: admin.id,
      approvedAt: new Date(),
    },
  });

  revalidatePath("/admin/karyawan");
  revalidatePath("/admin");
  return { success: true };
}

export async function rejectEmployee(userId: string) {
  const admin = await requireAdmin();

  await prisma.user.update({
    where: { id: userId },
    data: {
      status: "REJECTED",
      approvedBy: admin.id,
      approvedAt: new Date(),
    },
  });

  revalidatePath("/admin/karyawan");
  revalidatePath("/admin");
  return { success: true };
}

export async function toggleEmployeeStatus(userId: string) {
  await requireAdmin();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, error: "Karyawan tidak ditemukan" };

  const newStatus: UserStatus = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

  await prisma.user.update({
    where: { id: userId },
    data: { status: newStatus },
  });

  revalidatePath("/admin/karyawan");
  return { success: true, status: newStatus };
}

export async function createEmployeeManual(formData: unknown) {
  const admin = await requireAdmin();

  const validated = createEmployeeSchema.safeParse(formData);
  if (!validated.success) {
    return {
      success: false,
      error: validated.error.issues[0]?.message || "Data tidak valid",
    };
  }

  const existing = await prisma.user.findUnique({
    where: { email: validated.data.email },
  });
  if (existing) {
    return { success: false, error: "Email sudah digunakan." };
  }

  const authUser = await auth.api.signUpEmail({
    body: {
      name: validated.data.name,
      email: validated.data.email,
      password: validated.data.password,
    },
  });

  await prisma.user.update({
    where: { id: authUser.user.id },
    data: {
      username: validated.data.username || null,
      phone: validated.data.phone || null,
      position: validated.data.position || null,
      role: "EMPLOYEE",
      status: "ACTIVE",
      approvedBy: admin.id,
      approvedAt: new Date(),
      emailVerified: true,
    },
  });

  revalidatePath("/admin/karyawan");
  return { success: true };
}

export async function updateEmployee(
  userId: string,
  data: { name: string; phone?: string; position?: string; username?: string }
) {
  await requireAdmin();

  await prisma.user.update({
    where: { id: userId },
    data: {
      name: data.name,
      phone: data.phone || null,
      position: data.position || null,
      username: data.username || null,
    },
  });

  revalidatePath("/admin/karyawan");
  return { success: true };
}

export async function resetEmployeePassword(userId: string, newPassword: string) {
  await requireAdmin();

  if (!newPassword || newPassword.length < 8) {
    return {
      success: false,
      error: "Password minimal 8 karakter.",
    };
  }

  const hashedPassword = await hashPassword(newPassword);

  // Update password di tabel Account (Better Auth credential provider)
  await prisma.account.updateMany({
    where: {
      userId,
      providerId: "credential",
    },
    data: { password: hashedPassword },
  });

  return { success: true };
}

export async function deleteEmployee(userId: string) {
  await requireAdmin();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return { success: false, error: "Karyawan tidak ditemukan." };
  }
  if (user.role === "ADMIN") {
    return { success: false, error: "Akun Admin tidak dapat dihapus." };
  }

  await prisma.$transaction(async (tx) => {
    const assignments = await tx.shiftAssignment.findMany({
      where: { userId },
      select: { id: true },
    });
    const assignmentIds = assignments.map((a) => a.id);

    const attendances = await tx.attendance.findMany({
      where: { userId },
      select: { id: true },
    });
    const attendanceIds = attendances.map((a) => a.id);

    await tx.shiftSwapRequest.deleteMany({
      where: {
        OR: [
          { requesterId: userId },
          { targetUserId: userId },
          ...(assignmentIds.length > 0
            ? [
                { requesterAssignmentId: { in: assignmentIds } },
                { targetAssignmentId: { in: assignmentIds } },
              ]
            : []),
        ],
      },
    });

    await tx.standbyCall.deleteMany({
      where: {
        OR: [
          { calledBy: userId },
          ...(assignmentIds.length > 0
            ? [{ standbyAssignmentId: { in: assignmentIds } }]
            : []),
          ...(attendanceIds.length > 0
            ? [{ replacedAttendanceId: { in: attendanceIds } }]
            : []),
        ],
      },
    });

    await tx.attendanceEdit.deleteMany({
      where: {
        OR: [
          { editedBy: userId },
          ...(attendanceIds.length > 0
            ? [{ attendanceId: { in: attendanceIds } }]
            : []),
        ],
      },
    });

    if (attendanceIds.length > 0) {
      await tx.shiftChecklistLog.deleteMany({
        where: { attendanceId: { in: attendanceIds } },
      });
    }

    await tx.attendance.deleteMany({ where: { userId } });
    await tx.shiftAssignment.deleteMany({ where: { userId } });
    await tx.session.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
  });

  revalidatePath("/admin/karyawan");
  revalidatePath("/admin");
  revalidatePath("/admin/jadwal");
  revalidatePath("/admin/rekap");
  return { success: true };
}
