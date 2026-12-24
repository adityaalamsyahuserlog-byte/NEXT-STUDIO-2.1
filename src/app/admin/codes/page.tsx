"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ActivationCode = { id: string; code: string; is_used: boolean; created_at: string };

export default function AdminCodesPage() {
  const [codes, setCodes] = useState<ActivationCode[]>([]);
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchCodes = useCallback(async () => {
    const res = await fetch("/api/admin/codes?status=unused");
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setCodes(json.codes);
      setError(null);
    } else setError(json.error ?? "Gagal memuat kode");
  }, []);

  async function generate() {
    setLoading(true);
    const res = await fetch("/api/admin/codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count }),
    });
    setLoading(false);
    if (res.ok) fetchCodes();
    else setError((await res.json().catch(() => ({}))).error ?? "Gagal membuat kode");
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Gagal menyalin — salin manual dari daftar.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCodes();
  }, [fetchCodes]);

  return (
    <main className="mx-auto max-w-lg px-4 py-12 text-zinc-100">
      <Link href="/dashboard" className="text-sm text-indigo-400 hover:underline">← Dashboard</Link>
      <h1 className="mt-4 text-2xl font-semibold">Kode aktivasi</h1>

      <div className="mt-6 flex gap-2">
        <input
          type="number" min={1} max={100} value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2"
        />
        <button onClick={generate} disabled={loading} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium hover:bg-indigo-500 disabled:opacity-60">
          {loading ? "Membuat..." : "Generate kode baru"}
        </button>
        {codes.length > 0 && (
          <button onClick={() => copy(codes.map((c) => c.code).join("\n"))} className="rounded-lg border border-zinc-700 px-4 py-2 hover:bg-zinc-800">
            Salin semua
          </button>
        )}
      </div>

      {error && <p role="alert" className="mt-4 text-red-400">{error}</p>}

      <h2 className="mt-8 text-lg font-medium">Belum dipakai ({codes.length})</h2>
      <ul className="mt-2 divide-y divide-zinc-800">
        {codes.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2 font-mono">
            <span>{c.code}</span>
            <button onClick={() => copy(c.code)} className="text-sm text-indigo-400 hover:underline">
              {copied === c.code ? "Tersalin!" : "Copy"}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
