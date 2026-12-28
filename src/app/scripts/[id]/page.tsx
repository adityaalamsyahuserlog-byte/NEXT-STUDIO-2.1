import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getUserScriptWithVersions } from "@/script-generation/queries";
import { scriptUuidSchema } from "@/script-generation/schemas";
import { ScriptEditor } from "@/components/scripts/ScriptEditor";

type PageProps = { params: Promise<{ id: string }> };

export default async function ScriptDetailPage({ params }: PageProps) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { id } = await params;
  if (!scriptUuidSchema.safeParse(id).success) notFound();

  const { script, versions } = await getUserScriptWithVersions(auth.user.id, id);
  if (!script) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-zinc-100">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link href="/scripts" className="text-sm text-indigo-400 hover:underline">
          ← Kembali ke Daftar Naskah
        </Link>
        <Link href="/dashboard" className="text-sm text-zinc-400 hover:text-white">
          Dashboard
        </Link>
      </div>

      <ScriptEditor initialScript={script} initialVersions={versions} />
    </main>
  );
}
