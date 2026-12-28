import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createSupabaseSignedDownloadUrl,
  getActiveStorageProvider,
} from "@/storage-approval/storage-provider";

const uuidSchema = z.string().uuid("ID video tidak valid.");

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/videos/:id/download → siapkan signed URL sementara dari Cloudflare R2
export async function GET(_req: NextRequest, context: RouteContext) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID video tidak valid." }, { status: 400 });
  }

  const { data: video } = await getSupabaseAdmin()
    .from("rendered_videos")
    .select("id, r2_file_key, approval_status, expires_at")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!video) {
    return NextResponse.json({ error: "Video tidak ditemukan." }, { status: 404 });
  }

  if (video.approval_status !== "approved") {
    return NextResponse.json(
      { error: "Video harus disetujui di Checkpoint 2 terlebih dulu sebelum didownload." },
      { status: 400 },
    );
  }

  const provider = getActiveStorageProvider();

  if (provider === "supabase") {
    const signed = await createSupabaseSignedDownloadUrl(video.r2_file_key, 3600);
    if (signed.error || !signed.url) {
      return NextResponse.json(
        {
          error: `Gagal membuat link download dari Supabase Storage: ${signed.error ?? "unknown"}. Pastikan bucket private "rendered-videos" sudah dibuat di Supabase → Storage.`,
        },
        { status: 500 },
      );
    }

    await getSupabaseAdmin()
      .from("rendered_videos")
      .update({ downloaded_at: new Date().toISOString() })
      .eq("id", video.id)
      .eq("user_id", auth.user.id);

    return NextResponse.json({
      url: signed.url,
      provider: "supabase",
      expiresInSeconds: 3600,
    });
  }

  return NextResponse.json(
    {
      error:
        "Variabel R2 sudah terisi. Install @aws-sdk/client-s3 dan @aws-sdk/s3-request-presigner lalu aktifkan handler signed URL R2.",
      r2FileKey: video.r2_file_key,
    },
    { status: 501 },
  );
}
