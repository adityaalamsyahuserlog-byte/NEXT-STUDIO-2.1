import "server-only";
import { checkBasicModeration } from "@/script-generation/moderation";

export const TREND_REGIONS = [
  { code: "ID", label: "Indonesia" },
  { code: "MY", label: "Malaysia" },
  { code: "SG", label: "Singapura" },
  { code: "US", label: "Amerika Serikat" },
] as const;

export type TrendRegionCode = (typeof TREND_REGIONS)[number]["code"];

const VALID_REGIONS = new Set<string>(TREND_REGIONS.map((r) => r.code));

export function normalizeRegionCode(raw: string | null): TrendRegionCode {
  const upper = (raw ?? "ID").toUpperCase();
  return VALID_REGIONS.has(upper) ? (upper as TrendRegionCode) : "ID";
}

export interface TrendItem {
  title: string;
  traffic: string;
  pubDate: string;
  link: string;
  source: "google_trends";
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(re);
  return match?.[1] ? decodeXmlEntities(match[1]) : "";
}

/**
 * Ambil topik tren harian dari Google Trends RSS feed (gratis, tanpa API key).
 * Otomatis menyaring kata kunci menggunakan moderasi dasar.
 */
export async function fetchGoogleTrends(
  geo: TrendRegionCode,
): Promise<{ items: TrendItem[]; error: string | null }> {
  const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; AIVideoApp/1.0)" },
      next: { revalidate: 900 }, // cache 15 menit
    });

    if (!res.ok) {
      return {
        items: [],
        error: `Google Trends merespons HTTP ${res.status}. Coba lagi nanti.`,
      };
    }

    const xml = await res.text();
    const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const items: TrendItem[] = [];

    for (const block of itemBlocks) {
      const title = extractTag(block, "title");
      if (!title) continue;
      if (!checkBasicModeration(title).allowed) continue;

      items.push({
        title,
        traffic: extractTag(block, "ht:approx_traffic") || "Trending",
        pubDate: extractTag(block, "pubDate"),
        link: extractTag(block, "link"),
        source: "google_trends",
      });

      if (items.length >= 20) break;
    }

    return { items, error: null };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Koneksi ke Google Trends timeout."
        : "Tidak dapat terhubung ke Google Trends saat ini.";
    return { items: [], error: msg };
  } finally {
    clearTimeout(timeout);
  }
}
