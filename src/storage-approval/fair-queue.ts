import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAppSettings } from "./settings";

export type RenderJobStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export interface RenderJobRow {
  id: string;
  user_id: string;
  script_id: string;
  edit_spec_id: string;
  caption_id: string | null;
  job_type: "preview" | "final";
  status: RenderJobStatus;
  daily_usage_at_enqueue: number;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface RenderJobPublic {
  id: string;
  script_id: string;
  edit_spec_id: string;
  caption_id: string | null;
  job_type: "preview" | "final";
  status: RenderJobStatus;
  error_message: string | null;
  created_at: string;
  /**
   * Estimasi waktu tersisa (detik) dihitung ulang secara dinamis:
   * (jumlah job di depan dalam fair-queue) × rata-rata waktu proses.
   * Sesuai CLAUDE.md: UI TIDAK menampilkan nomor antrian statis.
   */
  estimated_wait_seconds: number | null;
}

/**
 * Hitung estimasi waktu tersisa (detik) untuk sebuah job berdasarkan fair-queue:
 * prioritas lebih tinggi = `daily_usage_at_enqueue` lebih kecil; jika sama, yang masuk lebih dulu.
 */
export async function attachEstimatedWait(
  jobs: RenderJobRow[],
): Promise<RenderJobPublic[]> {
  const settings = await getAppSettings();
  const avgSec = settings.avgRenderSeconds;

  const activeQueued = jobs.some((j) => j.status === "queued" || j.status === "processing");
  let queuedRows: Array<{ id: string; daily_usage_at_enqueue: number; created_at: string; status: string }> = [];

  if (activeQueued) {
    const { data } = await getSupabaseAdmin()
      .from("render_jobs")
      .select("id, daily_usage_at_enqueue, created_at, status")
      .in("status", ["queued", "processing"])
      .order("daily_usage_at_enqueue", { ascending: true })
      .order("created_at", { ascending: true });
    queuedRows = data ?? [];
  }

  return jobs.map((job) => {
    let estimatedWait: number | null = null;
    if (job.status === "processing") {
      estimatedWait = avgSec;
    } else if (job.status === "queued") {
      const ahead = queuedRows.filter((other) => {
        if (other.id === job.id) return false;
        if (other.status === "processing") return true;
        if (other.daily_usage_at_enqueue < job.daily_usage_at_enqueue) return true;
        if (
          other.daily_usage_at_enqueue === job.daily_usage_at_enqueue &&
          other.created_at < job.created_at
        ) {
          return true;
        }
        return false;
      }).length;
      estimatedWait = (ahead + 1) * avgSec;
    }

    return {
      id: job.id,
      script_id: job.script_id,
      edit_spec_id: job.edit_spec_id,
      caption_id: job.caption_id,
      job_type: job.job_type,
      status: job.status,
      error_message: job.error_message,
      created_at: job.created_at,
      estimated_wait_seconds: estimatedWait,
    };
  });
}
