import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { estimateDurationSeconds } from "@/script-generation/duration";
import { getUserScriptWithVersions } from "@/script-generation/queries";
import {
  SCRIPT_PUBLIC_COLUMNS,
  scriptUuidSchema,
  updateScriptSchema,
} from "@/script-generation/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/scripts/:id → detail naskah + riwayat versi
export async function GET(_req: NextRequest, context: RouteContext) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!scriptUuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID naskah tidak valid." }, { status: 400 });
  }

  const { script, versions, error } = await getUserScriptWithVersions(user.id, id);
  if (error) return NextResponse.json({ error: "Gagal memuat naskah." }, { status: 500 });
  if (!script) return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });

  return NextResponse.json({ script, versions });
}

// PATCH /api/scripts/:id → auto-save draft / edit manual / simpan snapshot versi
export async function PATCH(req: NextRequest, context: RouteContext) {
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

  const parsed = updateScriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("video_scripts")
    .select("id, content, current_version, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: nowIso };
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.sourceMode !== undefined) updates.source_mode = parsed.data.sourceMode;
  if (parsed.data.keywordInput !== undefined) {
    updates.keyword_input = parsed.data.keywordInput || null;
  }
  if (parsed.data.targetDurationSec !== undefined) {
    updates.target_duration_sec = parsed.data.targetDurationSec;
  }
  if (parsed.data.content !== undefined) {
    updates.content = parsed.data.content;
    updates.estimated_duration_sec = estimateDurationSeconds(parsed.data.content);
    // Kalau naskah sebelumnya sudah disetujui lalu diubah, kembali ke pending_review
    if (parsed.data.content !== existing.content && existing.status === "approved") {
      updates.status = "pending_review";
      updates.approved_at = null;
    }
  }

  let newVersionNumber: number | null = null;
  if (parsed.data.saveVersion && parsed.data.content !== undefined) {
    newVersionNumber = existing.current_version + 1;
    updates.current_version = newVersionNumber;
  }

  const { data: updated, error } = await db
    .from("video_scripts")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select(SCRIPT_PUBLIC_COLUMNS)
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Gagal menyimpan perubahan." }, { status: 500 });
  }

  if (newVersionNumber !== null && parsed.data.content !== undefined) {
    await db.from("video_script_versions").insert({
      script_id: id,
      version_number: newVersionNumber,
      content: parsed.data.content,
      source: "manual",
    });
  }

  return NextResponse.json({ script: updated });
}

// DELETE /api/scripts/:id → hapus naskah beserta riwayat versinya
export async function DELETE(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!scriptUuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID naskah tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("video_scripts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");

  if (error) return NextResponse.json({ error: "Gagal menghapus naskah." }, { status: 500 });
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
