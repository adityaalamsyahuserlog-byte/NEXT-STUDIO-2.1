import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { SCRIPT_PUBLIC_COLUMNS, scriptUuidSchema, type VideoScriptRow } from "@/script-generation/schemas";
import { BUILT_IN_VIDEO_STYLES } from "@/video-style-templates/presets";
import { STYLE_PUBLIC_COLUMNS, type CustomVideoStyleRow } from "@/video-style-templates/schemas";
import type { VideoEditSpecRow } from "@/video-code-render/edit-spec-schema";
import type { VideoCaptionRow } from "@/caption-hashtag/schemas";
import { checkDailyLimit } from "@/storage-approval/daily-limit";
import { attachEstimatedWait, type RenderJobRow } from "@/storage-approval/fair-queue";
import { EditSpecStudio } from "@/components/scripts/EditSpecStudio";
import { CaptionAndQueuePanel } from "@/components/scripts/CaptionAndQueuePanel";

type PageProps = { params: Promise<{ id: string }> };

export default async function ScriptEditSpecPage({ params }: PageProps) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { id } = await params;
  if (!scriptUuidSchema.safeParse(id).success) notFound();

  const db = getSupabaseAdmin();
  const { data: script } = await db
    .from("video_scripts")
    .select(SCRIPT_PUBLIC_COLUMNS)
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!script) notFound();

  const { data: customStyles } = await db
    .from("video_styles")
    .select(STYLE_PUBLIC_COLUMNS)
    .or(`owner_id.eq.${auth.user.id},and(is_public.eq.true,review_status.eq.approved)`)
    .order("updated_at", { ascending: false });

  const { data: specs, error: specErr } = await db
    .from("video_edit_specs")
    .select("*")
    .eq("script_id", id)
    .eq("user_id", auth.user.id)
    .order("version_number", { ascending: false });

  const [{ data: captions }, { data: rawJobs }, dailyLimit] = await Promise.all([
    db
      .from("video_captions")
      .select("*")
      .eq("script_id", id)
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false }),
    db
      .from("render_jobs")
      .select("*")
      .eq("script_id", id)
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(15),
    checkDailyLimit(auth.user.id),
  ]);

  const initialJobs = await attachEstimatedWait((rawJobs ?? []) as RenderJobRow[]);
  const specRows = (specs ?? []) as VideoEditSpecRow[];

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-zinc-100">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link href={`/scripts/${id}`} className="text-indigo-400 hover:underline">
          ← Kembali ke Editor Naskah
        </Link>
        <Link href="/dashboard" className="text-zinc-400 hover:text-white">
          Dashboard
        </Link>
      </div>

      {specErr && (
        <div className="mb-6 rounded-xl border border-amber-800/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Tabel <code>video_edit_specs</code> belum tersedia di Supabase. Jalankan migrasi{" "}
          <code>supabase/migrations/0004_styles_and_edit_specs.sql</code> terlebih dulu di SQL
          Editor Supabase.
        </div>
      )}

      {script.status !== "approved" ? (
        <div className="rounded-xl border border-amber-800/60 bg-amber-950/40 p-6 text-sm text-amber-200">
          Naskah ini belum disetujui di <strong>Checkpoint 1</strong>. Silakan kembali ke editor
          naskah dan klik <strong>Setujui Naskah</strong> terlebih dulu sebelum memilih gaya video.
        </div>
      ) : (
        <div className="space-y-6">
          <EditSpecStudio
            script={script as VideoScriptRow}
            presets={BUILT_IN_VIDEO_STYLES}
            customStyles={(customStyles ?? []) as CustomVideoStyleRow[]}
            initialSpecs={specRows}
          />
          <CaptionAndQueuePanel
            scriptId={id}
            activeEditSpecId={specRows[0]?.id ?? null}
            initialCaptions={(captions ?? []) as VideoCaptionRow[]}
            initialJobs={initialJobs}
            initialDailyLimit={dailyLimit}
          />
        </div>
      )}
    </main>
  );
}
