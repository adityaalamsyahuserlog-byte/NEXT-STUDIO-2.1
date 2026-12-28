"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Message } from "@/components/auth/ui";
import { formatDuration } from "@/script-generation/duration";
import {
  SCRIPT_STATUS_LABELS,
  type ScriptSourceMode,
  type VideoScriptRow,
} from "@/script-generation/schemas";

const STATUS_BADGE: Record<VideoScriptRow["status"], string> = {
  draft: "bg-zinc-800 text-zinc-300",
  pending_review: "bg-amber-950 text-amber-300",
  approved: "bg-emerald-950 text-emerald-300",
  rejected: "bg-red-950 text-red-300",
};

interface Props {
  initialScripts: VideoScriptRow[];
}

export function ScriptsListClient({ initialScripts }: Props) {
  const router = useRouter();
  const [scripts, setScripts] = useState<VideoScriptRow[]>(initialScripts);
  const [title, setTitle] = useState("");
  const [sourceMode, setSourceMode] = useState<ScriptSourceMode>("keyword");
  const [keywordInput, setKeywordInput] = useState("");
  const [content, setContent] = useState("");
  const [targetDurationSec, setTargetDurationSec] = useState(60);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/scripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          sourceMode,
          keywordInput: sourceMode === "keyword" ? keywordInput : undefined,
          content: sourceMode === "manual" ? content : undefined,
          targetDurationSec,
        }),
      });
      const data = (await res.json()) as { script?: VideoScriptRow; error?: string };
      if (!res.ok || !data.script) {
        setError(data.error ?? "Gagal membuat naskah baru.");
        return;
      }
      router.push(`/scripts/${data.script.id}`);
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(item: VideoScriptRow) {
    if (!window.confirm(`Hapus naskah "${item.title}" beserta riwayat versinya?`)) return;
    setDeletingId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/scripts/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Gagal menghapus naskah.");
        return;
      }
      setScripts((prev) => prev.filter((s) => s.id !== item.id));
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="text-lg font-medium text-white">Buat Video AI Baru (Mulai dari Naskah)</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Masukkan kata kunci untuk dibuatkan naskah oleh AI (memakai API key BYOK Anda), atau
          tulis naskah manual sendiri lalu sempurnakan dengan AI.
        </p>

        <form onSubmit={handleCreate} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-zinc-300">
              Judul proyek
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Contoh: 5 Tips Belajar Cepat"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>

            <label className="block text-sm text-zinc-300">
              Target durasi
              <select
                value={targetDurationSec}
                onChange={(e) => setTargetDurationSec(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                <option value={15}>15 detik</option>
                <option value={30}>30 detik</option>
                <option value={60}>60 detik</option>
                <option value={90}>90 detik</option>
                <option value={120}>120 detik</option>
                <option value={180}>3 menit</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSourceMode("keyword")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                sourceMode === "keyword"
                  ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                  : "border-zinc-700 text-zinc-400 hover:bg-zinc-800"
              }`}
            >
              Dari Keyword (AI)
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("manual")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                sourceMode === "manual"
                  ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                  : "border-zinc-700 text-zinc-400 hover:bg-zinc-800"
              }`}
            >
              Tulis Naskah Manual
            </button>
          </div>

          {sourceMode === "keyword" ? (
            <label className="block text-sm text-zinc-300">
              Topik / Kata kunci
              <input
                type="text"
                maxLength={500}
                placeholder="Contoh: cara mengatur waktu kuliah sambil kerja part-time"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>
          ) : (
            <label className="block text-sm text-zinc-300">
              Naskah awal
              <textarea
                rows={4}
                maxLength={10_000}
                placeholder="Tulis draft naskah Anda di sini..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>
          )}

          {error && <Message kind="error">{error}</Message>}

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading ? "Membuat..." : "Buat & Buka Editor"}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium text-white">Daftar Naskah Anda</h2>
        {scripts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
            Belum ada naskah. Buat naskah pertama Anda di atas.
          </div>
        ) : (
          <ul className="space-y-3">
            {scripts.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/scripts/${item.id}`}
                      className="truncate font-medium text-white hover:text-indigo-300"
                    >
                      {item.title}
                    </Link>
                    <span className={`rounded px-2 py-0.5 text-xs ${STATUS_BADGE[item.status]}`}>
                      {SCRIPT_STATUS_LABELS[item.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Estimasi durasi: {formatDuration(item.estimated_duration_sec)} · target:{" "}
                    {formatDuration(item.target_duration_sec)} · v{item.current_version}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <Link
                    href={`/scripts/${item.id}`}
                    className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 hover:bg-zinc-800"
                  >
                    Buka
                  </Link>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item)}
                    className="rounded-lg border border-red-800/60 px-3 py-1.5 text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
