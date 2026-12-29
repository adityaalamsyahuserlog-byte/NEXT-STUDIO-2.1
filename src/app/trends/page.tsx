import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchGoogleTrends } from "@/trend-research/google-trends";
import { TrendsExplorerClient } from "@/components/trends/TrendsExplorerClient";

export default async function TrendsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { items, error } = await fetchGoogleTrends("ID");

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Riset Tren (Google Trends)</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Ambil ide topik yang sedang ramai secara gratis (tanpa API key), lalu langsung jadikan
            draft naskah video AI.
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

      <TrendsExplorerClient
        initialGeo="ID"
        initialItems={items}
        initialError={error}
      />
    </main>
  );
}
