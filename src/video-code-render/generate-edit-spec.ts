import "server-only";
import { withKeyRotation } from "@/llm-keys/rotation";
import type { LlmProvider } from "@/llm-keys/schemas";
import { callLlmText } from "@/script-generation/llm-client";
import type { StyleConfig } from "@/video-style-templates/schemas";
import {
  buildEditSpecSchema,
  MAX_EDIT_SPEC_RETRIES,
  type EditSpecData,
} from "./edit-spec-schema";

/** Ekstrak JSON dari respons LLM (mendukung blok ```json ... ``` maupun JSON polos). */
function extractJsonObject(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return raw.slice(start, end + 1).trim();
  }
  return raw.trim();
}

function buildEditSpecPrompt(params: {
  scriptContent: string;
  targetDurationSec: number;
  resolution: "1080x1920" | "1920x1080" | "1080x1080";
  styleName: string;
  styleConfig: StyleConfig;
  previousError?: string;
}): { system: string; user: string } {
  const { styleConfig } = params;
  const system = [
    "Kamu adalah perancang JSON edit-spec untuk engine render video Editly.",
    "PENTING: Output HANYA objek JSON valid (tanpa penjelasan tambahan, tanpa kode JavaScript).",
    `Gunakan hanya tipe scene berikut: ${styleConfig.sceneTypes.join(", ")}.`,
    `Palet warna acuan: background ${styleConfig.palette.background}, primary ${styleConfig.palette.primary}, accent ${styleConfig.palette.accent}, text ${styleConfig.palette.text}.`,
    `Transisi default: "${styleConfig.transition}". Resolusi: "${params.resolution}".`,
    `Panduan gaya "${params.styleName}": ${styleConfig.guidance}`,
    "Format wajib:",
    JSON.stringify({
      version: "1.0",
      resolution: params.resolution,
      fps: 30,
      transition: styleConfig.transition,
      scenes: [
        {
          type: styleConfig.sceneTypes[0],
          duration: 5,
          text: "Judul singkat di layar (maks 200 karakter)",
          narration: "Kalimat narasi yang dibacakan di scene ini",
          background: styleConfig.palette.background,
          accentColor: styleConfig.palette.accent,
        },
      ],
    }),
  ].join("\n");

  const userParts = [
    `Target total durasi sekitar ${params.targetDurationSec} detik.`,
    "Susun seluruh naskah berikut menjadi urutan scene JSON:",
    "",
    params.scriptContent,
  ];

  if (params.previousError) {
    userParts.push(
      "",
      `PERBAIKI ERROR VALIDASI DARI PERCOBAAN SEBELUMNYA: ${params.previousError}`,
      "Pastikan JSON benar-benar valid dan mengikuti skema 100%.",
    );
  }

  return { system, user: userParts.join("\n") };
}

export interface GenerateEditSpecResult {
  spec: EditSpecData;
  attemptsUsed: number;
  provider: LlmProvider;
  model: string;
}

/**
 * Generate JSON edit-spec dari naskah + gaya terpilih, dengan validasi Zod ketat.
 * Maksimal 3x percobaan (retry) sebelum berhenti dan mengembalikan pesan error jelas.
 */
export async function generateValidatedEditSpec(params: {
  userId: string;
  scriptContent: string;
  targetDurationSec: number;
  resolution: "1080x1920" | "1920x1080" | "1080x1080";
  styleName: string;
  styleConfig: StyleConfig;
  preferredProvider?: LlmProvider;
}): Promise<GenerateEditSpecResult> {
  const schema = buildEditSpecSchema(params.styleConfig);
  let lastError = "Output tidak valid.";

  for (let attempt = 1; attempt <= MAX_EDIT_SPEC_RETRIES; attempt++) {
    const prompt = buildEditSpecPrompt({
      scriptContent: params.scriptContent,
      targetDurationSec: params.targetDurationSec,
      resolution: params.resolution,
      styleName: params.styleName,
      styleConfig: params.styleConfig,
      previousError: attempt > 1 ? lastError : undefined,
    });

    const out = await withKeyRotation(
      params.userId,
      async (key) => callLlmText(key, prompt),
      { preferredProvider: params.preferredProvider },
    );

    const jsonText = extractJsonObject(out.result.text);
    let rawObj: unknown;
    try {
      rawObj = JSON.parse(jsonText);
    } catch {
      lastError = "Output AI bukan JSON valid.";
      continue;
    }

    const parsed = schema.safeParse(rawObj);
    if (parsed.success) {
      return {
        spec: parsed.data,
        attemptsUsed: attempt,
        provider: out.provider,
        model: out.result.model,
      };
    }

    const issues = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    lastError = issues || "Skema JSON edit-spec tidak cocok.";
  }

  throw new Error(
    `Gagal menghasilkan JSON edit-spec valid setelah ${MAX_EDIT_SPEC_RETRIES}x percobaan (${lastError}). Coba ulang atau gunakan model/provider LLM lain.`,
  );
}
