// Rata-rata kecepatan narasi suara bahasa Indonesia / umum untuk video pendek:
// sekitar 140 kata per menit (~2.33 kata per detik).
const WORDS_PER_MINUTE = 140;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateDurationSeconds(text: string): number {
  const words = countWords(text);
  if (words === 0) return 0;
  return Math.max(1, Math.round((words / WORDS_PER_MINUTE) * 60));
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return "0 dtk";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs} dtk`;
  if (secs === 0) return `${mins} mnt`;
  return `${mins} mnt ${secs} dtk`;
}
