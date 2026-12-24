import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { encryptApiKey, maskApiKey } from "@/llm-keys/crypto";
import {
  LLM_KEY_PUBLIC_COLUMNS,
  updateLlmKeySchema,
  uuidSchema,
} from "@/llm-keys/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

type RouteContext = { params: Promise<{ id: string }> };

// PATCH /api/llm-keys/:id → perbarui metadata, prioritas, status aktif, cooldown, atau ganti key
export async function PATCH(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID API key tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateLlmKeySchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data tidak valid.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.label !== undefined) updates.label = parsed.data.label;
  if (parsed.data.model !== undefined) updates.model = parsed.data.model;
  if (parsed.data.baseUrl !== undefined) updates.base_url = parsed.data.baseUrl;
  if (parsed.data.isActive !== undefined) updates.is_active = parsed.data.isActive;
  if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority;
  if (parsed.data.resetCooldown) {
    updates.cooldown_until = null;
    updates.failure_count = 0;
    updates.last_error = null;
  }
  if (parsed.data.apiKey !== undefined) {
    try {
      updates.encrypted_key = encryptApiKey(parsed.data.apiKey);
      updates.key_preview = maskApiKey(parsed.data.apiKey);
      updates.cooldown_until = null;
      updates.failure_count = 0;
      updates.last_error = null;
    } catch {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi dengan ENCRYPTION_SECRET_KEY yang valid." },
        { status: 500 },
      );
    }
  }

  const { data, error } = await getSupabaseAdmin()
    .from("llm_api_keys")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select(LLM_KEY_PUBLIC_COLUMNS);

  if (error) {
    return NextResponse.json({ error: "Gagal memperbarui API key." }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "API key tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ key: data[0] });
}

// DELETE /api/llm-keys/:id → hapus API key milik user
export async function DELETE(req: NextRequest, context: RouteContext) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID API key tidak valid." }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("llm_api_keys")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return NextResponse.json({ error: "Gagal menghapus API key." }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "API key tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
