import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isR2Configured } from "./r2-config";

export const SUPABASE_VIDEO_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET?.trim() || "rendered-videos";

export type ActiveStorageProvider = "r2" | "supabase";

/**
 * Pilih storage aktif secara otomatis:
 * - Jika 4 variabel Cloudflare R2 lengkap di `.env.local`, pakai `"r2"`.
 * - Jika belum, pakai `"supabase"` (Supabase Storage) untuk tahap uji coba awal.
 */
export function getActiveStorageProvider(): ActiveStorageProvider {
  return isR2Configured() ? "r2" : "supabase";
}

/** Buat signed URL sementara (default 1 jam) dari Supabase Storage (private bucket). */
export async function createSupabaseSignedDownloadUrl(
  fileKey: string,
  expiresInSeconds = 3600,
): Promise<{ url: string | null; error: string | null }> {
  const { data, error } = await getSupabaseAdmin()
    .storage
    .from(SUPABASE_VIDEO_BUCKET)
    .createSignedUrl(fileKey, expiresInSeconds, { download: true });

  if (error || !data?.signedUrl) {
    return { url: null, error: error?.message ?? "Gagal membuat link download." };
  }
  return { url: data.signedUrl, error: null };
}

/** Hapus file fisik dari Supabase Storage (dipanggil saat user hapus video / cron 7 hari). */
export async function deleteSupabaseStoredFiles(
  fileKeys: string[],
): Promise<{ error: string | null }> {
  const cleanKeys = fileKeys.filter(Boolean);
  if (cleanKeys.length === 0) return { error: null };

  const { error } = await getSupabaseAdmin()
    .storage
    .from(SUPABASE_VIDEO_BUCKET)
    .remove(cleanKeys);

  return { error: error?.message ?? null };
}
