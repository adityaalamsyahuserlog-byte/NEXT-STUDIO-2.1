import { z } from "zod";
import { LLM_PROVIDERS } from "@/llm-keys/schemas";

export const CAPTION_PLATFORMS = ["general", "tiktok", "reels", "shorts"] as const;
export type CaptionPlatform = (typeof CAPTION_PLATFORMS)[number];

export const CAPTION_PLATFORM_LABELS: Record<CaptionPlatform, string> = {
  general: "Umum",
  tiktok: "TikTok",
  reels: "Instagram Reels",
  shorts: "YouTube Shorts",
};

export const generateCaptionRequestSchema = z.object({
  scriptId: z.string().uuid("ID naskah tidak valid."),
  platform: z.enum(CAPTION_PLATFORMS).default("general"),
  preferredProvider: z.enum(LLM_PROVIDERS).optional(),
});

export const captionOutputSchema = z.object({
  caption: z.string().trim().min(1).max(2000),
  hashtags: z
    .array(
      z
        .string()
        .trim()
        .min(2)
        .max(50)
        .transform((tag) => (tag.startsWith("#") ? tag : `#${tag}`)),
    )
    .min(1)
    .max(20),
});

export interface VideoCaptionRow {
  id: string;
  script_id: string;
  user_id: string;
  caption: string;
  hashtags: string[];
  platform: CaptionPlatform;
  provider: string | null;
  model: string | null;
  created_at: string;
}
