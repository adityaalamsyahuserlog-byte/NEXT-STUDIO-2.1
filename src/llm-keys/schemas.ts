import { z } from "zod";

export const MAX_LLM_KEYS_PER_USER = 10;

export const LLM_PROVIDERS = [
  "gemini",
  "openai",
  "anthropic",
  "groq",
  "openrouter",
  "custom",
] as const;

export type LlmProvider = (typeof LLM_PROVIDERS)[number];

export const LLM_PROVIDER_LABELS: Record<LlmProvider, string> = {
  gemini: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic (Claude)",
  groq: "Groq",
  openrouter: "OpenRouter",
  custom: "Custom (OpenAI-compatible)",
};

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(255)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Base URL harus berupa URL HTTPS yang valid." },
  )
  .optional()
  .transform((val) => (val ? val : null));

const optionalModel = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((val) => (val ? val : null));

export const createLlmKeySchema = z
  .object({
    provider: z.enum(LLM_PROVIDERS),
    label: z
      .string()
      .trim()
      .min(1, "Label wajib diisi.")
      .max(60, "Label maksimal 60 karakter."),
    apiKey: z
      .string()
      .trim()
      .min(8, "API key terlalu pendek (minimal 8 karakter).")
      .max(512, "API key terlalu panjang."),
    model: optionalModel,
    baseUrl: optionalHttpsUrl,
  })
  .refine(
    (data) => data.provider !== "custom" || Boolean(data.baseUrl),
    {
      message: "Base URL HTTPS wajib diisi untuk provider custom.",
      path: ["baseUrl"],
    },
  );

export const updateLlmKeySchema = z
  .object({
    label: z.string().trim().min(1).max(60).optional(),
    model: optionalModel,
    baseUrl: optionalHttpsUrl,
    isActive: z.boolean().optional(),
    priority: z.number().int().min(0).max(1000).optional(),
    resetCooldown: z.boolean().optional(),
    apiKey: z.string().trim().min(8).max(512).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export const uuidSchema = z.string().uuid("ID API key tidak valid.");

/** Field publik aman yang boleh dikirim ke frontend (tanpa `encrypted_key`). */
export interface LlmKeyPublic {
  id: string;
  provider: LlmProvider;
  label: string;
  model: string | null;
  base_url: string | null;
  key_preview: string;
  is_active: boolean;
  priority: number;
  last_used_at: string | null;
  cooldown_until: string | null;
  failure_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  /** Dihitung di server agar komponen React tetap murni (pure). */
  in_cooldown?: boolean;
}

export const LLM_KEY_PUBLIC_COLUMNS =
  "id, provider, label, model, base_url, key_preview, is_active, priority, last_used_at, cooldown_until, failure_count, last_error, created_at, updated_at";
