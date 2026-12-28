import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isAdminUser } from "@/auth-licensing/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { getAppSettings } from "@/storage-approval/settings";

const updateSettingsSchema = z
  .object({
    maxVideoPerDay: z.number().int().min(1).max(1000).optional(),
    avgRenderSeconds: z.number().int().min(5).max(3600).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

async function requireAdmin(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return isAdminUser(data.user);
}

// GET /api/admin/settings → baca limit harian & rata-rata waktu render
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}

// PATCH /api/admin/settings → ubah pengaturan tanpa deploy ulang
export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  if (parsed.data.maxVideoPerDay !== undefined) {
    const { error } = await db.from("app_settings").upsert({
      key: "max_video_per_day",
      value_int: parsed.data.maxVideoPerDay,
      description: "Maksimal video generate per hari per akun",
      updated_at: nowIso,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (parsed.data.avgRenderSeconds !== undefined) {
    const { error } = await db.from("app_settings").upsert({
      key: "avg_render_seconds",
      value_int: parsed.data.avgRenderSeconds,
      description: "Rata-rata estimasi waktu render per video (detik)",
      updated_at: nowIso,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}
