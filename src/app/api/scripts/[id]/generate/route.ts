import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { rateLimit } from "@/lib/security/rate-limit";
import { withKeyRotation } from "@/llm-keys/rotation";
import { estimateDurationSeconds } from "@/script-generation/duration";
import { callLlmText } from "@/script-generation/llm-client";
import { checkBasicModeration } from "@/script-generation/moderation";
import { buildScriptPrompt } from "@/script-generation/prompts";
import {
  generateScriptSchema,
  SCRIPT_PUBLIC_COLUMNS,
  scriptUuidSchema,
} from "@/script-generation/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

type RouteContext = { params: Promise<{ id: string }> };

// POST /api/scripts/:id/generate → generate/sempurnakan naskah dengan LLM (BYOK + auto-rotate)
export async function POST(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!rateLimit(`script:gen:${user.id}`, 10, 60_000)) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan generate. Tunggu sebentar lalu coba lagi." },
      { status: 429 },
    );
  }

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

  const parsed = generateScriptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("video_scripts")
    .select("id, keyword_input, content, current_version")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }

  const keywordInput = parsed.data.keywordInput ?? existing.keyword_input ?? "";
  const currentContent = parsed.data.currentContent ?? existing.content ?? "";

  if (parsed.data.mode === "generate" && !keywordInput.trim()) {
    return NextResponse.json(
      { error: "Masukkan kata kunci atau topik terlebih dulu." },
      { status: 400 },
    );
  }
  if (parsed.data.mode === "refine" && !currentContent.trim()) {
    return NextResponse.json(
      { error: "Tulis naskah awal terlebih dulu sebelum disempurnakan AI." },
      { status: 400 },
    );
  }

  // Moderasi dasar sebelum memanggil LLM
  const mod = checkBasicModeration(`${keywordInput} ${currentContent}`);
  if (!mod.allowed) {
    return NextResponse.json({ error: mod.reason }, { status: 400 });
  }

  const prompt = buildScriptPrompt({
    mode: parsed.data.mode,
    keywordInput,
    currentContent,
    targetDurationSec: parsed.data.targetDurationSec,
  });

  let generatedText: string;
  let usedProvider: string;
  let usedModel: string;

  try {
    const out = await withKeyRotation(
      user.id,
      async (key) => callLlmText(key, prompt),
      { preferredProvider: parsed.data.preferredProvider },
    );
    generatedText = out.result.text;
    usedProvider = out.provider;
    usedModel = out.result.model;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memanggil LLM.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const nextVersion = existing.current_version + 1;
  const estimated = estimateDurationSeconds(generatedText);
  const nowIso = new Date().toISOString();

  const { data: updated, error: updateErr } = await db
    .from("video_scripts")
    .update({
      keyword_input: keywordInput.trim() || null,
      content: generatedText,
      target_duration_sec: parsed.data.targetDurationSec,
      estimated_duration_sec: estimated,
      status: "pending_review",
      approved_at: null,
      current_version: nextVersion,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select(SCRIPT_PUBLIC_COLUMNS)
    .single();

  if (updateErr || !updated) {
    return NextResponse.json({ error: "Gagal menyimpan hasil naskah." }, { status: 500 });
  }

  const { data: version } = await db
    .from("video_script_versions")
    .insert({
      script_id: id,
      version_number: nextVersion,
      content: generatedText,
      source: parsed.data.mode === "refine" ? "ai_refined" : "ai_generated",
      provider: usedProvider,
      model: usedModel,
    })
    .select("id, script_id, version_number, content, source, provider, model, created_at")
    .single();

  return NextResponse.json({
    script: updated,
    version,
    meta: { provider: usedProvider, model: usedModel },
  });
}
