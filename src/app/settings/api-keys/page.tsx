import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listUserLlmKeys } from "@/llm-keys/queries";
import { ApiKeysManager } from "@/components/llm-keys/ApiKeysManager";

export default async function ApiKeysPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { keys: initialKeys, error } = await listUserLlmKeys(auth.user.id);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">API Key LLM (BYOK)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kelola hingga 10 API key milik Anda untuk generate naskah &amp; edit-spec dengan
            rotasi otomatis saat limit tercapai.
          </p>
        </div>
        <Link href="/dashboard" className="text-sm text-indigo-400 hover:underline">
          ← Kembali ke Dashboard
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-amber-800/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Tabel <code>llm_api_keys</code> belum tersedia di Supabase. Jalankan migrasi{" "}
          <code>supabase/migrations/0002_llm_api_keys.sql</code> terlebih dulu di SQL Editor
          Supabase.
        </div>
      )}

      <ApiKeysManager initialKeys={initialKeys} />
    </main>
  );
}
