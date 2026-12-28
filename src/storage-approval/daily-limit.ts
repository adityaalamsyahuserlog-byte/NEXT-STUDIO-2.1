import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAppSettings } from "./settings";

export interface DailyLimitStatus {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  resetAtIso: string;
}

function getUtcDayBounds() {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const nextReset = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { startIso: start.toISOString(), resetAtIso: nextReset.toISOString() };
}

/**
 * Hitung penggunaan generate video hari ini (UTC) untuk satu user dan bandingkan
 * terhadap `max_video_per_day` yang tersimpan di tabel `app_settings`.
 */
export async function checkDailyLimit(userId: string): Promise<DailyLimitStatus> {
  const settings = await getAppSettings();
  const { startIso, resetAtIso } = getUtcDayBounds();

  const { count, error } = await getSupabaseAdmin()
    .from("render_jobs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .neq("status", "cancelled")
    .gte("created_at", startIso);

  const used = error ? 0 : (count ?? 0);
  const limit = settings.maxVideoPerDay;
  const remaining = Math.max(0, limit - used);

  return {
    allowed: used < limit,
    used,
    limit,
    remaining,
    resetAtIso,
  };
}
