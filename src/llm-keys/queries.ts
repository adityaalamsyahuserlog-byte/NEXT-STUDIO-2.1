import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { LLM_KEY_PUBLIC_COLUMNS, type LlmKeyPublic } from "./schemas";

/**
 * Ambil daftar API key milik user (hanya kolom publik aman, tanpa `encrypted_key`).
 * Juga menghitung flag `in_cooldown` di server.
 */
export async function listUserLlmKeys(userId: string): Promise<{
  keys: LlmKeyPublic[];
  error: string | null;
}> {
  const { data, error } = await getSupabaseAdmin()
    .from("llm_api_keys")
    .select(LLM_KEY_PUBLIC_COLUMNS)
    .eq("user_id", userId)
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return { keys: [], error: error.message };
  }

  const now = Date.now();
  const keys = ((data ?? []) as LlmKeyPublic[]).map((k) => ({
    ...k,
    in_cooldown: Boolean(k.cooldown_until && new Date(k.cooldown_until).getTime() > now),
  }));

  return { keys, error: null };
}
