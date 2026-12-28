"use client";

import { useState, type FormEvent } from "react";
import { Message } from "@/components/auth/ui";
import type { AppSettings } from "@/storage-approval/settings";

export function AdminSettingsForm({ initialSettings }: { initialSettings: AppSettings }) {
  const [maxVideoPerDay, setMaxVideoPerDay] = useState(initialSettings.maxVideoPerDay);
  const [avgRenderSeconds, setAvgRenderSeconds] = useState(initialSettings.avgRenderSeconds);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxVideoPerDay: Number(maxVideoPerDay),
          avgRenderSeconds: Number(avgRenderSeconds),
        }),
      });
      const data = (await res.json()) as { settings?: AppSettings; error?: string };
      if (!res.ok || !data.settings) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal menyimpan pengaturan." });
        return;
      }
      setMaxVideoPerDay(data.settings.maxVideoPerDay);
      setAvgRenderSeconds(data.settings.avgRenderSeconds);
      setFeedback({
        kind: "success",
        text: "Pengaturan berhasil disimpan dan langsung berlaku tanpa deploy ulang.",
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
    >
      <label className="block text-sm text-zinc-300">
        Maksimal video generate per hari per akun
        <input
          type="number"
          min={1}
          max={1000}
          required
          value={maxVideoPerDay}
          onChange={(e) => setMaxVideoPerDay(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
        />
      </label>

      <label className="block text-sm text-zinc-300">
        Rata-rata waktu render per video (detik)
        <input
          type="number"
          min={5}
          max={3600}
          required
          value={avgRenderSeconds}
          onChange={(e) => setAvgRenderSeconds(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
        />
        <span className="mt-1 block text-xs text-zinc-500">
          Dipakai untuk menghitung estimasi waktu tersisa di antrian fair-queue.
        </span>
      </label>

      {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {loading ? "Menyimpan..." : "Simpan Pengaturan"}
      </button>
    </form>
  );
}
