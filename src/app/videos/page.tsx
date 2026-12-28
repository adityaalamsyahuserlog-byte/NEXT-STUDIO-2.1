import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getDaysRemaining } from "@/storage-approval/constants";
import {
  getUserStorageQuota,
  type RenderedVideoRow,
} from "@/storage-approval/quota";
import { isR2Configured } from "@/storage-approval/r2-config";
import { VideosLibraryClient } from "@/components/videos/VideosLibraryClient";

export default async function VideosPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data, error }, quota] = await Promise.all([
    getSupabaseAdmin()
      .from("rendered_videos")
      .select("*")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false }),
    getUserStorageQuota(auth.user.id),
  ]);

  const videos = ((data ?? []) as RenderedVideoRow[]).map((v) => ({
    ...v,
    days_remaining: getDaysRemaining(v.expires_at, new Date(v.created_at).getTime()),
  }));

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Video Saya</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Checkpoint 2: review, setujui, dan download video hasil render sebelum melewati masa
            retensi 7 hari.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/scripts" className="text-indigo-400 hover:underline">
            Naskah Video
          </Link>
          <Link href="/dashboard" className="text-zinc-400 hover:text-white">
            ← Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-amber-800/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Tabel <code>rendered_videos</code> belum tersedia di Supabase. Jalankan migrasi{" "}
          <code>supabase/migrations/0006_rendered_videos_and_r2.sql</code> terlebih dulu di SQL
          Editor Supabase.
        </div>
      )}

      <VideosLibraryClient
        initialVideos={videos}
        initialQuota={quota}
        r2Configured={isR2Configured()}
      />
    </main>
  );
}
