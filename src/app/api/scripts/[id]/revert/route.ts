import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { estimateDurationSeconds } from "@/script-generation/duration";
import {
  revertScriptSchema,
  SCRIPT_PUBLIC_COLUMNS,
  scriptUuidSchema,
} from "@/script-generation/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

type RouteContext = { params: Promise<{ id: string }> };

// POST /api/scripts/:id/revert → kembalikan naskah ke versi sebelumnya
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

  const parsed = revertScriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Nomor versi tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("video_scripts")
    .select("id, current_version")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }

  const { data: targetVer } = await db
    .from("video_script_versions")
    .select("version_number, content")
    .eq("script_id", id)
    .eq("version_number", parsed.data.versionNumber)
    .maybeSingle();

  if (!targetVer) {
    return NextResponse.json({ error: "Versi yang dipilih tidak ditemukan." }, { status: 404 });
  }

  const nextVersion = existing.current_version + 1;
  const nowIso = new Date().toISOString();

  const { data: updated, error } = await db
    .from("video_scripts")
    .update({
      content: targetVer.content,
      estimated_duration_sec: estimateDurationSeconds(targetVer.content),
      status: "pending_review",
      approved_at: null,
      current_version: nextVersion,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select(SCRIPT_PUBLIC_COLUMNS)
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Gagal mengembalikan versi naskah." }, { status: 500 });
  }

  const { data: version } = await db
    .from("video_script_versions")
    .insert({
      script_id: id,
      version_number: nextVersion,
      content: targetVer.content,
      source: "revert",
    })
    .select("id, script_id, version_number, content, source, provider, model, created_at")
    .single();

  return NextResponse.json({ script: updated, version });
}
