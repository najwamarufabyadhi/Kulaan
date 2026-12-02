import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import EmployeeBottomNav from "@/components/employee/EmployeeBottomNav";
import EmployeeHeader from "@/components/employee/EmployeeHeader";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.role !== "EMPLOYEE") {
    redirect("/login");
  }

  if (session.user.status !== "ACTIVE") {
    redirect("/login?status=pending");
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] flex flex-col font-sans">
      <EmployeeHeader user={session.user} />
      <main className="flex-1 pb-24 pt-3 sm:pt-4">
        <div className="max-w-md md:max-w-xl mx-auto px-3 sm:px-4">
          {children}
        </div>
      </main>
      <EmployeeBottomNav />
    </div>
  );
}

