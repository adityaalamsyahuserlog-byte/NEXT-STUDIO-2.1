import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getDaysRemaining } from "@/storage-approval/constants";
import {
  getUserStorageQuota,
  type RenderedVideoRow,
} from "@/storage-approval/quota";
import { isR2Configured } from "@/storage-approval/r2-config";
import { getActiveStorageProvider } from "@/storage-approval/storage-provider";

// GET /api/videos → daftar video hasil render milik user + kuota 500MB + status R2
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [{ data, error }, quota] = await Promise.all([
    getSupabaseAdmin()
      .from("rendered_videos")
      .select("*")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false }),
    getUserStorageQuota(auth.user.id),
  ]);

  if (error) {
    return NextResponse.json({ error: "Gagal memuat daftar video." }, { status: 500 });
  }

  const nowMs = Date.now();
  const videos = ((data ?? []) as RenderedVideoRow[]).map((v) => ({
    ...v,
    days_remaining: getDaysRemaining(v.expires_at, nowMs),
  }));

  return NextResponse.json({
    videos,
    quota,
    r2Configured: isR2Configured(),
    storageProvider: getActiveStorageProvider(),
  });
}
