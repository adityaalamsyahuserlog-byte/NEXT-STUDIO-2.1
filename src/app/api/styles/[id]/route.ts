import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";

const uuidSchema = z.string().uuid("ID gaya tidak valid.");

type RouteContext = { params: Promise<{ id: string }> };

// DELETE /api/styles/:id → hapus gaya custom milik user sendiri
export async function DELETE(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID gaya tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("video_styles")
    .delete()
    .eq("id", id)
    .eq("owner_id", auth.user.id)
    .select("id");

  if (error) return NextResponse.json({ error: "Gagal menghapus gaya." }, { status: 500 });
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Gaya tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
