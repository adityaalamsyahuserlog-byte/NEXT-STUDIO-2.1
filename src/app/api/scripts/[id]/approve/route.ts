import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { checkBasicModeration } from "@/script-generation/moderation";
import {
  approveScriptSchema,
  SCRIPT_PUBLIC_COLUMNS,
  scriptUuidSchema,
} from "@/script-generation/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

type RouteContext = { params: Promise<{ id: string }> };

// POST /api/scripts/:id/approve → Checkpoint 1 (setujui atau tolak/revisi naskah)
export async function POST(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!scriptUuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID naskah tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = approveScriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Keputusan tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("video_scripts")
    .select("id, content")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }

  if (parsed.data.decision === "approved") {
    if (!existing.content.trim()) {
      return NextResponse.json(
        { error: "Naskah masih kosong dan belum bisa disetujui." },
        { status: 400 },
      );
    }
    const mod = checkBasicModeration(existing.content);
    if (!mod.allowed) {
      return NextResponse.json({ error: mod.reason }, { status: 400 });
    }
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error } = await db
    .from("video_scripts")
    .update({
      status: parsed.data.decision,
      approved_at: parsed.data.decision === "approved" ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select(SCRIPT_PUBLIC_COLUMNS)
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Gagal memperbarui status naskah." }, { status: 500 });
  }

  return NextResponse.json({ script: updated });
}
