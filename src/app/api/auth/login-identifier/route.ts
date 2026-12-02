import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const identifier =
      typeof body?.identifier === "string" ? body.identifier.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Username/email dan password wajib diisi." },
        { status: 400 }
      );
    }

    const reqHeaders = await headers();
    const clientIp =
      reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      reqHeaders.get("x-real-ip") ||
      "local";
    const rateKey = `login:${clientIp}:${identifier.toLowerCase()}`;

    const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Silakan coba lagi dalam ${Math.ceil(
            rate.retryAfterSeconds / 60
          )} menit.`,
        },
        { status: 429 }
      );
    }

    let email = identifier;
    if (!identifier.includes("@")) {
      const found = await prisma.user.findFirst({
        where: {
          OR: [
            { username: identifier },
            { username: identifier.toLowerCase() },
          ],
        },
        select: { email: true },
      });

      if (!found?.email) {
        return NextResponse.json(
          { error: "Username atau password salah." },
          { status: 401 }
        );
      }
      email = found.email;
    }

    const authResponse = await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
      asResponse: true,
    });

    if (!authResponse.ok) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const data = await authResponse.json();
    const user = data?.user;

    resetRateLimit(rateKey);

    const response = NextResponse.json({
      success: true,
      user: {
        name: user?.name,
        role: user?.role,
        status: user?.status,
      },
    });

    // Teruskan seluruh cookie session dari Better Auth ke browser
    const setCookies =
      typeof authResponse.headers.getSetCookie === "function"
        ? authResponse.headers.getSetCookie()
        : [];

    if (setCookies.length > 0) {
      for (const cookie of setCookies) {
        response.headers.append("Set-Cookie", cookie);
      }
    } else {
      const singleCookie = authResponse.headers.get("set-cookie");
      if (singleCookie) {
        response.headers.set("Set-Cookie", singleCookie);
      }
    }

    return response;
  } catch (err) {
    console.error("Error in /api/auth/login-identifier:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan sistem. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
