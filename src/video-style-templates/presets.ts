import type { BuiltInVideoStyle } from "./schemas";

/**
 * Daftar preset gaya video bawaan yang dikelola admin.
 * Hanya berupa DATA (palet, tipe scene, transisi, panduan prompt) —
 * bukan kode JavaScript yang dieksekusi.
 */
export const BUILT_IN_VIDEO_STYLES: BuiltInVideoStyle[] = [
  {
    id: "stickman",
    name: "Stickman Explainer",
    description: "Animasi figur stickman sederhana, kontras tinggi, cocok untuk edukasi & storytelling cepat.",
    config: {
      palette: {
        background: "#111827",
        primary: "#F9FAFB",
        accent: "#38BDF8",
        text: "#FFFFFF",
      },
      sceneTypes: ["stickman_talk", "stickman_walk", "stickman_point", "stickman_think"],
      transition: "fade",
      guidance:
        "Pecah narasi menjadi adegan pendek (3–8 detik) yang menggambarkan aksi karakter stickman. Gunakan kalimat layar yang sangat ringkas (maks 12 kata per scene).",
    },
  },
  {
    id: "blocky",
    name: "Blocky / Game Style",
    description: "Gaya visual kotak-kotak cerah ala game sandbox untuk konten fun, tips, dan storytelling ringan.",
    config: {
      palette: {
        background: "#0F172A",
        primary: "#22C55E",
        accent: "#FACC15",
        text: "#F8FAFC",
      },
      sceneTypes: ["blocky_intro", "blocky_action", "blocky_stat", "blocky_outro"],
      transition: "directionalleft",
      guidance:
        "Buat ritme scene energik dan cepat (3–6 detik). Sorot angka atau fakta penting di scene blocky_stat.",
    },
  },
  {
    id: "whiteboard",
    name: "Whiteboard Animation",
    description: "Tampilan papan tulis bersih dengan coretan ide bertahap — cocok untuk tutorial & bisnis.",
    config: {
      palette: {
        background: "#F8FAFC",
        primary: "#0F172A",
        accent: "#4F46E5",
        text: "#1E293B",
      },
      sceneTypes: ["wb_title", "wb_diagram", "wb_bullet", "wb_summary"],
      transition: "fade",
      guidance:
        "Susun urutan seperti penjelasan guru di papan tulis: judul → poin/diagram → rangkuman. Teks tetap singkat dan jelas dibaca.",
    },
  },
  {
    id: "kinetic_text",
    name: "Kinetic Typography",
    description: "Fokus pada teks dinamis berani di atas latar gelap minimalis — cepat dirender & tajam.",
    config: {
      palette: {
        background: "#09090B",
        primary: "#5DF0A8",
        accent: "#A78BFA",
        text: "#FAFAFA",
      },
      sceneTypes: ["text_hook", "text_emphasis", "text_quote", "text_cta"],
      transition: "directionalup",
      guidance:
        "Scene pembuka wajib memakai text_hook yang kuat. Jaga teks tiap scene pendek agar nyaman dibaca dalam 2–5 detik.",
    },
  },
];

export function findBuiltInStyle(id: string): BuiltInVideoStyle | undefined {
  return BUILT_IN_VIDEO_STYLES.find((s) => s.id === id);
}
