import { z } from "zod";
import { hexColorSchema, type StyleConfig } from "@/video-style-templates/schemas";

export const MAX_EDIT_SPEC_RETRIES = 3;

/**
 * Bangun skema Zod dinamis sesuai daftar `sceneTypes` dari gaya video yang dipilih.
 * JSON ini adalah DATA murni untuk Editly worker (Fase 6), bukan kode JS yang dieksekusi.
 */
export function buildEditSpecSchema(style: StyleConfig) {
  const allowedTypes = style.sceneTypes as [string, ...string[]];

  return z.object({
    version: z.literal("1.0").default("1.0"),
    resolution: z.enum(["1080x1920", "1920x1080", "1080x1080"]).default("1080x1920"),
    fps: z.number().int().min(24).max(60).default(30),
    transition: z.enum(["fade", "directionalleft", "directionalup", "crosszoom"]).default(style.transition),
    scenes: z
      .array(
        z.object({
          type: z.enum(allowedTypes),
          duration: z.number().min(1).max(30),
          text: z.string().trim().min(1).max(200),
          narration: z.string().trim().min(1).max(500),
          background: hexColorSchema,
          accentColor: hexColorSchema.optional(),
        }),
      )
      .min(1, "Minimal 1 scene diperlukan.")
      .max(30, "Maksimal 30 scene per video."),
  });
}

export type EditSpecData = z.infer<ReturnType<typeof buildEditSpecSchema>>;

export const generateEditSpecRequestSchema = z.object({
  scriptId: z.string().uuid("ID naskah tidak valid."),
  styleSource: z.enum(["preset", "custom"]),
  styleKey: z.string().trim().min(1, "Pilih gaya video terlebih dulu."),
  resolution: z.enum(["1080x1920", "1920x1080", "1080x1080"]).default("1080x1920"),
  preferredProvider: z
    .enum(["gemini", "openai", "anthropic", "groq", "openrouter", "custom"])
    .optional(),
});

export interface VideoEditSpecRow {
  id: string;
  script_id: string;
  user_id: string;
  style_source: "preset" | "custom";
  style_key: string;
  style_name: string;
  spec_json: EditSpecData;
  total_duration_sec: number;
  attempts_used: number;
  provider: string | null;
  model: string | null;
  version_number: number;
  created_at: string;
}

export function sumSpecDuration(spec: EditSpecData): number {
  return Math.max(
    1,
    Math.round(spec.scenes.reduce((acc, s) => acc + s.duration, 0)),
  );
}
