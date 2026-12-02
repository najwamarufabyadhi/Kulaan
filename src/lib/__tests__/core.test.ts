import test from "node:test";
import assert from "node:assert/strict";
import { computeWorkedMinutes } from "../time";
import { haversineDistanceM, validateGeoLocation } from "../geo";
import { checkRateLimit, resetRateLimit } from "../rate-limit";

test("computeWorkedMinutes menghitung durasi shift normal dan lintas tengah malam", () => {
  const start = new Date("2026-12-02T00:00:00Z"); // 07:00 WIB
  const end = new Date("2026-12-02T08:00:00Z");   // 15:00 WIB
  assert.equal(computeWorkedMinutes(start, end), 480);

  const nightStart = new Date("2026-12-02T11:00:00Z"); // 18:00 WIB
  const nightEnd = new Date("2026-12-02T19:00:00Z");   // 02:00 WIB (+1 hari)
  assert.equal(computeWorkedMinutes(nightStart, nightEnd), 480);

  // Bila clockOut lebih awal dari clockIn, tidak negatif
  assert.equal(computeWorkedMinutes(end, start), 0);
});

test("haversineDistanceM mengembalikan ~0 untuk koordinat sama dan jarak akurat", () => {
  const same = haversineDistanceM(-6.2088, 106.8456, -6.2088, 106.8456);
  assert.equal(Math.round(same), 0);

  // ~111m per 0.001 derajat lintang
  const moved = haversineDistanceM(-6.2088, 106.8456, -6.2098, 106.8456);
  assert.ok(moved > 100 && moved < 120, `Jarak terukur: ${moved}`);
});

test("validateGeoLocation memvalidasi radius geofencing dan akurasi GPS", () => {
  const storeLat = -6.2088;
  const storeLng = 106.8456;

  // Dalam radius & akurasi bagus
  const inside = validateGeoLocation({
    employeeLat: -6.2089,
    employeeLng: 106.8456,
    employeeAccuracy: 15,
    storeLat,
    storeLng,
    radiusMeters: 100,
    maxGpsAccuracyMeters: 100,
  });
  assert.equal(inside.valid, true);

  // Di luar radius
  const outside = validateGeoLocation({
    employeeLat: -6.215,
    employeeLng: 106.8456,
    employeeAccuracy: 15,
    storeLat,
    storeLng,
    radiusMeters: 100,
    maxGpsAccuracyMeters: 100,
  });
  assert.equal(outside.valid, false);

  // Akurasi GPS terlalu buruk
  const lowAcc = validateGeoLocation({
    employeeLat: storeLat,
    employeeLng: storeLng,
    employeeAccuracy: 250,
    storeLat,
    storeLng,
    radiusMeters: 100,
    maxGpsAccuracyMeters: 100,
  });
  assert.equal(lowAcc.valid, false);
});

test("checkRateLimit membatasi percobaan berlebih dan resetRateLimit memulihkannya", () => {
  const key = "test-login-key";
  resetRateLimit(key);

  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);

  const blocked = checkRateLimit(key, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  resetRateLimit(key);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
});
