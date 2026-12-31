"use client";

import Link from "next/link";
import { useState } from "react";
import { Message } from "@/components/auth/ui";
import {
  LLM_PROVIDER_LABELS,
  LLM_PROVIDERS,
  type LlmProvider,
} from "@/llm-keys/schemas";
import { formatDuration } from "@/script-generation/duration";
import type { VideoScriptRow } from "@/script-generation/schemas";
import type { VideoEditSpecRow } from "@/video-code-render/edit-spec-schema";
import type {
  BuiltInVideoStyle,
  CustomVideoStyleRow,
} from "@/video-style-templates/schemas";

interface Props {
  script: VideoScriptRow;
  presets: BuiltInVideoStyle[];
  customStyles: CustomVideoStyleRow[];
  initialSpecs: VideoEditSpecRow[];
  onActiveSpecChange?: (spec: VideoEditSpecRow | null) => void;
}

export function EditSpecStudio({
  script,
  presets,
  customStyles,
  initialSpecs,
  onActiveSpecChange,
}: Props) {
  const [specs, setSpecs] = useState<VideoEditSpecRow[]>(initialSpecs);
  const [selected, setSelected] = useState<string>(`preset:${presets[0]?.id ?? "stickman"}`);
  const [resolution, setResolution] = useState<"1080x1920" | "1920x1080" | "1080x1080">("1080x1920");
  const [preferredProvider, setPreferredProvider] = useState<LlmProvider | "">("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [activeSpec, setActiveSpec] = useState<VideoEditSpecRow | null>(initialSpecs[0] ?? null);

  async function handleGenerate() {
    setFeedback(null);
    setLoading(true);
    try {
      const [styleSource, ...rest] = selected.split(":");
      const styleKey = rest.join(":");

      const res = await fetch("/api/edit-specs/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptId: script.id,
          styleSource,
          styleKey,
          resolution,
          preferredProvider: preferredProvider || undefined,
        }),
      });
      const data = (await res.json()) as { editSpec?: VideoEditSpecRow; error?: string };
      if (!res.ok || !data.editSpec) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal generate JSON edit-spec." });
        return;
      }
      setSpecs((prev) => [data.editSpec!, ...prev]);
      setActiveSpec(data.editSpec);
      onActiveSpecChange?.(data.editSpec);
      setFeedback({
        kind: "success",
        text: `JSON edit-spec v${data.editSpec.version_number} lolos validasi Zod (${data.editSpec.attempts_used}/3 percobaan) menggunakan ${data.editSpec.provider ?? "AI"}.`,
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Ringkasan naskah */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-white">{script.title}</h1>
          <span className="rounded bg-emerald-950 px-2.5 py-0.5 text-xs text-emerald-300">
            Checkpoint 1 Disetujui
          </span>
        </div>
        <p className="mt-2 line-clamp-3 text-sm text-zinc-400">{script.content}</p>
        <p className="mt-2 text-xs text-zinc-500">
          Target durasi: {formatDuration(script.target_duration_sec)}
        </p>
      </section>

      {/* Pilih gaya & generate */}
      <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-white">Pilih Gaya Video &amp; Generate JSON Edit-Spec</h2>
          <Link href="/styles" className="text-xs text-indigo-400 hover:underline">
            Kelola / Tambah Gaya Custom
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {presets.map((p) => {
            const val = `preset:${p.id}`;
            const isSel = selected === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setSelected(val)}
                className={`rounded-xl border p-4 text-left transition ${
                  isSel
                    ? "border-indigo-500 bg-indigo-950/30"
                    : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{p.name}</span>
                  <span className="text-[11px] text-indigo-300">Preset</span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">{p.description}</p>
              </button>
            );
          })}

          {customStyles.map((c) => {
            const val = `custom:${c.id}`;
            const isSel = selected === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setSelected(val)}
                className={`rounded-xl border p-4 text-left transition ${
                  isSel
                    ? "border-indigo-500 bg-indigo-950/30"
                    : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{c.name}</span>
                  <span className="text-[11px] text-amber-300">Custom Privat</span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">{c.description || "Gaya custom user"}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-3 pt-2">
          <label className="block text-xs text-zinc-400">
            Resolusi
            <select
              value={resolution}
              onChange={(e) =>
                setResolution(e.target.value as "1080x1920" | "1920x1080" | "1080x1080")
              }
              className="mt-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="1080x1920">Vertikal 9:16 (1080×1920)</option>
              <option value="1920x1080">Horizontal 16:9 (1920×1080)</option>
              <option value="1080x1080">Kotak 1:1 (1080×1080)</option>
            </select>
          </label>

          <label className="block text-xs text-zinc-400">
            Provider (opsional)
            <select
              value={preferredProvider}
              onChange={(e) => setPreferredProvider(e.target.value as LlmProvider | "")}
              className="mt-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="">Otomatis</option>
              {LLM_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {LLM_PROVIDER_LABELS[p]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading ? "Membuat & memvalidasi JSON..." : "Generate JSON Edit-Spec"}
          </button>
        </div>

        <p className="text-xs text-zinc-500">
          AI hanya menghasilkan data JSON (bukan kode JavaScript), lalu divalidasi ketat dengan Zod
          (maksimal 3x percobaan retry).
        </p>

        {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}
      </section>

      {/* Hasil JSON Edit-Spec aktif */}
      {activeSpec && (
        <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-medium text-white">
                Preview Scene — v{activeSpec.version_number} ({activeSpec.style_name})
              </h2>
              <p className="text-xs text-zinc-400">
                Total durasi: {formatDuration(activeSpec.total_duration_sec)} ·{" "}
                {activeSpec.spec_json.scenes.length} scene · lolos Zod dalam{" "}
                {activeSpec.attempts_used}x percobaan
              </p>
            </div>
            <span className="rounded bg-zinc-800 px-2.5 py-1 font-mono text-xs text-zinc-300">
              {activeSpec.spec_json.resolution} · {activeSpec.spec_json.fps}fps
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {activeSpec.spec_json.scenes.map((scene, i) => (
              <div
                key={i}
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-indigo-300">
                    #{i + 1} · {scene.type}
                  </span>
                  <span className="text-zinc-400">{scene.duration} dtk</span>
                </div>
                <p className="mt-2 font-medium text-white">{scene.text}</p>
                <p className="mt-1 text-zinc-400">{scene.narration}</p>
              </div>
            ))}
          </div>

          <details className="rounded-lg border border-zinc-800 bg-zinc-950 p-4">
            <summary className="cursor-pointer text-xs font-medium text-zinc-300">
              Lihat JSON Edit-Spec Mentah
            </summary>
            <pre className="mt-3 max-h-80 overflow-auto text-[11px] leading-relaxed text-emerald-300">
              {JSON.stringify(activeSpec.spec_json, null, 2)}
            </pre>
          </details>
        </section>
      )}

      {/* Riwayat versi */}
      {specs.length > 1 && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h3 className="text-sm font-medium text-white">Riwayat Versi Edit-Spec</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {specs.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveSpec(s);
                  onActiveSpecChange?.(s);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs ${
                  activeSpec?.id === s.id
                    ? "border-indigo-500 bg-indigo-950/40 text-indigo-200"
                    : "border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                v{s.version_number} · {s.style_name} ({formatDuration(s.total_duration_sec)})
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
