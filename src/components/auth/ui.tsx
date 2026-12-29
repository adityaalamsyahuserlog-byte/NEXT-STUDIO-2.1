import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-sm font-extrabold tracking-[0.16em] text-zinc-100 transition hover:opacity-85"
      >
        <span className="text-[#5df0a8]">▲</span>
        NEXT STUDIO
      </Link>

      <div
        className="w-full max-w-sm rounded-3xl border p-8 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur-xl"
        style={{
          borderColor: "rgba(150, 175, 230, 0.2)",
          background:
            "radial-gradient(120% 90% at 50% 0%, rgba(93, 240, 168, 0.1), transparent 55%), rgba(16, 24, 48, 0.72)",
        }}
      >
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-zinc-400">{subtitle}</p>}
        <div className="mt-6 space-y-4">{children}</div>
      </div>
    </main>
  );
}

export function Field({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm text-zinc-300">
      {label}
      <input
        {...props}
        className="mt-1.5 w-full rounded-xl border border-[rgba(150,175,230,0.2)] bg-zinc-950/80 px-3.5 py-2.5 text-zinc-100 placeholder:text-zinc-500 outline-none transition focus:border-[#5df0a8]"
      />
    </label>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full rounded-full px-5 py-2.5 text-sm font-semibold text-[#032018] transition hover:-translate-y-0.5 disabled:opacity-60"
      style={{
        background: "linear-gradient(180deg, #5df0a8, #2fd38a)",
        boxShadow:
          "0 10px 28px -8px rgba(93, 240, 168, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.4)",
      }}
    >
      {loading ? "Memproses..." : children}
    </button>
  );
}

export function Message({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-xl border px-3.5 py-2.5 text-sm ${
        kind === "error"
          ? "border-red-500/30 bg-red-950/60 text-red-200"
          : "border-[#5df0a8]/30 bg-[#5df0a8]/10 text-[#9cf7c8]"
      }`}
    >
      {children}
    </p>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm font-medium text-[#5df0a8] hover:underline">
      {children}
    </Link>
  );
}
