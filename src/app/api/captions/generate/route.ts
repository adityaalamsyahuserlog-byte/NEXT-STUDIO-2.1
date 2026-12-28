import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { rateLimit } from "@/lib/security/rate-limit";
import { generateCaptionAndHashtags } from "@/caption-hashtag/generate";
import { generateCaptionRequestSchema } from "@/caption-hashtag/schemas";

// POST /api/captions/generate → generate caption + hashtag opsional dari naskah
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!rateLimit(`caption:gen:${auth.user.id}`, 10, 60_000)) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan generate caption. Tunggu sebentar." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = generateCaptionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: script } = await db
    .from("video_scripts")
    .select("id, content")
    .eq("id", parsed.data.scriptId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!script) {
    return NextResponse.json({ error: "Naskah tidak ditemukan." }, { status: 404 });
  }
  if (!script.content.trim()) {
    return NextResponse.json({ error: "Naskah masih kosong." }, { status: 400 });
  }

  let result;
  try {
    result = await generateCaptionAndHashtags({
      userId: auth.user.id,
      scriptContent: script.content,
      platform: parsed.data.platform,
      preferredProvider: parsed.data.preferredProvider,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal generate caption.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const { data: saved, error } = await db
    .from("video_captions")
    .insert({
      script_id: script.id,
      user_id: auth.user.id,
      caption: result.caption,
      hashtags: result.hashtags,
      platform: parsed.data.platform,
      provider: result.provider,
      model: result.model,
    })
    .select("*")
    .single();

  if (error || !saved) {
    return NextResponse.json({ error: "Gagal menyimpan caption." }, { status: 500 });
  }

  return NextResponse.json({ caption: saved }, { status: 201 });
}
