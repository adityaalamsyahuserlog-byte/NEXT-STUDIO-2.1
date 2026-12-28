import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  deleteSupabaseStoredFiles,
  getActiveStorageProvider,
} from "@/storage-approval/storage-provider";

// POST /api/cron/cleanup-videos → hapus metadata video yang melewati retensi 7 hari.
// Diproteksi dengan header Authorization: Bearer <CRON_SECRET>.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  const { data: expired, error } = await getSupabaseAdmin()
    .from("rendered_videos")
    .delete()
    .lte("expires_at", nowIso)
    .select("id, r2_file_key");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const keys = (expired ?? []).map((row) => row.r2_file_key);
  let storageCleanupError: string | null = null;
  if (keys.length > 0 && getActiveStorageProvider() === "supabase") {
    const res = await deleteSupabaseStoredFiles(keys);
    storageCleanupError = res.error;
  }

  return NextResponse.json({
    deletedCount: expired?.length ?? 0,
    provider: getActiveStorageProvider(),
    storageCleanupError,
    r2KeysToDelete: keys,
  });
}
