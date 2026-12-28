// Moderasi kata kunci dasar sebelum mengirim prompt ke LLM atau menyetujui naskah.
// Sengaja ringkas dan transparan; bisa diperluas di masa depan.

const BLOCKED_TERMS = [
  "bunuh diri",
  "cara membuat bom",
  "merakit bom",
  "judi online",
  "pornografi anak",
  "csam",
  "malware",
  "ransomware",
  "phishing tutorial",
];

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

export function checkBasicModeration(text: string): ModerationResult {
  const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!normalized) return { allowed: true };

  for (const term of BLOCKED_TERMS) {
    if (normalized.includes(term)) {
      return {
        allowed: false,
        reason: `Teks mengandung topik yang tidak diizinkan ("${term}"). Ubah kata kunci atau naskah terlebih dulu.`,
      };
    }
  }
  return { allowed: true };
}
