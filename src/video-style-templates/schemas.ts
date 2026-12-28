import { z } from "zod";

export const MAX_STYLE_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB (sesuai CLAUDE.md)
export const MAX_SVG_CHARS = 250_000;

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Warna harus berformat hex 6 digit, mis. #112233.");

export const styleConfigSchema = z.object({
  palette: z.object({
    background: hexColorSchema,
    primary: hexColorSchema,
    accent: hexColorSchema,
    text: hexColorSchema,
  }),
  sceneTypes: z
    .array(
      z
        .string()
        .trim()
        .regex(/^[a-z][a-z0-9_]{1,31}$/, "Tipe scene hanya boleh huruf kecil, angka, dan underscore."),
    )
    .min(1, "Minimal 1 tipe scene.")
    .max(8, "Maksimal 8 tipe scene."),
  transition: z.enum(["fade", "directionalleft", "directionalup", "crosszoom"]).default("fade"),
  guidance: z.string().trim().min(5, "Panduan gaya minimal 5 karakter.").max(600),
});

export type StyleConfig = z.infer<typeof styleConfigSchema>;

export interface BuiltInVideoStyle {
  id: string;
  name: string;
  description: string;
  config: StyleConfig;
}

export const createCustomStyleSchema = z.object({
  name: z.string().trim().min(2, "Nama gaya minimal 2 karakter.").max(60),
  description: z.string().trim().max(300).default(""),
  config: styleConfigSchema,
  svgAsset: z.string().max(MAX_SVG_CHARS, "Ukuran SVG terlalu besar.").optional(),
});

export const STYLE_REVIEW_STATUSES = [
  "private",
  "pending_review",
  "approved",
  "rejected",
] as const;

export type StyleReviewStatus = (typeof STYLE_REVIEW_STATUSES)[number];

export interface CustomVideoStyleRow {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  config: StyleConfig;
  svg_asset: string | null;
  asset_size_bytes: number;
  is_public: boolean;
  review_status: StyleReviewStatus;
  created_at: string;
  updated_at: string;
}

export const STYLE_PUBLIC_COLUMNS =
  "id, owner_id, name, description, config, svg_asset, asset_size_bytes, is_public, review_status, created_at, updated_at";
