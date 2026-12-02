/**
 * Geofencing utilities — validasi lokasi absensi
 * Semua validasi dilakukan di SERVER, bukan di client
 */

/** Radius bumi dalam meter */
const EARTH_RADIUS_M = 6371000;

/**
 * Hitung jarak antara dua koordinat menggunakan formula Haversine
 * @returns jarak dalam meter
 */
export function haversineDistanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export interface GeoValidationResult {
  valid: boolean;
  distanceM: number;
  reason?: string;
}

/**
 * Validasi apakah koordinat karyawan dalam radius kedai
 */
export function validateGeoLocation(params: {
  employeeLat: number;
  employeeLng: number;
  employeeAccuracy: number;
  storeLat: number;
  storeLng: number;
  radiusMeters: number;
  maxGpsAccuracyMeters: number;
}): GeoValidationResult {
  const {
    employeeLat,
    employeeLng,
    employeeAccuracy,
    storeLat,
    storeLng,
    radiusMeters,
    maxGpsAccuracyMeters,
  } = params;

  // Cek akurasi GPS dulu
  if (employeeAccuracy > maxGpsAccuracyMeters) {
    return {
      valid: false,
      distanceM: 0,
      reason: `Akurasi GPS terlalu rendah (${Math.round(employeeAccuracy)} m). Aktifkan GPS dan coba di tempat terbuka.`,
    };
  }

  const distanceM = haversineDistanceM(
    employeeLat,
    employeeLng,
    storeLat,
    storeLng
  );

  if (distanceM > radiusMeters) {
    return {
      valid: false,
      distanceM: Math.round(distanceM),
      reason: `Kamu berada ${Math.round(distanceM)} m dari kedai (radius maksimum ${radiusMeters} m). Pastikan kamu sudah di lokasi kedai.`,
    };
  }

  return { valid: true, distanceM: Math.round(distanceM) };
}

