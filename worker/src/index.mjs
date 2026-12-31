import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getRequiredEnv, loadEnvFiles } from "./env.mjs";
import { renderEditSpecToMp4 } from "./render.mjs";
import { uploadRenderedVideo } from "./storage.mjs";

loadEnvFiles();

const POLL_INTERVAL_MS = Math.max(Number(process.env.WORKER_POLL_MS) || 5000, 1000);
const RUN_ONCE = process.argv.includes("--once");
const RETENTION_DAYS = 7;

const supabaseUrl = getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL");
const serviceRoleKey = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

let stopping = false;
process.on("SIGINT", () => {
  console.log("\n[worker] Menerima SIGINT, menghentikan worker setelah job aktif selesai...");
  stopping = true;
});
process.on("SIGTERM", () => {
  console.log("\n[worker] Menerima SIGTERM, menghentikan worker setelah job aktif selesai...");
  stopping = true;
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ambil 1 job berikutnya berdasarkan fair-queue:
 * prioritas tertinggi = akun dengan `daily_usage_at_enqueue` PALING KECIL hari itu,
 * lalu yang paling awal masuk antrian (`created_at ASC`).
 * Klaim atomik supaya tidak bentrok bila ada lebih dari 1 worker berjalan.
 */
async function claimNextFairQueueJob() {
  const { data: candidates, error } = await supabase
    .from("render_jobs")
    .select("*")
    .eq("status", "queued")
    .order("daily_usage_at_enqueue", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(5);

  if (error) {
    console.error("[worker] Gagal membaca antrian render_jobs:", error.message);
    return null;
  }

  for (const job of candidates ?? []) {
    const { data: claimed, error: claimErr } = await supabase
      .from("render_jobs")
      .update({
        status: "processing",
        started_at: new Date().toISOString(),
        error_message: null,
      })
      .eq("id", job.id)
      .eq("status", "queued")
      .select("*");

    if (!claimErr && claimed && claimed.length > 0) {
      return claimed[0];
    }
  }

  return null;
}

async function processJob(job) {
  console.log(`[worker] Memproses job ${job.id} (${job.job_type})...`);
  const tmpFile = path.join(os.tmpdir(), `ns-${job.id}.mp4`);

  try {
    const [{ data: editSpec, error: specErr }, { data: script }] = await Promise.all([
      supabase
        .from("video_edit_specs")
        .select("id, spec_json, style_name")
        .eq("id", job.edit_spec_id)
        .single(),
      supabase
        .from("video_scripts")
        .select("title")
        .eq("id", job.script_id)
        .maybeSingle(),
    ]);

    if (specErr || !editSpec) {
      throw new Error("JSON edit-spec untuk job ini tidak ditemukan.");
    }

    const renderRes = await renderEditSpecToMp4({
      specJson: editSpec.spec_json,
      outPath: tmpFile,
      jobType: job.job_type,
    });

    const objectKey = `${job.user_id}/${job.id}.mp4`;
    const uploadRes = await uploadRenderedVideo({
      supabase,
      filePath: tmpFile,
      objectKey,
    });

    const expiresAt = new Date(
      Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();

    const title = (script?.title || `Video ${editSpec.style_name}`).slice(0, 120);

    const { error: metaErr } = await supabase.from("rendered_videos").insert({
      user_id: job.user_id,
      script_id: job.script_id,
      render_job_id: job.id,
      title,
      r2_file_key: objectKey,
      file_size_bytes: renderRes.fileSizeBytes,
      duration_sec: renderRes.durationSec,
      approval_status: "pending_review",
      expires_at: expiresAt,
    });

    if (metaErr) {
      throw new Error(`Gagal menyimpan metadata rendered_videos: ${metaErr.message}`);
    }

    await supabase
      .from("render_jobs")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        error_message: null,
      })
      .eq("id", job.id);

    console.log(
      `[worker] Job ${job.id} SELESAI (${renderRes.engineUsed}, ${(renderRes.fileSizeBytes / 1024).toFixed(1)} KB, ${uploadRes.provider}).`,
    );
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error(`[worker] Job ${job.id} GAGAL:`, msg);

    await supabase
      .from("render_jobs")
      .update({
        status: "failed",
        error_message: msg,
        completed_at: new Date().toISOString(),
      })
      .eq("id", job.id);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.rmSync(tmpFile, { force: true });
    }
  }
}

async function main() {
  console.log("[worker] Next Studio Render Worker aktif.");
  console.log(`[worker] Polling interval: ${POLL_INTERVAL_MS}ms | Mode: ${RUN_ONCE ? "once" : "daemon"}`);

  do {
    const job = await claimNextFairQueueJob();
    if (job) {
      await processJob(job);
    } else if (!RUN_ONCE) {
      await sleep(POLL_INTERVAL_MS);
    }
  } while (!stopping && !RUN_ONCE);

  console.log("[worker] Worker berhenti dengan aman.");
}

main().catch((err) => {
  console.error("[worker] Fatal error:", err);
  process.exit(1);
});
