"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Message } from "@/components/auth/ui";
import {
  LLM_PROVIDER_LABELS,
  LLM_PROVIDERS,
  type LlmProvider,
} from "@/llm-keys/schemas";
import {
  countWords,
  estimateDurationSeconds,
  formatDuration,
} from "@/script-generation/duration";
import {
  SCRIPT_STATUS_LABELS,
  VERSION_SOURCE_LABELS,
  type VideoScriptRow,
  type VideoScriptVersionRow,
} from "@/script-generation/schemas";

const STATUS_BADGE: Record<VideoScriptRow["status"], string> = {
  draft: "bg-zinc-800 text-zinc-300",
  pending_review: "bg-amber-950 text-amber-300",
  approved: "bg-emerald-950 text-emerald-300",
  rejected: "bg-red-950 text-red-300",
};

interface Props {
  initialScript: VideoScriptRow;
  initialVersions: VideoScriptVersionRow[];
}

export function ScriptEditor({ initialScript, initialVersions }: Props) {
  const [script, setScript] = useState<VideoScriptRow>(initialScript);
  const [versions, setVersions] = useState<VideoScriptVersionRow[]>(initialVersions);
  const [title, setTitle] = useState(initialScript.title);
  const [keywordInput, setKeywordInput] = useState(initialScript.keyword_input ?? "");
  const [content, setContent] = useState(initialScript.content);
  const [targetDurationSec, setTargetDurationSec] = useState(initialScript.target_duration_sec);
  const [preferredProvider, setPreferredProvider] = useState<LlmProvider | "">("");

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [revertingVer, setRevertingVer] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const isFirstRender = useRef(true);
  const wordCount = countWords(content);
  const estSeconds = estimateDurationSeconds(content);

  const saveDraft = useCallback(
    async (opts?: { saveVersion?: boolean }) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/scripts/${script.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim() || "Naskah Baru",
            keywordInput,
            content,
            targetDurationSec,
            saveVersion: opts?.saveVersion ?? false,
          }),
        });
        if (!res.ok) {
          setSaveState("error");
          return false;
        }
        const data = (await res.json()) as { script: VideoScriptRow };
        setScript(data.script);
        setSaveState("saved");
        if (opts?.saveVersion) {
          const detailRes = await fetch(`/api/scripts/${script.id}`, { cache: "no-store" });
          if (detailRes.ok) {
            const detail = (await detailRes.json()) as {
              script: VideoScriptRow;
              versions: VideoScriptVersionRow[];
            };
            setScript(detail.script);
            setVersions(detail.versions);
          }
        }
        return true;
      } catch {
        setSaveState("error");
        return false;
      }
    },
    [script.id, title, keywordInput, content, targetDurationSec],
  );

  // Draft auto-save (debounced 1.2 detik) setiap kali ada perubahan
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void saveDraft();
    }, 1200);
    return () => clearTimeout(timer);
  }, [title, keywordInput, content, targetDurationSec, saveDraft]);

  async function handleGenerate(mode: "generate" | "refine") {
    setFeedback(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/scripts/${script.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          keywordInput,
          currentContent: content,
          targetDurationSec,
          preferredProvider: preferredProvider || undefined,
        }),
      });
      const data = (await res.json()) as {
        script?: VideoScriptRow;
        version?: VideoScriptVersionRow;
        meta?: { provider: string; model: string };
        error?: string;
      };
      if (!res.ok || !data.script) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal generate naskah." });
        return;
      }
      isFirstRender.current = true;
      setScript(data.script);
      setContent(data.script.content);
      if (data.version) {
        setVersions((prev) => [data.version!, ...prev]);
      }
      setSaveState("saved");
      setFeedback({
        kind: "success",
        text: `Naskah berhasil ${mode === "refine" ? "disempurnakan" : "dibuat"} oleh ${data.meta?.provider ?? "AI"} (${data.meta?.model ?? ""}). Silakan review & approve di Checkpoint 1.`,
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan saat memanggil AI." });
    } finally {
      setGenerating(false);
    }
  }

  async function handleDecision(decision: "approved" | "rejected") {
    setFeedback(null);
    setApproving(true);
    try {
      // Pastikan perubahan terbaru tersimpan dulu sebelum approval
      await saveDraft();
      const res = await fetch(`/api/scripts/${script.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = (await res.json()) as { script?: VideoScriptRow; error?: string };
      if (!res.ok || !data.script) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal memperbarui status naskah." });
        return;
      }
      setScript(data.script);
      setFeedback({
        kind: "success",
        text:
          decision === "approved"
            ? "Checkpoint 1 selesai! Naskah disetujui dan siap dipakai di Fase 4 (pilih gaya video)."
            : "Naskah ditandai perlu revisi. Silakan edit atau generate ulang.",
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setApproving(false);
    }
  }

  async function handleRevert(versionNumber: number) {
    setFeedback(null);
    setRevertingVer(versionNumber);
    try {
      const res = await fetch(`/api/scripts/${script.id}/revert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionNumber }),
      });
      const data = (await res.json()) as {
        script?: VideoScriptRow;
        version?: VideoScriptVersionRow;
        error?: string;
      };
      if (!res.ok || !data.script) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal mengembalikan versi." });
        return;
      }
      isFirstRender.current = true;
      setScript(data.script);
      setContent(data.script.content);
      if (data.version) {
        setVersions((prev) => [data.version!, ...prev]);
      }
      setFeedback({
        kind: "success",
        text: `Berhasil dikembalikan ke isi versi v${versionNumber} (disimpan sebagai v${data.script.current_version}).`,
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setRevertingVer(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header status & auto-save */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded px-2.5 py-1 font-medium ${STATUS_BADGE[script.status]}`}>
            {SCRIPT_STATUS_LABELS[script.status]}
          </span>
          <span className="rounded bg-zinc-800 px-2.5 py-1 text-zinc-300">
            Versi v{script.current_version}
          </span>
          <span className="rounded bg-zinc-800 px-2.5 py-1 text-zinc-300">
            Estimasi durasi: {formatDuration(estSeconds)} ({wordCount} kata)
          </span>
        </div>

        <span className="text-xs text-zinc-400">
          {saveState === "saving"
            ? "Menyimpan draft..."
            : saveState === "saved"
              ? "Draft tersimpan otomatis"
              : saveState === "error"
                ? "Gagal auto-save"
                : "Auto-save aktif"}
        </span>
      </div>

      {/* Pengaturan topik & generate AI */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-zinc-300">
            Judul proyek
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block text-sm text-zinc-300">
            Target durasi video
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

        <label className="block text-sm text-zinc-300">
          Topik / Kata kunci
          <input
            type="text"
            maxLength={500}
            placeholder="Contoh: 3 kebiasaan pagi yang bikin fokus sepanjang hari"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
          />
        </label>

        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs text-zinc-400">
            Provider (opsional)
            <select
              value={preferredProvider}
              onChange={(e) => setPreferredProvider(e.target.value as LlmProvider | "")}
              className="mt-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="">Otomatis (semua key aktif)</option>
              {LLM_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {LLM_PROVIDER_LABELS[p]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerate("generate")}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {generating ? "Menulis naskah..." : "Generate dari Keyword"}
          </button>

          <button
            type="button"
            disabled={generating || !content.trim()}
            onClick={() => handleGenerate("refine")}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
          >
            Sempurnakan Naskah dengan AI
          </button>
        </div>

        <p className="text-xs text-zinc-500">
          Menggunakan API key BYOK Anda dengan rotasi otomatis.{" "}
          <Link href="/settings/api-keys" className="text-indigo-400 hover:underline">
            Kelola API Key LLM
          </Link>
        </p>
      </section>

      {/* Editor Naskah */}
      <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-white">Isi Naskah Narasi</h2>
          <button
            type="button"
            onClick={() => void saveDraft({ saveVersion: true })}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            Simpan sebagai Versi Baru
          </button>
        </div>

        <textarea
          rows={12}
          maxLength={10_000}
          placeholder="Tulis naskah Anda di sini atau klik 'Generate dari Keyword' di atas..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-4 text-sm leading-relaxed text-white outline-none focus:border-indigo-500"
        />

        {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

        {/* Checkpoint 1 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
          <div>
            <h3 className="text-sm font-medium text-white">Checkpoint 1 — Review &amp; Approve</h3>
            <p className="text-xs text-zinc-400">
              Pastikan isi naskah sudah pas sebelum lanjut ke tahap pemilihan gaya video (Fase 4).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={approving}
              onClick={() => handleDecision("rejected")}
              className="rounded-lg border border-red-800/60 px-4 py-2 text-sm text-red-300 hover:bg-red-950/60 disabled:opacity-50"
            >
              Perlu Revisi
            </button>
            <button
              type="button"
              disabled={approving || !content.trim()}
              onClick={() => handleDecision("approved")}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              ✓ Setujui Naskah
            </button>
            {script.status === "approved" && (
              <Link
                href={`/scripts/${script.id}/spec`}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                Lanjut: Gaya &amp; Edit-Spec →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Riwayat Versi */}
      <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="text-lg font-medium text-white">Riwayat Versi</h2>
        {versions.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Belum ada riwayat versi tersimpan. Generate dengan AI atau klik &quot;Simpan sebagai
            Versi Baru&quot; untuk membuat snapshot.
          </p>
        ) : (
          <ul className="space-y-2">
            {versions.map((ver) => (
              <li
                key={ver.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">v{ver.version_number}</span>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                      {VERSION_SOURCE_LABELS[ver.source]}
                    </span>
                    {ver.provider && (
                      <span className="text-zinc-500">
                        {ver.provider}
                        {ver.model ? ` / ${ver.model}` : ""}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-zinc-400">{ver.content}</p>
                </div>

                <button
                  type="button"
                  disabled={revertingVer === ver.version_number}
                  onClick={() => handleRevert(ver.version_number)}
                  className="rounded border border-zinc-700 px-3 py-1 text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                >
                  {revertingVer === ver.version_number ? "Mengembalikan..." : "Kembalikan"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
