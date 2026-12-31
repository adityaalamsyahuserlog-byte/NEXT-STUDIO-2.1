"use client";

import { useCallback, useEffect, useState } from "react";
import { Message } from "@/components/auth/ui";
import {
  CAPTION_PLATFORM_LABELS,
  CAPTION_PLATFORMS,
  type CaptionPlatform,
  type VideoCaptionRow,
} from "@/caption-hashtag/schemas";
import { formatDuration } from "@/script-generation/duration";
import type { DailyLimitStatus } from "@/storage-approval/daily-limit";
import type { RenderJobPublic } from "@/storage-approval/fair-queue";

const JOB_STATUS_LABEL: Record<RenderJobPublic["status"], string> = {
  queued: "Dalam antrian",
  processing: "Sedang dirender",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};

interface Props {
  scriptId: string;
  activeEditSpecId: string | null;
  initialCaptions: VideoCaptionRow[];
  initialJobs: RenderJobPublic[];
  initialDailyLimit: DailyLimitStatus;
}

export function CaptionAndQueuePanel({
  scriptId,
  activeEditSpecId,
  initialCaptions,
  initialJobs,
  initialDailyLimit,
}: Props) {
  const [captions, setCaptions] = useState<VideoCaptionRow[]>(initialCaptions);
  const [selectedCaptionId, setSelectedCaptionId] = useState<string | null>(
    initialCaptions[0]?.id ?? null,
  );
  const [platform, setPlatform] = useState<CaptionPlatform>("tiktok");
  const [genCaptionLoading, setGenCaptionLoading] = useState(false);

  const [jobs, setJobs] = useState<RenderJobPublic[]>(initialJobs);
  const [dailyLimit, setDailyLimit] = useState<DailyLimitStatus>(initialDailyLimit);
  const [enqueueLoading, setEnqueueLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const hasActiveJob = jobs.some((j) => j.status === "queued" || j.status === "processing");

  const refreshJobs = useCallback(async () => {
    const res = await fetch(`/api/render-jobs?scriptId=${encodeURIComponent(scriptId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        jobs: RenderJobPublic[];
        dailyLimit: DailyLimitStatus;
      };
      setJobs(data.jobs);
      setDailyLimit(data.dailyLimit);
    }
  }, [scriptId]);

  // Hitung ulang estimasi waktu tersisa secara berkala selama masih ada job aktif
  useEffect(() => {
    if (!hasActiveJob) return;
    const id = setInterval(() => {
      void refreshJobs();
    }, 10_000);
    return () => clearInterval(id);
  }, [hasActiveJob, refreshJobs]);

  async function handleGenerateCaption() {
    setFeedback(null);
    setGenCaptionLoading(true);
    try {
      const res = await fetch("/api/captions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scriptId, platform }),
      });
      const data = (await res.json()) as { caption?: VideoCaptionRow; error?: string };
      if (!res.ok || !data.caption) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal generate caption." });
        return;
      }
      setCaptions((prev) => [data.caption!, ...prev]);
      setSelectedCaptionId(data.caption.id);
      setFeedback({ kind: "success", text: "Caption & hashtag berhasil dibuat." });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setGenCaptionLoading(false);
    }
  }

  async function handleEnqueue(jobType: "preview" | "final") {
    if (!activeEditSpecId) {
      setFeedback({
        kind: "error",
        text: "Generate JSON edit-spec terlebih dulu sebelum masuk antrian render.",
      });
      return;
    }
    setFeedback(null);
    setEnqueueLoading(true);
    try {
      const res = await fetch("/api/render-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptId,
          editSpecId: activeEditSpecId,
          captionId: selectedCaptionId,
          jobType,
        }),
      });
      const data = (await res.json()) as {
        job?: RenderJobPublic;
        dailyLimit?: DailyLimitStatus;
        error?: string;
      };
      if (data.dailyLimit) setDailyLimit(data.dailyLimit);
      if (!res.ok || !data.job) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal masuk antrian render." });
        return;
      }
      setJobs((prev) => [data.job!, ...prev]);
      setFeedback({
        kind: "success",
        text: `Video (${jobType}) masuk antrian fair-queue. Worker render akan segera memprosesnya.`,
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setEnqueueLoading(false);
    }
  }

  async function handleCancel(jobId: string) {
    setCancellingId(jobId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/render-jobs/${jobId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setFeedback({ kind: "error", text: data.error ?? "Gagal membatalkan antrian." });
        return;
      }
      await refreshJobs();
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setCancellingId(null);
    }
  }

  async function copyCaption(item: VideoCaptionRow) {
    const text = `${item.caption}\n\n${item.hashtags.join(" ")}`;
    await navigator.clipboard.writeText(text);
    setFeedback({ kind: "success", text: "Caption & hashtag disalin ke clipboard." });
  }

  return (
    <div className="space-y-6">
      {/* Caption & Hashtag opsional */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium text-white">Caption &amp; Hashtag (Opsional)</h2>
            <p className="text-xs text-zinc-400">
              Dibuat dengan API key BYOK Anda untuk melengkapi video sebelum render final.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as CaptionPlatform)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              {CAPTION_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {CAPTION_PLATFORM_LABELS[p]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={genCaptionLoading}
              onClick={handleGenerateCaption}
              className="rounded-lg border border-indigo-500/60 bg-indigo-600/20 px-4 py-2 text-xs font-medium text-indigo-200 hover:bg-indigo-600/30 disabled:opacity-50"
            >
              {genCaptionLoading ? "Membuat..." : "Generate Caption & Hashtag"}
            </button>
          </div>
        </div>

        {captions.length > 0 && (
          <ul className="space-y-3">
            {captions.map((item) => {
              const isSelected = selectedCaptionId === item.id;
              return (
                <li
                  key={item.id}
                  className={`rounded-lg border p-4 text-xs ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-950/20"
                      : "border-zinc-800 bg-zinc-950"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                      {CAPTION_PLATFORM_LABELS[item.platform]}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCaptionId(item.id)}
                        className="rounded border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
                      >
                        {isSelected ? "Dipilih" : "Pilih"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyCaption(item)}
                        className="rounded border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-200">{item.caption}</p>
                  <p className="mt-2 text-indigo-300">{item.hashtags.join(" ")}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Limit Harian & Fair-Queue Render */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium text-white">Antrian Render (Fair-Queue)</h2>
            <p className="text-xs text-zinc-400">
              Prioritas diberikan ke akun yang hari ini paling sedikit melakukan generate.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs ${
              dailyLimit.allowed
                ? "bg-emerald-950 text-emerald-300"
                : "bg-red-950 text-red-300"
            }`}
          >
            Kuota hari ini: {dailyLimit.used} / {dailyLimit.limit}
          </span>
        </div>

        {!dailyLimit.allowed && (
          <Message kind="error">
            Batas generate harian ({dailyLimit.limit} video/hari) sudah tercapai. Kuota akan reset
            pada {new Date(dailyLimit.resetAtIso).toLocaleString("id-ID")}.
          </Message>
        )}

        {!activeEditSpecId && (
          <p className="text-xs text-amber-300">
            Generate JSON edit-spec di bagian atas terlebih dulu agar tombol render aktif.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={enqueueLoading || !activeEditSpecId || !dailyLimit.allowed}
            onClick={() => void handleEnqueue("preview")}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {enqueueLoading ? "Memproses..." : "Kirim ke Antrian Render Preview"}
          </button>
          <button
            type="button"
            disabled={enqueueLoading || !activeEditSpecId || !dailyLimit.allowed}
            onClick={() => void handleEnqueue("final")}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            Kirim Render Final
          </button>
        </div>

        {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

        {jobs.length > 0 && (
          <ul className="space-y-2 pt-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium uppercase text-zinc-200">{job.job_type}</span>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                      {JOB_STATUS_LABEL[job.status]}
                    </span>
                  </div>
                  {job.estimated_wait_seconds !== null && (
                    <p className="mt-1 text-indigo-300">
                      Estimasi waktu tersisa: ±{formatDuration(job.estimated_wait_seconds)}
                    </p>
                  )}
                  {job.error_message && (
                    <p className="mt-1 text-red-300">{job.error_message}</p>
                  )}
                </div>

                {job.status === "queued" && (
                  <button
                    type="button"
                    disabled={cancellingId === job.id}
                    onClick={() => void handleCancel(job.id)}
                    className="rounded border border-zinc-700 px-3 py-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {cancellingId === job.id ? "Membatalkan..." : "Batalkan"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
