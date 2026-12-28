import { z } from "zod";
import { LLM_PROVIDERS } from "@/llm-keys/schemas";

export const SCRIPT_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
] as const;

export type ScriptStatus = (typeof SCRIPT_STATUSES)[number];

export const SCRIPT_STATUS_LABELS: Record<ScriptStatus, string> = {
  draft: "Draft",
  pending_review: "Menunggu Review",
  approved: "Disetujui",
  rejected: "Perlu Revisi",
};

export const SCRIPT_SOURCES = ["keyword", "manual"] as const;
export type ScriptSourceMode = (typeof SCRIPT_SOURCES)[number];

export const VERSION_SOURCES = [
  "manual",
  "ai_generated",
  "ai_refined",
  "revert",
] as const;
export type ScriptVersionSource = (typeof VERSION_SOURCES)[number];

export const VERSION_SOURCE_LABELS: Record<ScriptVersionSource, string> = {
  manual: "Edit Manual",
  ai_generated: "AI (dari Keyword)",
  ai_refined: "AI (Sempurnakan)",
  revert: "Kembalikan Versi",
};

export const createScriptSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Judul wajib diisi.")
    .max(120, "Judul maksimal 120 karakter."),
  sourceMode: z.enum(SCRIPT_SOURCES).default("keyword"),
  keywordInput: z.string().trim().max(500).optional(),
  content: z.string().max(10_000).optional(),
  targetDurationSec: z.number().int().min(15).max(300).default(60),
});

export const updateScriptSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    sourceMode: z.enum(SCRIPT_SOURCES).optional(),
    keywordInput: z.string().trim().max(500).optional(),
    content: z.string().max(10_000).optional(),
    targetDurationSec: z.number().int().min(15).max(300).optional(),
    saveVersion: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export const generateScriptSchema = z.object({
  mode: z.enum(["generate", "refine"]).default("generate"),
  keywordInput: z.string().trim().max(500).optional(),
  currentContent: z.string().max(10_000).optional(),
  targetDurationSec: z.number().int().min(15).max(300).default(60),
  preferredProvider: z.enum(LLM_PROVIDERS).optional(),
});

export const approveScriptSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const revertScriptSchema = z.object({
  versionNumber: z.number().int().min(1),
});

export const scriptUuidSchema = z.string().uuid("ID naskah tidak valid.");

export interface VideoScriptRow {
  id: string;
  user_id: string;
  title: string;
  source_mode: ScriptSourceMode;
  keyword_input: string | null;
  content: string;
  target_duration_sec: number;
  estimated_duration_sec: number;
  status: ScriptStatus;
  current_version: number;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VideoScriptVersionRow {
  id: string;
  script_id: string;
  version_number: number;
  content: string;
  source: ScriptVersionSource;
  provider: string | null;
  model: string | null;
  created_at: string;
}

export const SCRIPT_PUBLIC_COLUMNS =
  "id, user_id, title, source_mode, keyword_input, content, target_duration_sec, estimated_duration_sec, status, current_version, approved_at, created_at, updated_at";
