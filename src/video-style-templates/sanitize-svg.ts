import { MAX_STYLE_ASSET_BYTES } from "./schemas";

/**
 * Sanitasi SVG dasar untuk aset gaya custom user (sesuai aturan keamanan CLAUDE.md).
 * Menghapus elemen berbahaya (<script>, <foreignObject>, <iframe>, <object>, <embed>, <link>),
 * event handler inline (on*), serta URI javascript:/data:text/html.
 */
export function sanitizeSvg(raw: string): {
  ok: true;
  svg: string;
  byteSize: number;
} | {
  ok: false;
  error: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Isi SVG kosong." };
  }

  const byteSize = Buffer.byteLength(trimmed, "utf8");
  if (byteSize > MAX_STYLE_ASSET_BYTES) {
    return { ok: false, error: "Ukuran aset SVG melebihi batas 5 MB." };
  }

  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    return { ok: false, error: "File bukan SVG valid (harus memiliki tag <svg>...</svg>)." };
  }

  const clean = trimmed
    // Hapus komentar XML/HTML
    .replace(/<!--[\s\S]*?-->/g, "")
    // Hapus tag berbahaya beserta isinya
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Hapus versi self-closing tag berbahaya
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, "")
    // Hapus atribut event handler (onclick, onload, onerror, dll.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Hapus URI javascript: atau vbscript: atau data:text/html di href / xlink:href / src
    .replace(/\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*')/gi, "");

  // Validasi ulang bahwa tidak ada sisa <script atau javascript:
  if (/<script/i.test(clean) || /javascript:/i.test(clean) || /<foreignobject/i.test(clean)) {
    return { ok: false, error: "SVG masih mengandung elemen tidak aman dan ditolak." };
  }

  return {
    ok: true,
    svg: clean,
    byteSize: Buffer.byteLength(clean, "utf8"),
  };
}
