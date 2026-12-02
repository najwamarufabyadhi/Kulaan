import { z } from "zod";

// ─────────────────────────────────────────────
// Auth Validators
// ─────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().email("Email tidak valid"),
  username: z
    .string()
    .min(3, "Username minimal 3 karakter")
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, "Username hanya boleh huruf, angka, dan _")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .regex(/^[0-9+\-\s]+$/, "Nomor HP tidak valid")
    .min(9)
    .max(20)
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .regex(/[A-Z]/, "Password harus ada huruf kapital")
    .regex(/[0-9]/, "Password harus ada angka"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Password tidak cocok",
  path: ["confirmPassword"],
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
  newPassword: z
    .string()
    .min(8, "Password baru minimal 8 karakter")
    .regex(/[A-Z]/, "Password harus ada huruf kapital")
    .regex(/[0-9]/, "Password harus ada angka"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Password tidak cocok",
  path: ["confirmPassword"],
});

// ─────────────────────────────────────────────
// Shift Validators
// ─────────────────────────────────────────────

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const shiftSchema = z.object({
  name: z.string().min(1, "Nama shift wajib diisi").max(50),
  startTime: z.string().regex(timeRegex, "Format jam: HH:mm"),
  endTime: z.string().regex(timeRegex, "Format jam: HH:mm"),
  crossesMidnight: z.boolean().default(false),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Warna harus format hex")
    .default("#1F4D36"),
  type: z.enum(["REGULAR", "STANDBY"]).default("REGULAR"),
});

// ─────────────────────────────────────────────
// Absensi Validators
// ─────────────────────────────────────────────

export const clockInSchema = z.object({
  assignmentId: z.string().cuid("ID assignment tidak valid"),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().positive("Akurasi GPS tidak valid"),
  selfieDataUrl: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,/, "Format selfie tidak valid"),
});

export const clockOutSchema = z.object({
  attendanceId: z.string().cuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().positive(),
});

export const permitSchema = z.object({
  assignmentId: z.string().cuid(),
  type: z.enum(["PERMIT", "SICK"]),
  note: z.string().max(500).optional(),
}).superRefine((data, ctx) => {
  if (data.type === "SICK" && (!data.note || data.note.trim().length < 3)) {
    ctx.addIssue({
      code: "custom",
      message: "Keterangan sakit wajib diisi (minimal 3 karakter)",
      path: ["note"],
    });
  }
});

export const correctAttendanceSchema = z.object({
  attendanceId: z.string().cuid(),
  clockInAt: z.string().datetime().optional(),
  clockOutAt: z.string().datetime().optional(),
  status: z
    .enum(["ON_TIME", "LATE", "ABSENT", "NEEDS_FIX", "EMERGENCY", "PERMIT", "SICK"])
    .optional(),
  note: z.string().max(500).optional(),
  reason: z.string().min(5, "Alasan koreksi wajib diisi (min 5 karakter)"),
});

// ─────────────────────────────────────────────
// Karyawan Validators
// ─────────────────────────────────────────────

export const createEmployeeSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  username: z.string().min(3).max(30).optional().or(z.literal("")),
  phone: z.string().min(9).max(20).optional().or(z.literal("")),
  position: z.string().max(50).optional().or(z.literal("")),
  password: z.string().min(8),
});

// ─────────────────────────────────────────────
// Setting Validators
// ─────────────────────────────────────────────

export const settingSchema = z.object({
  storeName: z.string().min(1).max(100),
  storeLat: z.number().min(-90).max(90).nullable(),
  storeLng: z.number().min(-180).max(180).nullable(),
  radiusMeters: z.number().int().min(10).max(5000),
  lateToleranceMinutes: z.number().int().min(0).max(120),
  earlyClockInMinutes: z.number().int().min(0).max(120),
  maxGpsAccuracyMeters: z.number().int().min(10).max(500),
  standbyResponseMinutes: z.number().int().min(1).max(60),
  requireIzinNote: z.boolean(),
});

// ─────────────────────────────────────────────
// Standby Validators
// ─────────────────────────────────────────────

export const callStandbySchema = z.object({
  standbyAssignmentId: z.string().cuid(),
  replacedAttendanceId: z.string().cuid().optional(),
  reason: z.string().min(5, "Alasan darurat wajib diisi").max(500),
});

export const respondStandbySchema = z.object({
  standbyCallId: z.string().cuid(),
  response: z.enum(["ACCEPTED", "DECLINED"]),
});

