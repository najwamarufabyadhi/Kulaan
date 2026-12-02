#!/bin/bash
# deploy.sh — Script deploy ke VPS
# Jalankan: chmod +x deploy.sh && ./deploy.sh

set -e

echo "🚀 Memulai deployment Aplikasi Absensi Kedai Kopi..."

# ─── Pastikan .env.production ada ──────────────────────
if [ ! -f ".env.production" ]; then
  echo "❌ File .env.production tidak ditemukan!"
  echo "   Salin .env.example ke .env.production dan isi nilainya."
  exit 1
fi

# Load env
export $(grep -v '^#' .env.production | xargs)

# ─── Pull kode terbaru ──────────────────────────────────
echo "📦 Pull kode terbaru..."
git pull origin main

# ─── Build & start containers ──────────────────────────
echo "🔨 Build Docker image..."
docker compose --env-file .env.production build --no-cache app

echo "🗄️  Jalankan migrasi database..."
docker compose --env-file .env.production run --rm app npx prisma migrate deploy

echo "🌱 Jalankan seed (skip jika sudah ada data)..."
docker compose --env-file .env.production run --rm app npm run db:seed || true

echo "🔄 Restart containers..."
docker compose --env-file .env.production up -d --force-recreate app nginx

echo "🧹 Cleanup image lama..."
docker image prune -f

echo ""
echo "✅ Deployment selesai!"
echo "   App berjalan di: $NEXT_PUBLIC_APP_URL"
echo ""
echo "📋 Cek status: docker compose ps"
echo "📄 Lihat log:  docker compose logs -f app"

