import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";

const uuidSchema = z.string().uuid("ID video tidak valid.");
const approveSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

type RouteContext = { params: Promise<{ id: string }> };

// POST /api/videos/:id/approve → Checkpoint 2 (approval final video)
export async function POST(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID video tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Keputusan tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("rendered_videos")
    .update({ approval_status: parsed.data.decision })
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("*");

  if (error) return NextResponse.json({ error: "Gagal memperbarui status video." }, { status: 500 });
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Video tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ video: data[0] });
}
