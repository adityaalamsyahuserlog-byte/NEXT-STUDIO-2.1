import fs from "node:fs";

const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "rendered-videos";

/**
 * Upload file .mp4 ke storage aktif.
 * Saat ini menggunakan Supabase Storage (bucket privat `rendered-videos`) untuk uji coba awal.
 * Ketika Cloudflare R2 sudah aktif (docs/PANDUAN-MIGRASI-R2.md), upload S3 PutObject ditambahkan di sini.
 */
export async function uploadRenderedVideo({ supabase, filePath, objectKey }) {
  const fileBuffer = fs.readFileSync(filePath);

  const { error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(objectKey, fileBuffer, {
      contentType: "video/mp4",
      upsert: true,
    });

  if (error) {
    throw new Error(
      `Gagal upload ke Supabase Storage bucket "${SUPABASE_BUCKET}": ${error.message}`,
    );
  }

  return { provider: "supabase", bucket: SUPABASE_BUCKET, objectKey };
}
