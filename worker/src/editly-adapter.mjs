const RESOLUTION_MAP = {
  "1080x1920": { width: 1080, height: 1920 },
  "1920x1080": { width: 1920, height: 1080 },
  "1080x1080": { width: 1080, height: 1080 },
};

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function safeHex(input, fallback = "#111827") {
  return typeof input === "string" && HEX_COLOR_RE.test(input) ? input : fallback;
}

/**
 * Konversi JSON edit-spec (hasil validasi Zod dari aplikasi utama)
 * menjadi objek konfigurasi murni Editly.
 * TIDAK ada eksekusi kode JS dari LLM — hanya data JSON aman.
 */
export function toEditlySpec(specJson, { outPath, jobType = "preview" }) {
  if (!specJson || !Array.isArray(specJson.scenes) || specJson.scenes.length === 0) {
    throw new Error("JSON edit-spec tidak memiliki daftar scenes yang valid.");
  }

  const baseRes = RESOLUTION_MAP[specJson.resolution] ?? RESOLUTION_MAP["1080x1920"];
  // Mode preview dirender setengah resolusi & 24fps agar cepat & hemat CPU
  const scale = jobType === "preview" ? 0.5 : 1;
  const width = Math.max(320, Math.round(baseRes.width * scale));
  const height = Math.max(320, Math.round(baseRes.height * scale));
  const fps = jobType === "preview" ? 24 : Math.min(Math.max(Number(specJson.fps) || 30, 24), 60);

  const transitionName =
    typeof specJson.transition === "string" ? specJson.transition : "fade";

  const clips = specJson.scenes.map((scene) => {
    const duration = Math.min(Math.max(Number(scene.duration) || 4, 1), 30);
    const bgColor = safeHex(scene.background, "#0F172A");
    const accentColor = safeHex(scene.accentColor, "#5DF0A8");
    const text = String(scene.text ?? "").trim().slice(0, 200) || "Next Studio";

    return {
      duration,
      transition: { name: transitionName, duration: Math.min(0.5, duration * 0.25) },
      layers: [
        { type: "fill-color", color: bgColor },
        {
          type: "title",
          position: "center",
          text,
          textColor: "#FFFFFF",
        },
        {
          type: "fill-color",
          color: accentColor,
          height: 0.012,
        },
      ],
    };
  });

  const totalDurationSec = Math.max(
    1,
    Math.round(clips.reduce((sum, clip) => sum + clip.duration, 0)),
  );

  return {
    editlySpec: {
      outPath,
      width,
      height,
      fps,
      fast: jobType === "preview",
      clips,
    },
    width,
    height,
    fps,
    totalDurationSec,
  };
}
