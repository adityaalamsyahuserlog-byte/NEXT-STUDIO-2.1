"use client";

import { useState } from "react";
import { Message } from "@/components/auth/ui";
import { formatDuration } from "@/script-generation/duration";
import {
  formatBytes,
  VIDEO_RETENTION_DAYS,
} from "@/storage-approval/constants";
import type {
  RenderedVideoRow,
  StorageQuotaStatus,
} from "@/storage-approval/quota";

const STATUS_BADGE: Record<RenderedVideoRow["approval_status"], string> = {
  pending_review: "bg-amber-950 text-amber-300",
  approved: "bg-emerald-950 text-emerald-300",
  rejected: "bg-red-950 text-red-300",
};

const STATUS_LABEL: Record<RenderedVideoRow["approval_status"], string> = {
  pending_review: "Menunggu Approval Akhir",
  approved: "Siap Didownload",
  rejected: "Ditolak",
};

interface Props {
  initialVideos: RenderedVideoRow[];
  initialQuota: StorageQuotaStatus;
  r2Configured: boolean;
}

export function VideosLibraryClient({
  initialVideos,
  initialQuota,
  r2Configured,
}: Props) {
  const [videos, setVideos] = useState<RenderedVideoRow[]>(initialVideos);
  const [quota, setQuota] = useState<StorageQuotaStatus>(initialQuota);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function refresh() {
    const res = await fetch("/api/videos", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        videos: RenderedVideoRow[];
        quota: StorageQuotaStatus;
      };
      setVideos(data.videos);
      setQuota(data.quota);
    }
  }

  async function handleApprove(id: string, decision: "approved" | "rejected") {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/videos/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal memperbarui status." });
        return;
      }
      setFeedback({
        kind: "success",
        text:
          decision === "approved"
            ? "Checkpoint 2 disetujui! Video siap didownload."
            : "Video ditandai ditolak.",
      });
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(id: string) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/videos/${id}/download`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setFeedback({ kind: "error", text: data.error ?? "Download belum tersedia." });
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: RenderedVideoRow) {
    if (!window.confirm(`Hapus video "${item.title}" untuk membebaskan ruang penyimpanan?`)) {
      return;
    }
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/videos/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setFeedback({ kind: "error", text: data.error ?? "Gagal menghapus video." });
        return;
      }
      setFeedback({ kind: "success", text: `Video "${item.title}" dihapus.` });
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Status Storage */}
      {!r2Configured && (
        <div className="rounded-xl border border-indigo-800/60 bg-indigo-950/30 p-4 text-sm text-indigo-200">
          <strong>Mode Uji Coba Aktif (Supabase Storage)</strong> — untuk tahap awal tanpa kartu
          kredit, video disimpan sementara di bucket privat Supabase <code>rendered-videos</code>{" "}
          (batas free tier 1 GB total). Nanti setelah akun Cloudflare R2 berhasil dibuat, ikuti{" "}
          <code>docs/PANDUAN-MIGRASI-R2.md</code> untuk pindah ke R2 tanpa mengubah database.
        </div>
      )}

      {/* Kuota 500 MB */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium text-white">Kuota Penyimpanan Sementara</h2>
            <p className="text-xs text-zinc-400">
              Setiap video disimpan maksimal <strong>{VIDEO_RETENTION_DAYS} hari</strong> sejak
              selesai dibuat, lalu dihapus otomatis.
            </p>
          </div>
          <span className="text-sm font-medium text-zinc-200">
            {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
          </span>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full transition-all ${
              quota.isFull ? "bg-red-500" : quota.percentUsed > 80 ? "bg-amber-400" : "bg-emerald-500"
            }`}
            style={{ width: `${quota.percentUsed}%` }}
          />
        </div>

        {quota.isFull && (
          <p className="mt-2 text-xs text-red-300">
            Kuota 500 MB penuh. Download dan hapus video lama terlebih dulu sebelum membuat render
            baru.
          </p>
        )}
      </section>

      {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

      {/* Daftar Video */}
      <section className="space-y-3">
        <h2 className="text-lg font-medium text-white">Daftar Video (Checkpoint 2)</h2>
        {videos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
            Belum ada video selesai dirender. Kirim edit-spec ke antrian render dari menu{" "}
            <strong>Naskah Video</strong>; setelah worker Editly aktif, hasil video akan muncul di
            sini untuk disetujui &amp; didownload.
          </div>
        ) : (
          <ul className="space-y-3">
            {videos.map((item) => {
              const busy = busyId === item.id;
              const daysLeft = item.days_remaining ?? 0;
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-white">{item.title}</span>
                      <span
                        className={`rounded px-2 py-0.5 text-xs ${STATUS_BADGE[item.approval_status]}`}
                      >
                        {STATUS_LABEL[item.approval_status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {formatBytes(item.file_size_bytes)} · {formatDuration(item.duration_sec)} ·{" "}
                      <span className={daysLeft <= 2 ? "text-amber-300" : "text-zinc-400"}>
                        dihapus otomatis dalam {daysLeft} hari
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    {item.approval_status !== "approved" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApprove(item.id, "approved")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        ✓ Setujui Final
                      </button>
                    )}
                    {item.approval_status === "approved" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDownload(item.id)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        Download
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(item)}
                      className="rounded-lg border border-red-800/60 px-3 py-1.5 text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
