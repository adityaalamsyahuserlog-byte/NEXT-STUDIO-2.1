import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  SCRIPT_PUBLIC_COLUMNS,
  type VideoScriptRow,
  type VideoScriptVersionRow,
} from "./schemas";

export async function listUserScripts(userId: string): Promise<{
  scripts: VideoScriptRow[];
  error: string | null;
}> {
  const { data, error } = await getSupabaseAdmin()
    .from("video_scripts")
    .select(SCRIPT_PUBLIC_COLUMNS)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) return { scripts: [], error: error.message };
  return { scripts: (data ?? []) as VideoScriptRow[], error: null };
}

export async function getUserScriptWithVersions(
  userId: string,
  scriptId: string,
): Promise<{
  script: VideoScriptRow | null;
  versions: VideoScriptVersionRow[];
  error: string | null;
}> {
  const db = getSupabaseAdmin();
  const { data: script, error: scriptErr } = await db
    .from("video_scripts")
    .select(SCRIPT_PUBLIC_COLUMNS)
    .eq("id", scriptId)
    .eq("user_id", userId)
    .maybeSingle();

  if (scriptErr) return { script: null, versions: [], error: scriptErr.message };
  if (!script) return { script: null, versions: [], error: null };

  const { data: versions, error: verErr } = await db
    .from("video_script_versions")
    .select("id, script_id, version_number, content, source, provider, model, created_at")
    .eq("script_id", scriptId)
    .order("version_number", { ascending: false })
    .limit(30);

  if (verErr) {
    return {
      script: script as VideoScriptRow,
      versions: [],
      error: verErr.message,
    };
  }

  return {
    script: script as VideoScriptRow,
    versions: (versions ?? []) as VideoScriptVersionRow[],
    error: null,
  };
}
