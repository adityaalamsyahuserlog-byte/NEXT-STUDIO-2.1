import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { estimateDurationSeconds } from "@/script-generation/duration";
import { checkBasicModeration } from "@/script-generation/moderation";
import { listUserScripts } from "@/script-generation/queries";
import {
  createScriptSchema,
  SCRIPT_PUBLIC_COLUMNS,
} from "@/script-generation/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

// GET /api/scripts → daftar semua naskah milik user
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scripts, error } = await listUserScripts(user.id);
  if (error) {
    return NextResponse.json({ error: "Gagal memuat daftar naskah." }, { status: 500 });
  }
  return NextResponse.json({ scripts });
}

// POST /api/scripts → buat draft naskah baru (dari keyword atau manual)
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = createScriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const content = parsed.data.content?.trim() ?? "";
  const keywordInput = parsed.data.keywordInput?.trim() ?? "";

  const modCheck = checkBasicModeration(`${parsed.data.title} ${keywordInput} ${content}`);
  if (!modCheck.allowed) {
    return NextResponse.json({ error: modCheck.reason }, { status: 400 });
  }

  const estimated = estimateDurationSeconds(content);
  const db = getSupabaseAdmin();

  const { data: created, error } = await db
    .from("video_scripts")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      source_mode: parsed.data.sourceMode,
      keyword_input: keywordInput || null,
      content,
      target_duration_sec: parsed.data.targetDurationSec,
      estimated_duration_sec: estimated,
      status: "draft",
      current_version: 1,
    })
    .select(SCRIPT_PUBLIC_COLUMNS)
    .single();

  if (error || !created) {
    return NextResponse.json({ error: "Gagal membuat draft naskah." }, { status: 500 });
  }

  if (content) {
    await db.from("video_script_versions").insert({
      script_id: created.id,
      version_number: 1,
      content,
      source: "manual",
    });
  }

  return NextResponse.json({ script: created }, { status: 201 });
}
