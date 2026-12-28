import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import {
  deleteSupabaseStoredFiles,
  getActiveStorageProvider,
} from "@/storage-approval/storage-provider";

const uuidSchema = z.string().uuid("ID video tidak valid.");

type RouteContext = { params: Promise<{ id: string }> };

// DELETE /api/videos/:id → hapus metadata video untuk membebaskan kuota 500MB
export async function DELETE(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID video tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("rendered_videos")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("id, r2_file_key");

  if (error) return NextResponse.json({ error: "Gagal menghapus video." }, { status: 500 });
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Video tidak ditemukan." }, { status: 404 });
  }

  const fileKey = data[0].r2_file_key;
  if (getActiveStorageProvider() === "supabase" && fileKey) {
    await deleteSupabaseStoredFiles([fileKey]);
  }

  return NextResponse.json({
    deleted: true,
    id,
    r2FileKey: fileKey,
  });
}
