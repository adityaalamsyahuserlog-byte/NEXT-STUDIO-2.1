import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { rateLimit } from "@/lib/security/rate-limit";
import { findBuiltInStyle } from "@/video-style-templates/presets";
import type { StyleConfig } from "@/video-style-templates/schemas";
import {
  generateEditSpecRequestSchema,
  sumSpecDuration,
} from "@/video-code-render/edit-spec-schema";
import { generateValidatedEditSpec } from "@/video-code-render/generate-edit-spec";

// POST /api/edit-specs/generate → generate JSON edit-spec tervalidasi Zod (maks 3x retry)
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!rateLimit(`edit-spec:gen:${auth.user.id}`, 8, 60_000)) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan generate edit-spec. Tunggu sebentar." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = generateEditSpecRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();

  // Pastikan naskah milik user dan SUDAH lolos Checkpoint 1 (approved)
  const { data: script } = await db
    .from("video_scripts")
    .select("id, user_id, content, target_duration_sec, status")
    .eq("id", parsed.data.scriptId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!script) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }
  if (script.status !== "approved") {
    return NextResponse.json(
      { error: "Naskah harus disetujui di Checkpoint 1 dulu sebelum generate edit-spec." },
      { status: 400 },
    );
  }

  // Ambil definisi gaya (preset admin atau custom privat milik user)
  let styleName = "";
  let styleConfig: StyleConfig | null = null;

  if (parsed.data.styleSource === "preset") {
    const preset = findBuiltInStyle(parsed.data.styleKey);
    if (!preset) {
      return NextResponse.json({ error: "Preset gaya tidak ditemukan." }, { status: 404 });
    }
    styleName = preset.name;
    styleConfig = preset.config;
  } else {
    const { data: custom } = await db
      .from("video_styles")
      .select("id, owner_id, name, config, is_public, review_status")
      .eq("id", parsed.data.styleKey)
      .maybeSingle();

    const canUse =
      custom &&
      (custom.owner_id === auth.user.id ||
        (custom.is_public && custom.review_status === "approved"));

    if (!canUse) {
      return NextResponse.json(
        { error: "Gaya custom tidak ditemukan atau bukan milik akun Anda." },
        { status: 404 },
      );
    }
    styleName = custom.name;
    styleConfig = custom.config as StyleConfig;
  }

  let genResult;
  try {
    genResult = await generateValidatedEditSpec({
      userId: auth.user.id,
      scriptContent: script.content,
      targetDurationSec: script.target_duration_sec,
      resolution: parsed.data.resolution,
      styleName,
      styleConfig,
      preferredProvider: parsed.data.preferredProvider,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal generate JSON edit-spec.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  // Cari nomor versi terakhir
  const { data: latestRow } = await db
    .from("video_edit_specs")
    .select("version_number")
    .eq("script_id", script.id)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latestRow?.version_number ?? 0) + 1;
  const totalDurationSec = sumSpecDuration(genResult.spec);

  const { data: saved, error: saveErr } = await db
    .from("video_edit_specs")
    .insert({
      script_id: script.id,
      user_id: auth.user.id,
      style_source: parsed.data.styleSource,
      style_key: parsed.data.styleKey,
      style_name: styleName,
      spec_json: genResult.spec,
      total_duration_sec: totalDurationSec,
      attempts_used: genResult.attemptsUsed,
      provider: genResult.provider,
      model: genResult.model,
      version_number: nextVersion,
    })
    .select("*")
    .single();

  if (saveErr || !saved) {
    return NextResponse.json({ error: "Gagal menyimpan JSON edit-spec." }, { status: 500 });
  }

  return NextResponse.json({ editSpec: saved }, { status: 201 });
}
