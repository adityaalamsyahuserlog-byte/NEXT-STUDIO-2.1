export function buildScriptPrompt(params: {
  mode: "generate" | "refine";
  keywordInput?: string;
  currentContent?: string;
  targetDurationSec: number;
}): { system: string; user: string } {
  const approxWords = Math.round((params.targetDurationSec / 60) * 140);

  const system = [
    "Kamu adalah penulis naskah video pendek (Shorts/Reels/TikTok/YouTube) yang tajam, natural, dan mudah dinarasikan.",
    "Tulis hanya isi narasi siap baca (tanpa markdown berlebihan, tanpa instruksi teknis kamera, tanpa catatan pembuka/penutup).",
    "Gunakan bahasa Indonesia yang mengalir, hook kuat di kalimat pertama, isi padat, dan penutup/CTA singkat.",
    `Target durasi sekitar ${params.targetDurationSec} detik (±${approxWords} kata).`,
  ].join(" ");

  if (params.mode === "refine" && params.currentContent?.trim()) {
    return {
      system,
      user: [
        "Sempurnakan naskah berikut agar lebih menarik, jelas, dan pas untuk durasi target.",
        params.keywordInput?.trim() ? `Topik/kata kunci: ${params.keywordInput.trim()}` : "",
        "",
        "Naskah awal:",
        params.currentContent.trim(),
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  return {
    system,
    user: `Buatkan naskah narasi video berdasarkan topik/kata kunci berikut:\n${params.keywordInput?.trim() || "Tips produktivitas harian"}`,
  };
}
