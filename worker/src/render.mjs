import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { toEditlySpec } from "./editly-adapter.mjs";

const execFileAsync = promisify(execFile);

/** Pastikan ffmpeg tersedia di PATH sistem. */
export async function checkFfmpegAvailable() {
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Escape teks untuk filter ffmpeg drawtext agar aman dari karakter khusus. */
function escapeDrawtext(text) {
  return String(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ")
    .slice(0, 120);
}

/**
 * Fallback render langsung via ffmpeg (tanpa memerlukan headless GL/canvas)
 * agar worker tetap bisa menghasilkan file .mp4 sungguhan di server ringan.
 */
async function renderWithFfmpegFallback({ specJson, outPath, width, height, fps }) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-render-"));
  try {
    const segmentPaths = [];
    for (let i = 0; i < specJson.scenes.length; i++) {
      const scene = specJson.scenes[i];
      const duration = Math.min(Math.max(Number(scene.duration) || 4, 1), 30);
      const bg = /^#[0-9A-Fa-f]{6}$/.test(scene.background ?? "")
        ? scene.background.replace("#", "0x")
        : "0x0F172A";
      const segPath = path.join(tempDir, `seg-${i}.mp4`);
      const text = escapeDrawtext(scene.text || `Scene ${i + 1}`);
      const fontSize = Math.max(24, Math.round(width * 0.05));

      const vf = `drawtext=text='${text}':fontcolor=white:fontsize=${fontSize}:x=(w-text_w)/2:y=(h-text_h)/2`;

      try {
        await execFileAsync(
          "ffmpeg",
          [
            "-y",
            "-f",
            "lavfi",
            "-i",
            `color=c=${bg}:s=${width}x${height}:r=${fps}:d=${duration}`,
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            segPath,
          ],
          { timeout: 120_000 },
        );
      } catch {
        // Jika build ffmpeg tidak memiliki libfreetype (drawtext), render frame warna polos
        await execFileAsync(
          "ffmpeg",
          [
            "-y",
            "-f",
            "lavfi",
            "-i",
            `color=c=${bg}:s=${width}x${height}:r=${fps}:d=${duration}`,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            segPath,
          ],
          { timeout: 120_000 },
        );
      }

      segmentPaths.push(segPath);
    }

    const listPath = path.join(tempDir, "list.txt");
    fs.writeFileSync(
      listPath,
      segmentPaths.map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"),
      "utf8",
    );

    await execFileAsync(
      "ffmpeg",
      ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outPath],
      { timeout: 120_000 },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

/**
 * Render JSON edit-spec menjadi file .mp4 sungguhan:
 * 1. Coba pakai Editly (engine utama sesuai CLAUDE.md) jika terpasang.
 * 2. Jika Editly tidak terpasang / gagal init GL, fallback otomatis ke ffmpeg.
 */
export async function renderEditSpecToMp4({ specJson, outPath, jobType = "preview" }) {
  const hasFfmpeg = await checkFfmpegAvailable();
  if (!hasFfmpeg) {
    throw new Error(
      "ffmpeg tidak ditemukan di sistem. Install ffmpeg terlebih dulu (lihat worker/README.md).",
    );
  }

  const { editlySpec, width, height, fps, totalDurationSec } = toEditlySpec(specJson, {
    outPath,
    jobType,
  });

  let engineUsed = "editly";
  try {
    const mod = await import("editly");
    const editly = mod.default ?? mod;
    await editly(editlySpec);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[worker] Editly tidak tersedia / gagal (${msg}). Memakai fallback ffmpeg...`);
    engineUsed = "ffmpeg";
    await renderWithFfmpegFallback({ specJson, outPath, width, height, fps });
  }

  if (!fs.existsSync(outPath)) {
    throw new Error("Render selesai tetapi file .mp4 tidak ditemukan.");
  }

  const stat = fs.statSync(outPath);
  return {
    fileSizeBytes: stat.size,
    durationSec: totalDurationSec,
    engineUsed,
  };
}
