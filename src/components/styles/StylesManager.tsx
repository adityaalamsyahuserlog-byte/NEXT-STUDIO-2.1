"use client";

import { useState, type FormEvent } from "react";
import { Message } from "@/components/auth/ui";
import type {
  BuiltInVideoStyle,
  CustomVideoStyleRow,
} from "@/video-style-templates/schemas";

interface Props {
  presets: BuiltInVideoStyle[];
  initialCustomStyles: CustomVideoStyleRow[];
}

export function StylesManager({ presets, initialCustomStyles }: Props) {
  const [customStyles, setCustomStyles] = useState<CustomVideoStyleRow[]>(initialCustomStyles);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [background, setBackground] = useState("#0F172A");
  const [primary, setPrimary] = useState("#38BDF8");
  const [accent, setAccent] = useState("#FACC15");
  const [textColor, setTextColor] = useState("#F8FAFC");
  const [sceneTypesRaw, setSceneTypesRaw] = useState("custom_intro, custom_point, custom_outro");
  const [transition, setTransition] = useState<"fade" | "directionalleft" | "directionalup" | "crosszoom">("fade");
  const [guidance, setGuidance] = useState("");
  const [svgAsset, setSvgAsset] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const sceneTypes = sceneTypesRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/styles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          config: {
            palette: { background, primary, accent, text: textColor },
            sceneTypes,
            transition,
            guidance,
          },
          svgAsset: svgAsset.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { style?: CustomVideoStyleRow; error?: string };
      if (!res.ok || !data.style) {
        setFeedback({ kind: "error", text: data.error ?? "Gagal menyimpan gaya custom." });
        return;
      }
      setCustomStyles((prev) => [data.style!, ...prev]);
      setName("");
      setDescription("");
      setGuidance("");
      setSvgAsset("");
      setFeedback({
        kind: "success",
        text: "Gaya custom tersimpan sebagai privat (hanya bisa dipakai akun Anda).",
      });
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(item: CustomVideoStyleRow) {
    if (!window.confirm(`Hapus gaya custom "${item.name}"?`)) return;
    setDeletingId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/styles/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setFeedback({ kind: "error", text: data.error ?? "Gagal menghapus gaya." });
        return;
      }
      setCustomStyles((prev) => prev.filter((s) => s.id !== item.id));
    } catch {
      setFeedback({ kind: "error", text: "Terjadi kesalahan jaringan." });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Preset bawaan */}
      <section className="space-y-3">
        <h2 className="text-lg font-medium text-white">Preset Bawaan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {presets.map((style) => (
            <div key={style.id} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-medium text-white">{style.name}</h3>
                <span className="rounded bg-indigo-950 px-2 py-0.5 text-xs text-indigo-300">
                  Preset
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">{style.description}</p>
              <div className="mt-3 flex items-center gap-1.5">
                {Object.values(style.config.palette).map((hex, idx) => (
                  <span
                    key={idx}
                    title={hex}
                    className="h-5 w-5 rounded-full border border-zinc-700"
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <span className="ml-2 text-xs text-zinc-500">
                  {style.config.sceneTypes.length} scene type
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Gaya custom milik user */}
      <section className="space-y-3">
        <h2 className="text-lg font-medium text-white">Gaya Custom Anda (Privat)</h2>
        {customStyles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-5 text-sm text-zinc-400">
            Belum ada gaya custom. Tambahkan di form bawah — otomatis privat dan SVG dibersihkan
            dari script berbahaya.
          </div>
        ) : (
          <ul className="space-y-3">
            {customStyles.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-white">{item.name}</span>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                      {item.is_public ? "Publik" : "Privat"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{item.description || "Tanpa deskripsi"}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    {Object.values(item.config.palette).map((hex, idx) => (
                      <span
                        key={idx}
                        title={hex}
                        className="h-4 w-4 rounded-full border border-zinc-700"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <span className="ml-2 text-xs text-zinc-500">
                      {item.config.sceneTypes.join(", ")}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => handleDelete(item)}
                  className="rounded-lg border border-red-800/60 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/60 disabled:opacity-50"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Form tambah gaya custom */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="text-lg font-medium text-white">Tambah Gaya Custom</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Hanya menerima data konfigurasi JSON &amp; aset SVG (bukan kode JavaScript). SVG otomatis
          disanitasi dan gaya baru bersifat <strong>privat</strong> sampai direview admin.
        </p>

        <form onSubmit={handleCreate} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-zinc-300">
              Nama gaya
              <input
                type="text"
                required
                maxLength={60}
                placeholder="Contoh: Minimalist Neon"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block text-sm text-zinc-300">
              Transisi default
              <select
                value={transition}
                onChange={(e) =>
                  setTransition(
                    e.target.value as "fade" | "directionalleft" | "directionalup" | "crosszoom",
                  )
                }
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                <option value="fade">Fade</option>
                <option value="directionalleft">Geser Kiri</option>
                <option value="directionalup">Geser Atas</option>
                <option value="crosszoom">Cross Zoom</option>
              </select>
            </label>
          </div>

          <label className="block text-sm text-zinc-300">
            Deskripsi singkat
            <input
              type="text"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <label className="block text-xs text-zinc-300">
              Background
              <input
                type="color"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950"
              />
            </label>
            <label className="block text-xs text-zinc-300">
              Primary
              <input
                type="color"
                value={primary}
                onChange={(e) => setPrimary(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950"
              />
            </label>
            <label className="block text-xs text-zinc-300">
              Accent
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950"
              />
            </label>
            <label className="block text-xs text-zinc-300">
              Teks
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="mt-1 h-9 w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950"
              />
            </label>
          </div>

          <label className="block text-sm text-zinc-300">
            Tipe scene (pisahkan dengan koma)
            <input
              type="text"
              required
              value={sceneTypesRaw}
              onChange={(e) => setSceneTypesRaw(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block text-sm text-zinc-300">
            Panduan untuk AI
            <textarea
              rows={2}
              required
              maxLength={600}
              placeholder="Contoh: Gunakan tempo cepat 3-5 detik per scene dengan kalimat pendek."
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block text-sm text-zinc-300">
            Aset SVG (opsional, otomatis disanitasi)
            <textarea
              rows={3}
              placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">...</svg>'
              value={svgAsset}
              onChange={(e) => setSvgAsset(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white outline-none focus:border-indigo-500"
            />
          </label>

          {feedback && <Message kind={feedback.kind}>{feedback.text}</Message>}

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading ? "Menyimpan..." : "Simpan Gaya Custom"}
          </button>
        </form>
      </section>
    </div>
  );
}
