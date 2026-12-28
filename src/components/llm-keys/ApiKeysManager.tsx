"use client";

import { useState, type FormEvent } from "react";
import {
  LLM_PROVIDER_LABELS,
  LLM_PROVIDERS,
  MAX_LLM_KEYS_PER_USER,
  type LlmKeyPublic,
  type LlmProvider,
} from "@/llm-keys/schemas";
import { Message } from "@/components/auth/ui";

const MODEL_PLACEHOLDERS: Record<LlmProvider, string> = {
  gemini: "gemini-3.8-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  groq: "openai/gpt-oss-20b",
  openrouter: "openrouter/auto",
  custom: "nama-model-anda",
};

interface Props {
  initialKeys: LlmKeyPublic[];
}

export function ApiKeysManager({ initialKeys }: Props) {
  const [keys, setKeys] = useState<LlmKeyPublic[]>(initialKeys);
  const [provider, setProvider] = useState<LlmProvider>("gemini");
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [editingModelValue, setEditingModelValue] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const isFull = keys.length >= MAX_LLM_KEYS_PER_USER;

  async function refreshKeys() {
    const res = await fetch("/api/llm-keys", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { keys: LlmKeyPublic[] };
      setKeys(data.keys);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/llm-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          label,
          apiKey,
          model: model.trim() || undefined,
          baseUrl: provider === "custom" ? baseUrl.trim() : undefined,
        }),
      });
      const data = (await res.json()) as { key?: LlmKeyPublic; error?: string };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal menambahkan API key." });
        return;
      }
      setLabel("");
      setApiKey("");
      setModel("");
      setBaseUrl("");
      setFeedback({ kind: "success", text: "API key berhasil dienkripsi dan disimpan." });
      await refreshKeys();
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setLoading(false);
    }
  }

  async function handlePatch(id: string, body: Record<string, unknown>, successText: string) {
    setFeedback(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/llm-keys/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal memperbarui API key." });
        return;
      }
      setFeedback({ kind: "success", text: successText });
      await refreshKeys();
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: LlmKeyPublic) {
    if (!window.confirm(`Hapus API key "${item.label}"? Tindakan ini tidak bisa dibatalkan.`)) {
      return;
    }
    setFeedback(null);
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/llm-keys/${item.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal menghapus API key." });
        return;
      }
      setFeedback({ kind: "success", text: `API key "${item.label}" dihapus.` });
      await refreshKeys();
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setBusyId(null);
    }
  }

  function isInCooldown(item: LlmKeyPublic): boolean {
    return Boolean(item.in_cooldown);
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-white">Tambah API Key Baru</h2>
          <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-300">
            {keys.length} / {MAX_LLM_KEYS_PER_USER} key
          </span>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          API key Anda dienkripsi dengan AES-256-GCM sebelum disimpan ke database dan tidak pernah
          ditampilkan kembali dalam bentuk teks biasa. Saat satu key terkena limit, sistem otomatis
          berpindah ke key aktif berikutnya.
        </p>

        <form onSubmit={handleAdd} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-zinc-300">
              Provider LLM
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as LlmProvider)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                {LLM_PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {LLM_PROVIDER_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm text-zinc-300">
              Label (nama penanda)
              <input
                type="text"
                required
                maxLength={60}
                placeholder="Contoh: Gemini Utama"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>
          </div>

          <label className="block text-sm text-zinc-300">
            API Key
            <input
              type="password"
              required
              autoComplete="off"
              placeholder="Tempel API key milik Anda di sini"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-zinc-300">
              Model (opsional)
              <input
                type="text"
                maxLength={100}
                placeholder={`Default: ${MODEL_PLACEHOLDERS[provider]}`}
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>

            {provider === "custom" && (
              <label className="block text-sm text-zinc-300">
                Base URL (wajib HTTPS)
                <input
                  type="url"
                  required
                  placeholder="https://api.contoh.com/v1"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </label>
            )}
          </div>

          {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

          <button
            type="submit"
            disabled={loading || isFull}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {isFull
              ? `Kuota penuh (${MAX_LLM_KEYS_PER_USER} key)`
              : loading
                ? "Menyimpan..."
                : "Simpan API Key"}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium text-white">API Key Tersimpan</h2>

        {keys.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
            Belum ada API key tersimpan. Tambahkan minimal 1 key di atas agar bisa generate naskah
            di Fase 3 nanti.
          </div>
        ) : (
          <ul className="space-y-3">
            {keys.map((item) => {
              const cooldown = isInCooldown(item);
              const busy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-white">{item.label}</span>
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                          {LLM_PROVIDER_LABELS[item.provider]}
                        </span>
                        {!item.is_active ? (
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                            Nonaktif
                          </span>
                        ) : cooldown ? (
                          <span className="rounded bg-amber-950 px-2 py-0.5 text-xs text-amber-300">
                            Cooldown
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-950 px-2 py-0.5 text-xs text-emerald-300">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-xs text-zinc-400">
                        {item.key_preview}
                        {item.model ? ` · model: ${item.model}` : ""}
                        {` · prioritas: ${item.priority}`}
                      </p>
                      {cooldown && item.cooldown_until && (
                        <p className="mt-1 text-xs text-amber-300">
                          Istirahat otomatis sampai{" "}
                          {new Date(item.cooldown_until).toLocaleString("id-ID")}
                        </p>
                      )}
                      {item.last_error && (
                        <p className="mt-1 text-xs text-red-300">Error terakhir: {item.last_error}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (editingModelId === item.id) {
                            setEditingModelId(null);
                          } else {
                            setEditingModelId(item.id);
                            setEditingModelValue(item.model ?? "");
                          }
                        }}
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                      >
                        Ubah Model
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handlePatch(
                            item.id,
                            { isActive: !item.is_active },
                            item.is_active ? "API key dinonaktifkan." : "API key diaktifkan.",
                          )
                        }
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                      >
                        {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </button>

                      {cooldown && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handlePatch(
                              item.id,
                              { resetCooldown: true },
                              "Cooldown direset. Key siap dipakai kembali.",
                            )
                          }
                          className="rounded-lg border border-amber-700/60 px-3 py-1.5 text-amber-300 hover:bg-amber-950/60 disabled:opacity-50"
                        >
                          Reset Cooldown
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(item)}
                        className="rounded-lg border border-red-800/60 px-3 py-1.5 text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>

                  {editingModelId === item.id && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3">
                      <input
                        type="text"
                        maxLength={100}
                        placeholder={`Kosongkan untuk default (${MODEL_PLACEHOLDERS[item.provider]})`}
                        value={editingModelValue}
                        onChange={(e) => setEditingModelValue(e.target.value)}
                        className="min-w-56 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await handlePatch(
                            item.id,
                            { model: editingModelValue.trim(), resetCooldown: true },
                            "Model diperbarui & cooldown direset.",
                          );
                          setEditingModelId(null);
                        }}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        Simpan Model
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingModelId(null)}
                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
