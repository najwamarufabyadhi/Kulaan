import { format, formatInTimeZone, toZonedTime } from "date-fns-tz";
import { addMinutes, differenceInMinutes, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";

export const WIB = "Asia/Jakarta";

/** Ambil waktu sekarang dalam zona WIB */
export function nowWIB(): Date {
  return toZonedTime(new Date(), WIB);
}

/** Format tanggal ke string WIB */
export function formatWIB(date: Date | string, fmt: string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return formatInTimeZone(d, WIB, fmt, { locale: localeId });
}

/** Format waktu singkat: "07:30" */
export function formatTime(date: Date | string): string {
  return formatWIB(date, "HH:mm");
}

/** Format tanggal panjang: "Senin, 11 November 2026" */
export function formatDateLong(date: Date | string): string {
  return formatWIB(date, "EEEE, d MMMM yyyy");
}

/** Format tanggal pendek: "11 Nov 2026" */
export function formatDateShort(date: Date | string): string {
  return formatWIB(date, "d MMM yyyy");
}

/**
 * Hitung apakah clock-in tepat waktu atau telat
 * @param clockInAt waktu absen masuk aktual (UTC)
 * @param shiftDate tanggal shift (Date object, hanya tanggal)
 * @param shiftStartTime jam mulai shift "HH:mm"
 * @param toleranceMinutes toleransi telat dalam menit
 */
export function computeLateMinutes(
  clockInAt: Date,
  shiftDate: Date,
  shiftStartTime: string,
  toleranceMinutes: number
): number {
  const [hours, minutes] = shiftStartTime.split(":").map(Number);

  // Buat datetime shift start dalam WIB lalu convert ke UTC
  const shiftDateWIB = toZonedTime(shiftDate, WIB);
  shiftDateWIB.setHours(hours, minutes, 0, 0);

  const shiftStartUTC = new Date(
    shiftDateWIB.getTime() - 7 * 60 * 60 * 1000 // WIB = UTC+7
  );

  const diff = differenceInMinutes(clockInAt, shiftStartUTC);
  return Math.max(0, diff - toleranceMinutes);
}

/**
 * Hitung apakah clock-in masih dalam window
 * @param now waktu sekarang (UTC)
 * @param shiftDate tanggal shift
 * @param shiftStartTime "HH:mm"
 * @param earlyMinutes berapa menit sebelum shift bisa mulai absen
 */
export function isWithinClockInWindow(
  now: Date,
  shiftDate: Date,
  shiftStartTime: string,
  shiftEndTime: string,
  earlyMinutes: number,
  crossesMidnight: boolean
): boolean {
  const [sh, sm] = shiftStartTime.split(":").map(Number);
  const [eh, em] = shiftEndTime.split(":").map(Number);

  const shiftDateWIB = toZonedTime(shiftDate, WIB);

  const shiftStart = new Date(shiftDateWIB);
  shiftStart.setHours(sh, sm, 0, 0);

  const shiftEnd = new Date(shiftDateWIB);
  shiftEnd.setHours(eh, em, 0, 0);
  if (crossesMidnight) shiftEnd.setDate(shiftEnd.getDate() + 1);

  const windowOpen = addMinutes(shiftStart, -earlyMinutes);

  const nowWIBTime = toZonedTime(now, WIB);
  return nowWIBTime >= windowOpen && nowWIBTime <= shiftEnd;
}

/** Hitung total menit kerja antara clock-in dan clock-out */
export function computeWorkedMinutes(
  clockInAt: Date,
  clockOutAt: Date
): number {
  return Math.max(0, differenceInMinutes(clockOutAt, clockInAt));
}

/** Format menit kerja ke "X jam Y menit" */
export function formatWorkedTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
}

/** Dapatkan tanggal hari ini dalam WIB (tanpa jam) */
export function todayWIB(): Date {
  const now = toZonedTime(new Date(), WIB);
  now.setHours(0, 0, 0, 0);
  return now;
}

