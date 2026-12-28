import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";

const uuidSchema = z.string().uuid("ID job tidak valid.");

type RouteContext = { params: Promise<{ id: string }> };

// DELETE /api/render-jobs/:id → batalkan job yang masih berstatus queued
export async function DELETE(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID job tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("render_jobs")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .eq("status", "queued")
    .select("id");

  if (error) {
    return NextResponse.json({ error: "Gagal membatalkan antrian." }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json(
      { error: "Job tidak ditemukan atau sudah tidak bisa dibatalkan." },
      { status: 404 },
    );
  }

  return NextResponse.json({ cancelled: true, id });
}
