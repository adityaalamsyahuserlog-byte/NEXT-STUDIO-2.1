import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { decryptApiKey, sanitizeErrorMessage } from "./crypto";
import type { LlmProvider } from "./schemas";

export interface DecryptedLlmKey {
  id: string;
  provider: LlmProvider;
  label: string;
  model: string | null;
  baseUrl: string | null;
  apiKey: string;
  failureCount: number;
}

interface RawKeyRow {
  id: string;
  provider: LlmProvider;
  label: string;
  model: string | null;
  base_url: string | null;
  encrypted_key: string;
  cooldown_until: string | null;
  failure_count: number;
}

/** Error wrapper agar pemanggil bisa menandai apakah error layak di-rotate ke key lain. */
export class LlmRotatableError extends Error {
  readonly isRateLimit: boolean;
  readonly cooldownMinutes?: number;

  constructor(
    message: string,
    opts?: { isRateLimit?: boolean; cooldownMinutes?: number },
  ) {
    super(message);
    this.name = "LlmRotatableError";
    this.isRateLimit = opts?.isRateLimit ?? false;
    this.cooldownMinutes = opts?.cooldownMinutes;
  }
}

/**
 * Ambil daftar API key aktif milik user yang tidak sedang dalam masa cooldown,
 * sudah diurutkan berdasarkan prioritas & rotasi paling lama tidak dipakai.
 */
export async function getAvailableKeys(
  userId: string,
  preferredProvider?: LlmProvider,
): Promise<DecryptedLlmKey[]> {
  const db = getSupabaseAdmin();
  let query = db
    .from("llm_api_keys")
    .select("id, provider, label, model, base_url, encrypted_key, cooldown_until, failure_count")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("priority", { ascending: true })
    .order("last_used_at", { ascending: true, nullsFirst: true })
    .order("created_at", { ascending: true });

  if (preferredProvider) {
    query = query.eq("provider", preferredProvider);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal mengambil API key LLM: ${error.message}`);
  }

  const now = Date.now();
  const rows = (data ?? []) as RawKeyRow[];
  const ready = rows.filter(
    (row) => !row.cooldown_until || new Date(row.cooldown_until).getTime() <= now,
  );

  return ready.map((row) => ({
    id: row.id,
    provider: row.provider,
    label: row.label,
    model: row.model,
    baseUrl: row.base_url,
    apiKey: decryptApiKey(row.encrypted_key),
    failureCount: row.failure_count,
  }));
}

export async function markKeySuccess(keyId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await getSupabaseAdmin()
    .from("llm_api_keys")
    .update({
      last_used_at: nowIso,
      failure_count: 0,
      cooldown_until: null,
      last_error: null,
      updated_at: nowIso,
    })
    .eq("id", keyId);
}

export async function markKeyFailure(
  keyId: string,
  opts: {
    errorMessage: string;
    currentFailureCount: number;
    apiKey?: string;
    isRateLimit?: boolean;
    cooldownMinutes?: number;
  },
): Promise<void> {
  const nextFailures = opts.currentFailureCount + 1;
  // Rate limit: default 15 menit. Error lain: backoff eksponensial (2, 4, 8... maks 60 menit).
  const minutes =
    opts.cooldownMinutes ??
    (opts.isRateLimit ? 15 : Math.min(Math.pow(2, nextFailures), 60));
  const cooldownUntil = new Date(Date.now() + minutes * 60_000).toISOString();
  const nowIso = new Date().toISOString();

  await getSupabaseAdmin()
    .from("llm_api_keys")
    .update({
      failure_count: nextFailures,
      cooldown_until: cooldownUntil,
      last_error: sanitizeErrorMessage(opts.errorMessage, opts.apiKey),
      updated_at: nowIso,
    })
    .eq("id", keyId);
}

/**
 * Jalankan fungsi pemanggilan LLM dengan auto-rotate antar API key milik user.
 * - Kalau key pertama kena limit/error rotatable (`LlmRotatableError`), key itu
 *   otomatis masuk cooldown dan sistem lanjut ke key berikutnya.
 * - Kalau semua key habis atau sedang cooldown, melempar error yang jelas.
 */
export async function withKeyRotation<T>(
  userId: string,
  run: (key: DecryptedLlmKey) => Promise<T>,
  opts?: { preferredProvider?: LlmProvider },
): Promise<{ result: T; keyId: string; provider: LlmProvider }> {
  const keys = await getAvailableKeys(userId, opts?.preferredProvider);
  if (keys.length === 0) {
    throw new Error(
      "Tidak ada API key LLM yang aktif dan siap dipakai. Tambahkan atau aktifkan API key di menu Pengaturan → API Key LLM.",
    );
  }

  let lastError: unknown;
  for (const key of keys) {
    try {
      const result = await run(key);
      await markKeySuccess(key.id);
      return { result, keyId: key.id, provider: key.provider };
    } catch (err) {
      lastError = err;
      if (err instanceof LlmRotatableError) {
        await markKeyFailure(key.id, {
          errorMessage: err.message,
          currentFailureCount: key.failureCount,
          apiKey: key.apiKey,
          isRateLimit: err.isRateLimit,
          cooldownMinutes: err.cooldownMinutes,
        });
        continue;
      }
      // Error non-rotatable (mis. validasi prompt) langsung dihentikan.
      throw err;
    }
  }

  const msg = lastError instanceof Error ? lastError.message : "Unknown error";
  throw new Error(`Semua API key LLM gagal atau mencapai limit: ${msg}`);
}
