"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayWIB } from "@/lib/time";

async function requireAuth() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    throw new Error("Unauthorized: Silakan login terlebih dahulu.");
  }
  return session.user;
}

// 1. Ambil daftar jadwal saya yang akan datang (belum ada absensi)
export async function getMyUpcomingAssignments() {
  const user = await requireAuth();
  const today = todayWIB();

  const assignments = await prisma.shiftAssignment.findMany({
    where: {
      userId: user.id,
      date: { gte: today },
      attendance: null,
    },
    include: {
      shift: true,
    },
    orderBy: {
      date: "asc",
    },
  });

  return assignments;
}

// 2. Ambil jadwal rekan barista lain yang bisa diajak bertukar
export async function getOtherBaristaUpcomingAssignments() {
  const user = await requireAuth();
  const today = todayWIB();

  const assignments = await prisma.shiftAssignment.findMany({
    where: {
      userId: { not: user.id },
      date: { gte: today },
      attendance: null,
      user: {
        status: "ACTIVE",
        role: "EMPLOYEE",
      },
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          position: true,
        },
      },
      shift: true,
    },
    orderBy: [
      { date: "asc" },
      { user: { name: "asc" } },
    ],
  });

  return assignments;
}

// 3. Buat permohonan tukar shift
export async function createShiftSwapRequest(params: {
  requesterAssignmentId: string;
  targetAssignmentId: string;
  reason: string;
}) {
  const user = await requireAuth();

  if (!params.reason?.trim()) {
    return { success: false, error: "Alasan penukaran shift wajib diisi." };
  }

  // Validasi kepemilikan jadwal pemohon
  const reqAssign = await prisma.shiftAssignment.findUnique({
    where: { id: params.requesterAssignmentId },
    include: { attendance: true },
  });

  if (!reqAssign || reqAssign.userId !== user.id) {
    return { success: false, error: "Jadwal kamu tidak valid." };
  }
  if (reqAssign.attendance) {
    return { success: false, error: "Jadwal ini sudah memiliki catatan absensi." };
  }

  // Validasi jadwal target rekan
  const targetAssign = await prisma.shiftAssignment.findUnique({
    where: { id: params.targetAssignmentId },
    include: { attendance: true, user: true },
  });

  if (!targetAssign || targetAssign.userId === user.id) {
    return { success: false, error: "Jadwal rekan barista tidak valid." };
  }
  if (targetAssign.attendance) {
    return { success: false, error: "Jadwal rekan sudah memiliki catatan absensi." };
  }

  // Cek apakah sudah ada request aktif untuk kombinasi ini
  const existing = await prisma.shiftSwapRequest.findFirst({
    where: {
      requesterAssignmentId: params.requesterAssignmentId,
      targetAssignmentId: params.targetAssignmentId,
      adminStatus: "PENDING",
      targetStatus: { in: ["PENDING", "ACCEPTED"] },
    },
  });

  if (existing) {
    return { success: false, error: "Permintaan tukar untuk jadwal ini sedang diproses." };
  }

  // Cek bentrok jadwal: pastikan kedua barista tidak sudah memiliki shift yang sama di tanggal tujuan
  const [reqConflict, tgtConflict] = await Promise.all([
    prisma.shiftAssignment.findFirst({
      where: {
        userId: user.id,
        date: targetAssign.date,
        shiftId: targetAssign.shiftId,
        id: { not: targetAssign.id },
      },
    }),
    prisma.shiftAssignment.findFirst({
      where: {
        userId: targetAssign.userId,
        date: reqAssign.date,
        shiftId: reqAssign.shiftId,
        id: { not: reqAssign.id },
      },
    }),
  ]);

  if (reqConflict || tgtConflict) {
    return {
      success: false,
      error:
        "Tidak bisa tukar shift: salah satu barista sudah memiliki shift yang sama pada tanggal tersebut.",
    };
  }

  const swap = await prisma.shiftSwapRequest.create({
    data: {
      requesterId: user.id,
      requesterAssignmentId: params.requesterAssignmentId,
      targetUserId: targetAssign.userId,
      targetAssignmentId: params.targetAssignmentId,
      reason: params.reason.trim(),
    },
  });

  revalidatePath("/jadwal");
  return { success: true, data: swap };
}

// 4. Ambil daftar tukar shift saya (terkirim & diterima)
export async function getMySwapRequests() {
  const user = await requireAuth();

  const [sent, received] = await Promise.all([
    prisma.shiftSwapRequest.findMany({
      where: { requesterId: user.id },
      include: {
        targetUser: { select: { id: true, name: true, position: true } },
        requesterAssignment: { include: { shift: true } },
        targetAssignment: { include: { shift: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.shiftSwapRequest.findMany({
      where: { targetUserId: user.id },
      include: {
        requester: { select: { id: true, name: true, position: true } },
        requesterAssignment: { include: { shift: true } },
        targetAssignment: { include: { shift: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return { sent, received };
}

// 5. Rekan barista merespon (Terima / Tolak)
export async function respondShiftSwap(requestId: string, response: "ACCEPTED" | "DECLINED") {
  const user = await requireAuth();

  const swap = await prisma.shiftSwapRequest.findUnique({
    where: { id: requestId },
  });

  if (!swap || swap.targetUserId !== user.id) {
    return { success: false, error: "Permohonan tidak ditemukan atau bukan ditujukan kepadamu." };
  }

  if (swap.targetStatus !== "PENDING") {
    return { success: false, error: "Permohonan ini sudah pernah direspon sebelumnya." };
  }

  const updated = await prisma.shiftSwapRequest.update({
    where: { id: requestId },
    data: {
      targetStatus: response,
      adminStatus: response === "DECLINED" ? "REJECTED" : "PENDING",
    },
  });

  revalidatePath("/jadwal");
  return { success: true, data: updated };
}

// 6. Admin mengambil permohonan tukar shift yang butuh approval
export async function getAdminShiftSwapRequests() {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new Error("Unauthorized: Akses khusus Admin.");
  }

  const requests = await prisma.shiftSwapRequest.findMany({
    include: {
      requester: { select: { id: true, name: true, position: true } },
      targetUser: { select: { id: true, name: true, position: true } },
      requesterAssignment: { include: { shift: true } },
      targetAssignment: { include: { shift: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return requests;
}

// 7. Admin menyetujui / menolak tukar shift
export async function reviewShiftSwap(requestId: string, decision: "APPROVED" | "REJECTED") {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new Error("Unauthorized: Akses khusus Admin.");
  }

  const swap = await prisma.shiftSwapRequest.findUnique({
    where: { id: requestId },
    include: {
      requesterAssignment: true,
      targetAssignment: true,
    },
  });

  if (!swap) {
    return { success: false, error: "Permohonan tidak ditemukan." };
  }

  if (swap.adminStatus !== "PENDING") {
    return { success: false, error: "Permohonan ini sudah selesai diproses." };
  }

  if (decision === "REJECTED") {
    await prisma.shiftSwapRequest.update({
      where: { id: requestId },
      data: {
        adminStatus: "REJECTED",
        reviewedBy: user.id,
        reviewedAt: new Date(),
      },
    });
    revalidatePath("/admin/jadwal");
    revalidatePath("/admin", "layout");
    revalidatePath("/jadwal");
    return { success: true };
  }

  // Jika APPROVED, tukar userId kedua assignment secara atomik
  try {
    await prisma.$transaction(async (tx) => {
      // Pastikan kedua assignment masih valid
      const reqAssign = await tx.shiftAssignment.findUnique({
        where: { id: swap.requesterAssignmentId },
        include: { attendance: true },
      });
      const tgtAssign = await tx.shiftAssignment.findUnique({
        where: { id: swap.targetAssignmentId },
        include: { attendance: true },
      });

      if (!reqAssign || !tgtAssign || reqAssign.attendance || tgtAssign.attendance) {
        throw new Error("Salah satu jadwal sudah memiliki absensi atau tidak lagi aktif.");
      }

      // Tukar userId
      const userA = reqAssign.userId;
      const userB = tgtAssign.userId;

      if (
        reqAssign.date.getTime() === tgtAssign.date.getTime() &&
        reqAssign.shiftId === tgtAssign.shiftId
      ) {
        throw new Error("Kedua shift pada tanggal tersebut sudah sama.");
      }

      const [userAConflict, userBConflict] = await Promise.all([
        tx.shiftAssignment.findFirst({
          where: {
            userId: userA,
            date: tgtAssign.date,
            shiftId: tgtAssign.shiftId,
            id: { not: tgtAssign.id },
          },
        }),
        tx.shiftAssignment.findFirst({
          where: {
            userId: userB,
            date: reqAssign.date,
            shiftId: reqAssign.shiftId,
            id: { not: reqAssign.id },
          },
        }),
      ]);

      if (userAConflict || userBConflict) {
        throw new Error(
          "Jadwal bentrok: salah satu barista sudah memiliki shift yang sama pada tanggal tersebut. Silakan tolak permohonan ini."
        );
      }

      await tx.shiftAssignment.update({
        where: { id: reqAssign.id },
        data: { userId: userB, note: `Tukar shift dengan ${tgtAssign.userId}` },
      });

      await tx.shiftAssignment.update({
        where: { id: tgtAssign.id },
        data: { userId: userA, note: `Tukar shift dengan ${reqAssign.userId}` },
      });

      await tx.shiftSwapRequest.update({
        where: { id: requestId },
        data: {
          adminStatus: "APPROVED",
          reviewedBy: user.id,
          reviewedAt: new Date(),
        },
      });
    });

    revalidatePath("/admin/jadwal");
    revalidatePath("/admin", "layout");
    revalidatePath("/jadwal");
    revalidatePath("/absen");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Gagal menukar jadwal shift." };
  }
}

