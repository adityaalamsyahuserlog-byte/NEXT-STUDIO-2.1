import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listUserScripts } from "@/script-generation/queries";
import { ScriptsListClient } from "@/components/scripts/ScriptsListClient";

export default async function ScriptsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { scripts, error } = await listUserScripts(auth.user.id);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Naskah Video AI</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Tahap 1 alur produksi: buat naskah dari keyword atau tulis manual, lalu setujui di
            Checkpoint 1 sebelum lanjut pilih gaya video.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/settings/api-keys" className="text-indigo-400 hover:underline">
            API Key LLM
          </Link>
          <Link href="/dashboard" className="text-zinc-400 hover:text-white">
            ← Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-amber-800/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Tabel <code>video_scripts</code> belum tersedia di Supabase. Jalankan migrasi{" "}
          <code>supabase/migrations/0003_video_scripts.sql</code> terlebih dulu di SQL Editor
          Supabase.
        </div>
      )}

      <ScriptsListClient initialScripts={scripts} />
    </main>
  );
}
