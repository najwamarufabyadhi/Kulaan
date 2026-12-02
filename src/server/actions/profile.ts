"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveImageDataUrl } from "@/lib/storage";

async function requireAuthenticatedUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) {
    throw new Error("Silakan login terlebih dahulu.");
  }
  return session.user;
}

export async function getMyProfile() {
  const sessionUser = await requireAuthenticatedUser();

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      phone: true,
      position: true,
      image: true,
      role: true,
      status: true,
      shiftRate: true,
      standbyBonus: true,
      latePenaltyPerMin: true,
      bankName: true,
      bankAccount: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new Error("Data pengguna tidak ditemukan.");
  }

  return user;
}

export async function updateMyProfile(data: {
  name: string;
  username?: string;
  phone?: string;
  bankName?: string;
  bankAccount?: string;
  image?: string | null;
}) {
  const sessionUser = await requireAuthenticatedUser();

  const trimmedName = data.name?.trim();
  if (!trimmedName || trimmedName.length < 2) {
    return { success: false, error: "Nama lengkap minimal 2 karakter." };
  }

  const cleanUsername = data.username?.trim().toLowerCase() || null;
  if (cleanUsername) {
    if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
      return {
        success: false,
        error: "Username hanya boleh berisi huruf kecil, angka, titik, atau garis bawah (3–30 karakter).",
      };
    }
    const existingUsername = await prisma.user.findFirst({
      where: {
        username: cleanUsername,
        NOT: { id: sessionUser.id },
      },
      select: { id: true },
    });
    if (existingUsername) {
      return { success: false, error: "Username sudah dipakai pengguna lain." };
    }
  }

  if (data.image && data.image.length > 750_000) {
    return {
      success: false,
      error: "Ukuran foto profil terlalu besar. Silakan pilih gambar lain.",
    };
  }

  let savedImage = data.image;
  if (typeof data.image === "string" && data.image.startsWith("data:image/")) {
    savedImage = await saveImageDataUrl(data.image, "avatars", sessionUser.id);
  }

  await prisma.user.update({
    where: { id: sessionUser.id },
    data: {
      name: trimmedName,
      username: cleanUsername,
      phone: data.phone?.trim() || null,
      bankName: data.bankName?.trim() || null,
      bankAccount: data.bankAccount?.trim() || null,
      ...(savedImage !== undefined ? { image: savedImage } : {}),
    },
  });

  revalidatePath("/profil");
  revalidatePath("/absen");
  revalidatePath("/admin/karyawan");
  return { success: true };
}
