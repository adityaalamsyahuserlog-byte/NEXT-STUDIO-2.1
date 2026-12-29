"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Message } from "@/components/auth/ui";
import type { TrendItem } from "@/trend-research/google-trends";

const REGIONS = [
  { code: "ID", label: "Indonesia" },
  { code: "MY", label: "Malaysia" },
  { code: "SG", label: "Singapura" },
  { code: "US", label: "Amerika Serikat" },
] as const;

interface Props {
  initialGeo: string;
  initialItems: TrendItem[];
  initialError: string | null;
}

export function TrendsExplorerClient({
  initialGeo,
  initialItems,
  initialError,
}: Props) {
  const router = useRouter();
  const [geo, setGeo] = useState(initialGeo);
  const [items, setItems] = useState<TrendItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [creatingTitle, setCreatingTitle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);

  async function loadTrends(nextGeo: string) {
    setGeo(nextGeo);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/trends?geo=${encodeURIComponent(nextGeo)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        items?: TrendItem[];
        error?: string | null;
      };
      setItems(data.items ?? []);
      if (data.error) setError(data.error);
    } catch {
      setError("Terjadi kesalahan jaringan saat memuat tren.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUseAsScript(topic: string) {
    setCreatingTitle(topic);
    setError(null);
    try {
      const res = await fetch("/api/scripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: topic.slice(0, 120),
          sourceMode: "keyword",
          keywordInput: topic,
          targetDurationSec: 60,
        }),
      });
      const data = (await res.json()) as { script?: { id: string }; error?: string };
      if (!res.ok || !data.script) {
        setError(data.error ?? "Gagal membuat draft naskah dari ide ini.");
        return;
      }
      router.push(`/scripts/${data.script.id}`);
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setCreatingTitle(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {REGIONS.map((region) => (
            <button
              key={region.code}
              type="button"
              disabled={loading}
              onClick={() => void loadTrends(region.code)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                geo === region.code
                  ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                  : "border-zinc-700 text-zinc-400 hover:bg-zinc-800"
              }`}
            >
              {region.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadTrends(geo)}
          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
        >
          {loading ? "Memuat..." : "Muat Ulang"}
        </button>
      </div>

      {error && <Message kind="error">{error}</Message>}

      {items.length === 0 && !loading ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
          Belum ada data tren untuk ditampilkan. Coba pilih wilayah lain atau klik{" "}
          <strong>Muat Ulang</strong>.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item, idx) => (
            <li
              key={`${item.title}-${idx}`}
              className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-medium text-white">{item.title}</h2>
                  <span className="shrink-0 rounded bg-emerald-950 px-2 py-0.5 text-[11px] text-emerald-300">
                    {item.traffic}
                  </span>
                </div>
                {item.pubDate && (
                  <p className="mt-1 text-xs text-zinc-500">{item.pubDate}</p>
                )}
              </div>

              <button
                type="button"
                disabled={creatingTitle === item.title}
                onClick={() => void handleUseAsScript(item.title)}
                className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {creatingTitle === item.title
                  ? "Membuat draft..."
                  : "Buat Naskah dari Ide Ini →"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
