import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/security/same-origin";
import { checkDailyLimit } from "@/storage-approval/daily-limit";
import { getUserStorageQuota } from "@/storage-approval/quota";
import {
  attachEstimatedWait,
  type RenderJobRow,
} from "@/storage-approval/fair-queue";

const enqueueJobSchema = z.object({
  scriptId: z.string().uuid("ID naskah tidak valid."),
  editSpecId: z.string().uuid("ID edit-spec tidak valid."),
  captionId: z.string().uuid().optional().nullable(),
  jobType: z.enum(["preview", "final"]).default("preview"),
});

// GET /api/render-jobs?scriptId=... → daftar job milik user + estimasi waktu tersisa + status limit harian
export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const scriptId = req.nextUrl.searchParams.get("scriptId");
  let query = getSupabaseAdmin()
    .from("render_jobs")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (scriptId && z.string().uuid().safeParse(scriptId).success) {
    query = query.eq("script_id", scriptId);
  }

  const [{ data, error }, dailyLimit] = await Promise.all([
    query,
    checkDailyLimit(auth.user.id),
  ]);

  if (error) {
    return NextResponse.json({ error: "Gagal memuat antrian render." }, { status: 500 });
  }

  const jobs = await attachEstimatedWait((data ?? []) as RenderJobRow[]);
  return NextResponse.json({ jobs, dailyLimit });
}

// POST /api/render-jobs → cek limit harian (dari DB) lalu masukkan ke fair-queue render
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const parsed = enqueueJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }

  const limitStatus = await checkDailyLimit(auth.user.id);
  if (!limitStatus.allowed) {
    const resetFormatted = new Date(limitStatus.resetAtIso).toLocaleString("id-ID");
    return NextResponse.json(
      {
        error: `Batas generate harian (${limitStatus.limit} video/hari) sudah tercapai. Kuota direset pada ${resetFormatted}.`,
        dailyLimit: limitStatus,
      },
      { status: 429 },
    );
  }

  // Validasi kuota penyimpanan sementara 500 MB per akun sebelum generate baru
  const quota = await getUserStorageQuota(auth.user.id);
  if (quota.isFull) {
    return NextResponse.json(
      {
        error:
          "Kuota penyimpanan 500 MB sudah penuh. Download dan hapus video lama di menu Video Saya sebelum generate baru.",
      },
      { status: 400 },
    );
  }

  const db = getSupabaseAdmin();
  const { data: editSpec } = await db
    .from("video_edit_specs")
    .select("id, script_id")
    .eq("id", parsed.data.editSpecId)
    .eq("script_id", parsed.data.scriptId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!editSpec) {
    return NextResponse.json(
      { error: "JSON edit-spec tidak ditemukan atau bukan milik Anda." },
      { status: 404 },
    );
  }

  const { data: created, error } = await db
    .from("render_jobs")
    .insert({
      user_id: auth.user.id,
      script_id: parsed.data.scriptId,
      edit_spec_id: parsed.data.editSpecId,
      caption_id: parsed.data.captionId ?? null,
      job_type: parsed.data.jobType,
      status: "queued",
      // Kunci fair-queue: semakin sedikit generate hari itu, semakin tinggi prioritas
      daily_usage_at_enqueue: limitStatus.used,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json({ error: "Gagal memasukkan video ke antrian render." }, { status: 500 });
  }

  const [jobWithEta] = await attachEstimatedWait([created as RenderJobRow]);
  const updatedLimit = await checkDailyLimit(auth.user.id);

  return NextResponse.json(
    { job: jobWithEta, dailyLimit: updatedLimit },
    { status: 201 },
  );
}
