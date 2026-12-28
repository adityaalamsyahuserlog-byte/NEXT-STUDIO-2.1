import Link from "next/link";
import { getAppSettings } from "@/storage-approval/settings";
import { AdminSettingsForm } from "@/components/admin/AdminSettingsForm";

export default async function AdminSettingsPage() {
  const settings = await getAppSettings();

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-zinc-100">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Pengaturan Limit &amp; Antrian</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Ubah batas generate harian dan estimasi waktu render langsung dari database tanpa deploy
            ulang.
          </p>
        </div>
        <Link href="/dashboard" className="text-sm text-indigo-400 hover:underline">
          ← Dashboard
        </Link>
      </div>

      <AdminSettingsForm initialSettings={settings} />
    </main>
  );
}
