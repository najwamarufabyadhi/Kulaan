"use server";

import { prisma } from "@/lib/db";

/**
 * Menerima input identifier (email atau username) dan mengembalikan email terdaftar.
 * Memungkinkan user login menggunakan email maupun username seperti pada desain.
 */
export async function resolveEmailFromIdentifier(identifier: string): Promise<string> {
  const trimmed = identifier ? identifier.trim() : "";
  if (!trimmed) return "";
  if (trimmed.includes("@")) {
    return trimmed;
  }

  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: trimmed },
          { username: trimmed.toLowerCase() },
        ],
      },
      select: { email: true },
    });

    return user?.email || trimmed;
  } catch (err) {
    console.error("Error in resolveEmailFromIdentifier:", err);
    return trimmed;
  }
}
