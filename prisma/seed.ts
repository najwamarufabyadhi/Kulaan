import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";
import { auth } from "../src/lib/auth";

const dbPath = path.join(process.cwd(), "prisma", "dev.db");
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Menyiapkan Data Demo Kedai Kopi dengan Autentikasi...");

  // 1. Bersihkan seluruh data lama
  await prisma.attendanceEdit.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.standbyCall.deleteMany();
  await prisma.shiftAssignment.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  // 2. Setting Kedai
  const setting = await prisma.setting.create({
    data: {
      storeName: "Kedai Kopi Senja",
      storeLat: -6.2088,
      storeLng: 106.8456,
      radiusMeters: 100,
      lateToleranceMinutes: 10,
      earlyClockInMinutes: 30,
      maxGpsAccuracyMeters: 100,
      standbyResponseMinutes: 15,
      requireIzinNote: false,
    },
  });
  console.log("✅ Setting Kedai:", setting.storeName);

  // 3. Master Shift
  const shiftPagi = await prisma.shift.create({
    data: {
      name: "Pagi",
      startTime: "07:00",
      endTime: "15:00",
      crossesMidnight: false,
      color: "#2B9E93", // Teal segar
      type: "REGULAR",
      isActive: true,
    },
  });

  const shiftSore = await prisma.shift.create({
    data: {
      name: "Sore",
      startTime: "15:00",
      endTime: "23:00",
      crossesMidnight: false,
      color: "#8B5E3C", // Cokelat kopi
      type: "REGULAR",
      isActive: true,
    },
  });

  const shiftMiddle = await prisma.shift.create({
    data: {
      name: "Middle (Standby)",
      startTime: "09:00",
      endTime: "21:00",
      crossesMidnight: false,
      color: "#2563EB", // Biru siaga
      type: "STANDBY",
      isActive: true,
    },
  });
  console.log("✅ 3 Master Shift dibuat");

  // 4. Buat Akun Admin via Better Auth API
  const adminAuth = await auth.api.signUpEmail({
    body: {
      name: "Owner Kedai (Admin)",
      email: "admin@kedaikopi.com",
      password: "Admin123!",
    },
  });

  // Update role jadi ADMIN dan status ACTIVE
  const admin = await prisma.user.update({
    where: { id: adminAuth.user.id },
    data: {
      role: "ADMIN",
      status: "ACTIVE",
      position: "Owner",
      phone: "081234567890",
      username: "admin",
      emailVerified: true,
    },
  });
  console.log("✅ Akun Admin dibuat via Better Auth: admin@kedaikopi.com (Password: Admin123!)");

  // 5. Buat 5 Karyawan Aktif + 1 Pendaftaran Baru (PENDING)
  const employeesData = [
    { name: "Budi Santoso", email: "budi@kedaikopi.com", username: "budi", phone: "081211112222", position: "Head Barista", status: "ACTIVE" },
    { name: "Siti Rahma", email: "siti@kedaikopi.com", username: "siti", phone: "081233334444", position: "Kasir", status: "ACTIVE" },
    { name: "Agus Pratama", email: "agus@kedaikopi.com", username: "agus", phone: "081255556666", position: "Barista", status: "ACTIVE" },
    { name: "Dewi Lestari", email: "dewi@kedaikopi.com", username: "dewi", phone: "081277778888", position: "Kitchen & Server", status: "ACTIVE" },
    { name: "Reza Fauzi", email: "reza@kedaikopi.com", username: "reza", phone: "081299990000", position: "Barista Standby", status: "ACTIVE" },
    // Akun PENDING
    { name: "Fajar Nugraha (Baru)", email: "fajar@kedaikopi.com", username: "fajar", phone: "081312345678", position: "Junior Barista", status: "PENDING" },
  ];

  const createdEmployees = [];
  for (const emp of employeesData) {
    const empAuth = await auth.api.signUpEmail({
      body: {
        name: emp.name,
        email: emp.email,
        password: "Karyawan123!",
      },
    });

    const user = await prisma.user.update({
      where: { id: empAuth.user.id },
      data: {
        role: "EMPLOYEE",
        status: emp.status,
        position: emp.position,
        phone: emp.phone,
        username: emp.username,
        approvedBy: emp.status === "ACTIVE" ? admin.id : null,
        approvedAt: emp.status === "ACTIVE" ? new Date() : null,
        emailVerified: true,
      },
    });
    createdEmployees.push(user);
  }
  console.log("✅ 5 Karyawan Aktif + 1 Pending dibuat via Better Auth (Password: Karyawan123!)");

  // 6. Penugasan Shift Hari Ini
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Budi & Siti -> Shift Pagi
  const assignBudi = await prisma.shiftAssignment.create({
    data: {
      userId: createdEmployees[0].id,
      shiftId: shiftPagi.id,
      date: today,
      createdBy: admin.id,
    },
  });

  const assignSiti = await prisma.shiftAssignment.create({
    data: {
      userId: createdEmployees[1].id,
      shiftId: shiftPagi.id,
      date: today,
      createdBy: admin.id,
    },
  });

  // Agus & Dewi -> Shift Sore
  await prisma.shiftAssignment.create({
    data: {
      userId: createdEmployees[2].id,
      shiftId: shiftSore.id,
      date: today,
      createdBy: admin.id,
    },
  });

  const assignDewi = await prisma.shiftAssignment.create({
    data: {
      userId: createdEmployees[3].id,
      shiftId: shiftSore.id,
      date: today,
      createdBy: admin.id,
    },
  });

  // Reza -> Shift Middle (Standby)
  await prisma.shiftAssignment.create({
    data: {
      userId: createdEmployees[4].id,
      shiftId: shiftMiddle.id,
      date: today,
      createdBy: admin.id,
    },
  });

  // 7. Contoh Data Absensi Hari Ini
  // Budi: Tepat Waktu
  const clockInBudi = new Date(today);
  clockInBudi.setHours(6, 55, 0);
  await prisma.attendance.create({
    data: {
      userId: createdEmployees[0].id,
      assignmentId: assignBudi.id,
      status: "ON_TIME",
      clockInAt: clockInBudi,
      clockInLat: -6.20885,
      clockInLng: 106.84562,
      clockInAccuracy: 12,
      clockInDistanceM: 8,
      lateMinutes: 0,
      selfieInPath: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'><rect fill='%232B9E93' width='200' height='200'/><text fill='white' font-family='sans-serif' font-size='16' font-weight='bold' x='50%' y='50%' text-anchor='middle' dy='.3em'>Selfie Budi</text></svg>",
      submittedAt: clockInBudi,
    },
  });

  // Siti: Telat 8 menit
  const clockInSiti = new Date(today);
  clockInSiti.setHours(7, 18, 0);
  await prisma.attendance.create({
    data: {
      userId: createdEmployees[1].id,
      assignmentId: assignSiti.id,
      status: "LATE",
      clockInAt: clockInSiti,
      clockInLat: -6.20882,
      clockInLng: 106.84561,
      clockInAccuracy: 15,
      clockInDistanceM: 14,
      lateMinutes: 8,
      selfieInPath: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'><rect fill='%238B5E3C' width='200' height='200'/><text fill='white' font-family='sans-serif' font-size='16' font-weight='bold' x='50%' y='50%' text-anchor='middle' dy='.3em'>Selfie Siti</text></svg>",
      submittedAt: clockInSiti,
    },
  });

  // Dewi: Izin Sakit
  await prisma.attendance.create({
    data: {
      userId: createdEmployees[3].id,
      assignmentId: assignDewi.id,
      status: "SICK",
      note: "Flu berat dan demam sejak pagi, izin tidak masuk shift sore.",
      submittedAt: new Date(),
    },
  });

  console.log("✅ Contoh absensi hari ini dibuat");
  console.log("\n🎉 Data Demo Selesai Di-seed!");
}

main()
  .catch((e) => {
    console.error("❌ Seed Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
