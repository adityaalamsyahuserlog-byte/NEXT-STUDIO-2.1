import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { rateLimit } from "@/lib/security/rate-limit";
import { encryptApiKey, maskApiKey } from "@/llm-keys/crypto";
import { listUserLlmKeys } from "@/llm-keys/queries";
import {
  createLlmKeySchema,
  LLM_KEY_PUBLIC_COLUMNS,
  MAX_LLM_KEYS_PER_USER,
} from "@/llm-keys/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

// GET /api/llm-keys → daftar API key milik user yang sedang login (tanpa plaintext/ciphertext)
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { keys, error } = await listUserLlmKeys(user.id);
  if (error) {
    return NextResponse.json({ error: "Gagal memuat daftar API key." }, { status: 500 });
  }
  return NextResponse.json({ keys, maxKeys: MAX_LLM_KEYS_PER_USER });
}

// POST /api/llm-keys → simpan API key baru (terenkripsi AES-256-GCM, maks 10/akun)
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!rateLimit(`llm-key:add:${user.id}`, 20, 60_000)) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi sebentar." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = createLlmKeySchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data tidak valid.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { count, error: countErr } = await db
    .from("llm_api_keys")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (countErr) {
    return NextResponse.json({ error: "Gagal memeriksa kuota API key." }, { status: 500 });
  }
  if ((count ?? 0) >= MAX_LLM_KEYS_PER_USER) {
    return NextResponse.json(
      { error: `Maksimal ${MAX_LLM_KEYS_PER_USER} API key per akun.` },
      { status: 400 },
    );
  }

  let encryptedKey: string;
  try {
    encryptedKey = encryptApiKey(parsed.data.apiKey);
  } catch (err) {
    console.error("encryptApiKey failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Server belum dikonfigurasi dengan ENCRYPTION_SECRET_KEY yang valid." },
      { status: 500 },
    );
  }

  const { data, error } = await db
    .from("llm_api_keys")
    .insert({
      user_id: user.id,
      provider: parsed.data.provider,
      label: parsed.data.label,
      model: parsed.data.model,
      base_url: parsed.data.baseUrl,
      encrypted_key: encryptedKey,
      key_preview: maskApiKey(parsed.data.apiKey),
      priority: count ?? 0,
    })
    .select(LLM_KEY_PUBLIC_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23514") {
      return NextResponse.json(
        { error: `Maksimal ${MAX_LLM_KEYS_PER_USER} API key per akun.` },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "Gagal menyimpan API key." }, { status: 500 });
  }

  return NextResponse.json({ key: data }, { status: 201 });
}
