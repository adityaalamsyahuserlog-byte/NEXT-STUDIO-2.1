import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";
const IV_BYTES = 12;

function getSecretKey(): Buffer {
  const hex = process.env.ENCRYPTION_SECRET_KEY?.trim() ?? "";
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      "ENCRYPTION_SECRET_KEY belum diset atau bukan 64 karakter hex (32 byte).",
    );
  }
  return Buffer.from(hex, "hex");
}

/**
 * Enkripsi API key memakai AES-256-GCM.
 * Format tersimpan: `v1:<iv_hex>:<authTag_hex>:<ciphertext_hex>`
 */
export function encryptApiKey(plaintext: string): string {
  const key = getSecretKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Dekripsi payload hasil `encryptApiKey`.
 * Melempar error jika format tidak valid atau data telah dimodifikasi.
 */
export function decryptApiKey(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error("Format encrypted_key tidak dikenali.");
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = getSecretKey();
  const decipher = createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Buat preview aman untuk ditampilkan di UI (tidak pernah berisi key penuh).
 */
export function maskApiKey(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

/**
 * Bersihkan pesan error agar tidak pernah membocorkan isi API key.
 */
export function sanitizeErrorMessage(raw: string, apiKey?: string): string {
  let clean = raw.replace(/\s+/g, " ").trim();
  if (apiKey && apiKey.length >= 6) {
    clean = clean.split(apiKey).join("[REDACTED]");
  }
  // Redaksi pola key umum (sk-..., AIza..., gsk_...)
  clean = clean.replace(/\b(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{8,}|gsk_[A-Za-z0-9_-]{8,})\b/g, "[REDACTED]");
  return clean.slice(0, 240);
}
