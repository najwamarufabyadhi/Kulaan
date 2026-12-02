import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_ROUTES = ["/login", "/daftar"];
const ADMIN_ROUTES = ["/admin"];
const EMPLOYEE_ROUTES = ["/absen", "/jadwal", "/profil"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/uploads") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const sessionToken =
    request.cookies.get("__Secure-absensi.session_token")?.value ||
    request.cookies.get("absensi.session_token")?.value ||
    request.cookies.get("__Secure-better-auth.session_token")?.value ||
    request.cookies.get("better-auth.session_token")?.value;

  const isPublicRoute = PUBLIC_ROUTES.some((r) => pathname.startsWith(r));
  const isAdminRoute = ADMIN_ROUTES.some((r) => pathname.startsWith(r));
  const isEmployeeRoute = EMPLOYEE_ROUTES.some((r) => pathname.startsWith(r));
  const isRootRoute = pathname === "/";

  if (!sessionToken) {
    if (isPublicRoute) return NextResponse.next();
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const sessionRes = await fetch(
      new URL("/api/auth/get-session", request.url),
      { headers: { cookie: request.headers.get("cookie") || "" } }
    );

    if (!sessionRes.ok) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const data = await sessionRes.json();
    const user = data?.user;

    if (!user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (user.status === "PENDING" || user.status === "REJECTED") {
      if (isPublicRoute) return NextResponse.next();
      return NextResponse.redirect(new URL("/login?status=pending", request.url));
    }

    if (user.status === "INACTIVE") {
      return NextResponse.redirect(new URL("/login?status=inactive", request.url));
    }

    const isAdmin = user.role === "ADMIN";

    if (isPublicRoute || isRootRoute) {
      return NextResponse.redirect(
        new URL(isAdmin ? "/admin" : "/absen", request.url)
      );
    }

    if (isAdminRoute && !isAdmin) {
      return NextResponse.redirect(new URL("/absen", request.url));
    }

    if (isEmployeeRoute && isAdmin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|manifest.json).*)",
  ],
};
