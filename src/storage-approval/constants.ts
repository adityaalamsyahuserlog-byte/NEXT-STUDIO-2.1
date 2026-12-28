export const MAX_STORAGE_BYTES_PER_USER = 500 * 1024 * 1024; // 500 MB per akun
export const VIDEO_RETENTION_DAYS = 7; // Retensi 7 hari sejak selesai dibuat

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return "< 0.1 MB";
  return `${mb.toFixed(1)} MB`;
}

export function getDaysRemaining(expiresAtIso: string, nowMs: number): number {
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}
