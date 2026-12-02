import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * Menyimpan image base64 data URL ke folder `public/uploads/<subDir>/`
 * dan mengembalikan URL path ringkas (`/uploads/...`) agar database tidak membengkak.
 * Bila filesystem read-only (misal environment serverless), fallback mengembalikan dataUrl.
 */
export async function saveImageDataUrl(
  dataUrl: string,
  subDir: "selfies" | "avatars",
  prefix: string
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) {
    return dataUrl;
  }

  const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
  if (!match) {
    return dataUrl;
  }

  const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  const base64Body = match[2];
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `${safePrefix}-${Date.now()}.${ext}`;

  try {
    const targetDir = path.join(process.cwd(), "public", "uploads", subDir);
    await mkdir(targetDir, { recursive: true });
    const filePath = path.join(targetDir, fileName);
    await writeFile(filePath, Buffer.from(base64Body, "base64"));
    return `/uploads/${subDir}/${fileName}`;
  } catch (err) {
    console.warn("Storage fallback (menggunakan dataUrl):", err);
    return dataUrl;
  }
}
