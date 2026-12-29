import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdminUser } from "@/auth-licensing/admin";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  return (
    <main className="mx-auto max-w-2xl px-4 py-16 text-zinc-100">
      <h1 className="text-3xl font-semibold">Dashboard</h1>
      <p className="mt-2 text-zinc-400">Masuk sebagai {user?.email}</p>

      <div className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">
        Fase 1 &amp; 2 selesai. Anda sekarang bisa mulai membuat naskah video AI (Tahap 1) memakai
        API key LLM milik Anda sendiri.
      </div>

      <nav className="mt-8 flex flex-wrap items-center gap-4 text-sm">
        <Link
          href="/scripts"
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500"
        >
          Buat Video AI (Naskah)
        </Link>
        <Link href="/trends" className="text-indigo-400 hover:underline">Riset Tren</Link>
        <Link href="/styles" className="text-indigo-400 hover:underline">Gaya Video</Link>
        <Link href="/videos" className="text-indigo-400 hover:underline">Video Saya</Link>
        <Link href="/settings/api-keys" className="text-indigo-400 hover:underline">API Key LLM (BYOK)</Link>
        <Link href="/account" className="text-indigo-400 hover:underline">Ganti password</Link>
        {isAdminUser(user) && (
          <>
            <Link href="/admin/codes" className="text-indigo-400 hover:underline">Kode aktivasi (admin)</Link>
            <Link href="/admin/settings" className="text-indigo-400 hover:underline">Limit &amp; Antrian (admin)</Link>
          </>
        )}
        <form action="/auth/signout" method="post">
          <button className="text-zinc-400 hover:text-white">Keluar</button>
        </form>
      </nav>
    </main>
  );
}
