import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import AdminLayoutClient from "@/components/admin/AdminLayoutClient";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const [pendingSwapsCount, pendingEmployeesCount] = await Promise.all([
    (prisma as any).shiftSwapRequest?.count
      ? (prisma as any).shiftSwapRequest.count({
          where: {
            adminStatus: "PENDING",
            targetStatus: "ACCEPTED",
          },
        })
      : Promise.resolve(0),
    prisma.user.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <AdminLayoutClient
      user={session.user}
      badges={{
        swaps: pendingSwapsCount,
        employees: pendingEmployeesCount,
      }}
    >
      {children}
    </AdminLayoutClient>
  );
}
