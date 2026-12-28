import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { BUILT_IN_VIDEO_STYLES } from "@/video-style-templates/presets";
import {
  STYLE_PUBLIC_COLUMNS,
  type CustomVideoStyleRow,
} from "@/video-style-templates/schemas";
import { StylesManager } from "@/components/styles/StylesManager";

export default async function StylesPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data, error } = await getSupabaseAdmin()
    .from("video_styles")
    .select(STYLE_PUBLIC_COLUMNS)
    .or(`owner_id.eq.${auth.user.id},and(is_public.eq.true,review_status.eq.approved)`)
    .order("updated_at", { ascending: false });

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Gaya Video</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pilih preset bawaan atau buat gaya custom privat Anda sendiri (hanya data JSON + SVG
            tersanitasi).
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
          Tabel <code>video_styles</code> belum tersedia di Supabase. Jalankan migrasi{" "}
          <code>supabase/migrations/0004_styles_and_edit_specs.sql</code> terlebih dulu di SQL
          Editor Supabase.
        </div>
      )}

      <StylesManager
        presets={BUILT_IN_VIDEO_STYLES}
        initialCustomStyles={(data ?? []) as CustomVideoStyleRow[]}
      />
    </main>
  );
}
