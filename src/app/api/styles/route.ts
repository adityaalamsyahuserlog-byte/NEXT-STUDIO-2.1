import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { BUILT_IN_VIDEO_STYLES } from "@/video-style-templates/presets";
import { sanitizeSvg } from "@/video-style-templates/sanitize-svg";
import {
  createCustomStyleSchema,
  STYLE_PUBLIC_COLUMNS,
  type CustomVideoStyleRow,
} from "@/video-style-templates/schemas";

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

// GET /api/styles → preset bawaan admin + gaya custom privat milik user (atau publik yang sudah di-approve)
export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await getSupabaseAdmin()
    .from("video_styles")
    .select(STYLE_PUBLIC_COLUMNS)
    .or(`owner_id.eq.${user.id},and(is_public.eq.true,review_status.eq.approved)`)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Gagal memuat daftar gaya video." }, { status: 500 });
  }

  return NextResponse.json({
    presets: BUILT_IN_VIDEO_STYLES,
    customStyles: (data ?? []) as CustomVideoStyleRow[],
  });
}

// POST /api/styles → buat gaya custom privat (hanya data JSON + SVG tersanitasi, maks 5MB)
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = createCustomStyleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data gaya tidak valid." },
      { status: 400 },
    );
  }

  let sanitizedSvg: string | null = null;
  let assetSizeBytes = 0;

  if (parsed.data.svgAsset?.trim()) {
    const result = sanitizeSvg(parsed.data.svgAsset);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    sanitizedSvg = result.svg;
    assetSizeBytes = result.byteSize;
  }

  const { data, error } = await getSupabaseAdmin()
    .from("video_styles")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      config: parsed.data.config,
      svg_asset: sanitizedSvg,
      asset_size_bytes: assetSizeBytes,
      // Gaya custom WAJIB default privat sampai direview manual admin
      is_public: false,
      review_status: "private",
    })
    .select(STYLE_PUBLIC_COLUMNS)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Gagal menyimpan gaya custom." }, { status: 500 });
  }

  return NextResponse.json({ style: data }, { status: 201 });
}
