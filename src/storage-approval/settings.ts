import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface AppSettings {
  maxVideoPerDay: number;
  avgRenderSeconds: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  maxVideoPerDay: 10,
  avgRenderSeconds: 45,
};

/**
 * Ambil pengaturan limit harian & estimasi waktu render dari tabel `app_settings`.
 * Admin dapat mengubah nilai ini kapan saja tanpa deploy ulang.
 */
export async function getAppSettings(): Promise<AppSettings> {
  const { data, error } = await getSupabaseAdmin()
    .from("app_settings")
    .select("key, value_int")
    .in("key", ["max_video_per_day", "avg_render_seconds"]);

  if (error || !data) return DEFAULT_SETTINGS;

  const map = new Map<string, number>();
  for (const row of data) {
    map.set(row.key, Number(row.value_int));
  }

  return {
    maxVideoPerDay: map.get("max_video_per_day") ?? DEFAULT_SETTINGS.maxVideoPerDay,
    avgRenderSeconds: map.get("avg_render_seconds") ?? DEFAULT_SETTINGS.avgRenderSeconds,
  };
}
