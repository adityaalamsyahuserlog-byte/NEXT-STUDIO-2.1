import "server-only";
import { withKeyRotation } from "@/llm-keys/rotation";
import type { LlmProvider } from "@/llm-keys/schemas";
import { callLlmText } from "@/script-generation/llm-client";
import {
  CAPTION_PLATFORM_LABELS,
  captionOutputSchema,
  type CaptionPlatform,
} from "./schemas";

function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start !== -1 && end > start) return raw.slice(start, end + 1).trim();
  return raw.trim();
}

export async function generateCaptionAndHashtags(params: {
  userId: string;
  scriptContent: string;
  platform: CaptionPlatform;
  preferredProvider?: LlmProvider;
}): Promise<{
  caption: string;
  hashtags: string[];
  provider: LlmProvider;
  model: string;
}> {
  const platformLabel = CAPTION_PLATFORM_LABELS[params.platform];
  const system = [
    `Kamu adalah copywriter media sosial spesialis ${platformLabel}.`,
    "Buat caption singkat yang memancing interaksi + 5 sampai 10 hashtag relevan dalam bahasa Indonesia/Inggris.",
    'Output HANYA objek JSON valid dengan format: {"caption": "...", "hashtags": ["#tag1", "#tag2"]}.',
  ].join(" ");

  const user = `Buat caption dan hashtag berdasarkan naskah video berikut:\n\n${params.scriptContent}`;

  const out = await withKeyRotation(
    params.userId,
    async (key) => callLlmText(key, { system, user }),
    { preferredProvider: params.preferredProvider },
  );

  let rawObj: unknown;
  try {
    rawObj = JSON.parse(extractJson(out.result.text));
  } catch {
    throw new Error("Respons AI untuk caption bukan JSON valid. Coba ulang.");
  }

  const parsed = captionOutputSchema.safeParse(rawObj);
  if (!parsed.success) {
    throw new Error("Format caption/hashtag dari AI tidak sesuai skema.");
  }

  return {
    caption: parsed.data.caption,
    hashtags: parsed.data.hashtags,
    provider: out.provider,
    model: out.result.model,
  };
}
