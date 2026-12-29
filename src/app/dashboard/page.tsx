import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdminUser } from "@/auth-licensing/admin";

const WORKSPACE_CARDS = [
  {
    href: "/scripts",
    title: "Buat Video AI (Naskah)",
    desc: "Susun naskah dari keyword atau manual, auto-save draft, riwayat versi, dan Checkpoint 1.",
    badge: "Mulai di sini",
    highlight: true,
  },
  {
    href: "/trends",
    title: "Riset Tren",
    desc: "Ambil ide topik ramai harian dari Google Trends (gratis, tanpa API key).",
    badge: "Ide",
    highlight: false,
  },
  {
    href: "/styles",
    title: "Gaya Video",
    desc: "Jelajahi preset bawaan atau buat gaya custom privat dengan aset SVG tersanitasi.",
    badge: "Visual",
    highlight: false,
  },
  {
    href: "/videos",
    title: "Video Saya",
    desc: "Checkpoint 2: cek kuota 500 MB, retensi 7 hari, setujui final, dan download.",
    badge: "Output",
    highlight: false,
  },
  {
    href: "/settings/api-keys",
    title: "API Key LLM (BYOK)",
    desc: "Kelola hingga 10 API key terenkripsi AES-256-GCM dengan rotasi otomatis.",
    badge: "BYOK",
    highlight: false,
  },
  {
    href: "/account",
    title: "Akun & Password",
    desc: "Perbarui password akun Anda dengan verifikasi password lama.",
    badge: "Keamanan",
    highlight: false,
  },
];

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const isAdmin = isAdminUser(user);

  return (
    <div className="min-h-screen">
      {/* Top nav matching landing page */}
      <header className="sticky top-0 z-20 border-b border-[rgba(150,175,230,0.12)] bg-[#04060f]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-6 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-extrabold tracking-[0.14em] text-[#f3f6ff]"
          >
            <span className="text-[#5df0a8]">▲</span>
            NEXT STUDIO
          </Link>

          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-[#9aa6c4] sm:inline">{user?.email}</span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-full border border-[rgba(150,175,230,0.22)] bg-white/5 px-4 py-1.5 text-xs font-medium text-[#f3f6ff] transition hover:bg-white/10"
              >
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-6 py-12">
        <section
          className="rounded-3xl border border-[rgba(150,175,230,0.2)] p-8 backdrop-blur-xl"
          style={{
            background:
              "radial-gradient(120% 100% at 0% 0%, rgba(93, 240, 168, 0.12), transparent 55%), rgba(16, 24, 48, 0.65)",
          }}
        >
          <span className="inline-block text-xs font-semibold uppercase tracking-[0.18em] text-[#5df0a8]">
            Workspace Aktif
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#f3f6ff] sm:text-4xl">
            Selamat datang di Next Studio
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9aa6c4]">
            Masuk sebagai <span className="text-[#f3f6ff]">{user?.email}</span>. Pilih modul di
            bawah untuk mulai membuat video AI dari riset tren sampai tahap approval akhir.
          </p>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_CARDS.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group relative flex flex-col justify-between rounded-2xl border border-[rgba(150,175,230,0.14)] bg-[rgba(12,18,38,0.58)] p-6 backdrop-blur-md transition hover:-translate-y-1 hover:border-[rgba(93,240,168,0.4)] hover:bg-[rgba(16,24,48,0.72)]"
            >
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    card.highlight
                      ? "bg-[#5df0a8]/15 text-[#5df0a8] border border-[#5df0a8]/30"
                      : "bg-white/5 text-[#9aa6c4] border border-[rgba(150,175,230,0.15)]"
                  }`}
                >
                  {card.badge}
                </span>
                <h2 className="mt-4 text-lg font-bold text-[#f3f6ff] group-hover:text-[#5df0a8]">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#9aa6c4]">{card.desc}</p>
              </div>
              <span className="mt-5 text-xs font-semibold text-[#5df0a8]">Buka →</span>
            </Link>
          ))}
        </section>

        {isAdmin && (
          <section className="mt-10">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#6b7796]">
              Panel Admin
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/admin/codes"
                className="rounded-2xl border border-[rgba(150,175,230,0.14)] bg-[rgba(12,18,38,0.58)] p-5 backdrop-blur-md transition hover:border-[rgba(93,240,168,0.4)]"
              >
                <h3 className="font-semibold text-[#f3f6ff]">Kode Aktivasi (Admin)</h3>
                <p className="mt-1 text-xs text-[#9aa6c4]">
                  Generate kode registrasi sekali pakai secara kriptografis.
                </p>
              </Link>
              <Link
                href="/admin/settings"
                className="rounded-2xl border border-[rgba(150,175,230,0.14)] bg-[rgba(12,18,38,0.58)] p-5 backdrop-blur-md transition hover:border-[rgba(93,240,168,0.4)]"
              >
                <h3 className="font-semibold text-[#f3f6ff]">Limit &amp; Antrian (Admin)</h3>
                <p className="mt-1 text-xs text-[#9aa6c4]">
                  Ubah batas generate harian &amp; estimasi render tanpa deploy ulang.
                </p>
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
