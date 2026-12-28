import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { MAX_STORAGE_BYTES_PER_USER } from "./constants";

export interface StorageQuotaStatus {
  usedBytes: number;
  limitBytes: number;
  remainingBytes: number;
  percentUsed: number;
  isFull: boolean;
}

export interface RenderedVideoRow {
  id: string;
  user_id: string;
  script_id: string | null;
  render_job_id: string | null;
  title: string;
  r2_file_key: string;
  file_size_bytes: number;
  duration_sec: number;
  approval_status: "pending_review" | "approved" | "rejected";
  downloaded_at: string | null;
  expires_at: string;
  created_at: string;
  /** Dihitung di server agar komponen React tetap murni (pure). */
  days_remaining?: number;
}

export async function getUserStorageQuota(userId: string): Promise<StorageQuotaStatus> {
  const nowIso = new Date().toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("rendered_videos")
    .select("file_size_bytes")
    .eq("user_id", userId)
    .gt("expires_at", nowIso);

  const usedBytes = error
    ? 0
    : (data ?? []).reduce((sum, row) => sum + Number(row.file_size_bytes || 0), 0);

  const limitBytes = MAX_STORAGE_BYTES_PER_USER;
  const remainingBytes = Math.max(0, limitBytes - usedBytes);
  const percentUsed = Math.min(100, Math.round((usedBytes / limitBytes) * 100));

  return {
    usedBytes,
    limitBytes,
    remainingBytes,
    percentUsed,
    isFull: usedBytes >= limitBytes,
  };
}
