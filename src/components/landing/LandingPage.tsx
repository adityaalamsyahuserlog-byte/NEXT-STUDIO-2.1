"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { OrbitalPlanetCanvas } from "./OrbitalPlanetCanvas";
import "./landing.css";

interface Props {
  isLoggedIn: boolean;
}

const FEATURES = [
  {
    title: "Riset Tren & Naskah AI",
    desc: "Tarik topik ramai langsung dari Google Trends atau tulis manual, lengkap dengan auto-save draft, estimasi durasi, dan riwayat versi.",
    icon: "workflow",
  },
  {
    title: "Checkpoint 1 & 2",
    desc: "Review dan setujui naskah sebelum diproses lebih jauh, lalu cek ulang hasil akhir sebelum masuk tahap download.",
    icon: "shield",
  },
  {
    title: "BYOK Multi-Key (Maks 10)",
    desc: "Gunakan API key LLM milikmu sendiri (Gemini, OpenAI, Anthropic, Groq, OpenRouter). Dienkripsi AES-256-GCM dengan auto-rotate saat limit.",
    icon: "bolt",
  },
  {
    title: "JSON Edit-Spec + Zod",
    desc: "AI tidak pernah menulis kode yang dieksekusi. AI hanya mengisi data JSON yang divalidasi ketat dengan Zod (maks 3x percobaan retry).",
    icon: "analytics",
  },
  {
    title: "Gaya Bawaan & Custom",
    desc: "Pilih preset Stickman, Blocky, Whiteboard, atau Kinetic Text — atau tambahkan gaya custom privat dengan aset SVG tersanitasi.",
    icon: "globe",
  },
  {
    title: "Fair-Queue & Kuota Aman",
    desc: "Antrian render memprioritaskan akun yang hari itu paling sedikit generate, dengan estimasi waktu tersisa yang dihitung ulang otomatis.",
    icon: "users",
  },
] as const;

const BAR_HEIGHTS = [42, 68, 56, 84, 72, 92, 64];

const PIPELINE_ROWS = [
  { label: "Riset & Naskah AI", width: "96%" },
  { label: "Validasi Zod Spec", width: "88%" },
  { label: "Caption & Hashtag", width: "74%" },
  { label: "Fair-Queue Render", width: "62%" },
];

const SPECS = [
  { value: "10 Key", label: "BYOK per akun + auto-rotate" },
  { value: "2 Tahap", label: "Checkpoint approval aman" },
  { value: "500 MB", label: "Kuota penyimpanan sementara" },
  { value: "7 Hari", label: "Retensi otomatis sebelum hapus" },
];

function FeatureIcon({ name }: { name: (typeof FEATURES)[number]["icon"] }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "workflow":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="6" height="6" rx="1.5" />
          <rect x="15" y="15" width="6" height="6" rx="1.5" />
          <path d="M6 9v3a3 3 0 0 0 3 3h3" />
        </svg>
      );
    case "analytics":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="M8 16v-4" />
          <path d="M13 16V8" />
          <path d="M18 16v-7" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "bolt":
      return (
        <svg {...common}>
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
        </svg>
      );
    case "globe":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z" />
        </svg>
      );
  }
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

const delay = (ms: number) => ({ "--rd": `${ms}ms` }) as CSSProperties;

export function LandingPage({ isLoggedIn }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const year = 2026;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      targets.forEach((el) => el.classList.add("in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -6% 0px" },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="ns-landing">
      <OrbitalPlanetCanvas />

      <div className="ns-page" id="top">
        {/* SECTION 1 · HERO */}
        <header className="ns-hero">
          <nav className="ns-nav">
            <Link href="/" className="ns-brand">
              <span className="ns-brand-mark">▲</span>
              NEXT STUDIO
            </Link>

            <div className="ns-nav-links">
              <a href="#fitur">Fitur</a>
              <a href="#alur">Alur Kerja</a>
              <a href="#mulai">Akses</a>
            </div>

            <Link href={isLoggedIn ? "/dashboard" : "/login"} className="ns-btn ns-btn-ghost">
              {isLoggedIn ? "Buka Dashboard" : "Masuk"}
            </Link>
          </nav>

          <div className="ns-hero-inner">
            <h1 className="ns-hero-title" data-reveal style={delay(60)}>
              Buat Video AI,
              <br />
              Lebih <em>Cepat</em>
            </h1>

            <p className="ns-hero-sub" data-reveal style={delay(180)}>
              Riset tren, susun naskah dengan AI, validasi JSON edit-spec, buat caption, hingga
              kelola antrian render — semuanya dalam satu alur kerja rapi memakai API key LLM
              milikmu sendiri.
            </p>

            <div className="ns-hero-actions" data-reveal style={delay(300)}>
              <Link
                href={isLoggedIn ? "/dashboard" : "/register"}
                className="ns-btn ns-btn-primary"
              >
                {isLoggedIn ? "Buka Dashboard" : "Daftar dengan Kode Aktivasi"}
                <ArrowIcon />
              </Link>
              <a href="#alur" className="ns-btn ns-btn-outline">
                Lihat Alur Kerja
              </a>
            </div>
          </div>

          <div className="ns-logos" data-reveal style={delay(420)}>
            <p className="ns-logos-label">Mendukung API Key BYOK dari</p>
            <div className="ns-logos-row">
              {["Gemini", "OpenAI", "Anthropic", "Groq", "OpenRouter", "Custom HTTPS"].map((p) => (
                <span key={p} className="ns-logo">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* SECTION 2 · FEATURES */}
        <section className="ns-section" id="fitur">
          <div className="ns-section-head">
            <span className="ns-eyebrow" data-reveal>
              Semua dalam satu alur
            </span>
            <h2 data-reveal style={delay(80)}>
              Satu studio untuk merakit konten video AI dari nol
            </h2>
            <p data-reveal style={delay(160)}>
              Model jual putus tanpa biaya langganan bulanan. Kamu mengendalikan API key sendiri,
              menyetujui tiap tahap penting, dan menjaga keamanan aset dari awal sampai akhir.
            </p>
          </div>

          <div className="ns-feature-grid">
            {FEATURES.map((feat, idx) => (
              <article key={feat.title} className="ns-card" data-reveal style={delay(idx * 90)}>
                <div className="ns-card-icon">
                  <FeatureIcon name={feat.icon} />
                </div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 3 · SHOWCASE + SPECS */}
        <section className="ns-section" id="alur">
          <div className="ns-showcase-grid">
            <div className="ns-showcase-copy">
              <span className="ns-eyebrow" data-reveal>
                Terstruktur &amp; aman
              </span>
              <h2 data-reveal style={delay(90)}>
                Pantau seluruh tahap produksi secara nyata
              </h2>
              <p data-reveal style={delay(180)}>
                Dari ide trending hingga JSON edit-spec tervalidasi Zod dan antrian fair-queue.
                Setiap langkah bisa direview, diedit, dan dikembalikan ke versi sebelumnya kapan
                saja.
              </p>
              <Link
                href={isLoggedIn ? "/scripts" : "/register"}
                className="ns-btn ns-btn-primary"
                data-reveal
                style={delay(270)}
              >
                {isLoggedIn ? "Mulai Buat Naskah" : "Aktifkan Akun"}
                <ArrowIcon />
              </Link>
            </div>

            <div className="ns-dashboard" data-reveal style={delay(160)}>
              <div className="ns-dash-top">
                <span>Alur Produksi · Next Studio</span>
                <span className="ns-dash-live">
                  <span className="ns-dash-dot" />
                  Live
                </span>
              </div>

              <div className="ns-dash-bars">
                {BAR_HEIGHTS.map((h, i) => (
                  <div
                    key={i}
                    className="ns-dash-bar"
                    style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                  />
                ))}
              </div>

              <div className="ns-dash-rows">
                {PIPELINE_ROWS.map((row) => (
                  <div key={row.label} className="ns-dash-row">
                    <span>{row.label}</span>
                    <div className="ns-dash-track">
                      <div className="ns-dash-fill" style={{ width: row.width }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="ns-stats">
            {SPECS.map((spec, idx) => (
              <div key={spec.label} className="ns-stat" data-reveal style={delay(idx * 80)}>
                <div className="ns-stat-value">{spec.value}</div>
                <div className="ns-stat-label">{spec.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 4 · CTA + FOOTER */}
        <section className="ns-section" id="mulai">
          <div className="ns-cta-card">
            <span className="ns-eyebrow" data-reveal style={delay(60)}>
              Siap digunakan
            </span>
            <h2 data-reveal style={delay(140)}>
              Wujudkan video AI pertamamu hari ini
            </h2>
            <p data-reveal style={delay(220)}>
              Daftar mandiri memakai kode aktivasi unik. Tanpa kartu kredit, tanpa langganan
              bulanan — cukup hubungkan API key LLM milikmu sendiri.
            </p>
            <div className="ns-hero-actions" data-reveal style={delay(300)}>
              <Link
                href={isLoggedIn ? "/dashboard" : "/register"}
                className="ns-btn ns-btn-primary"
              >
                {isLoggedIn ? "Ke Dashboard" : "Daftar Sekarang"}
                <ArrowIcon />
              </Link>
              <Link href="/login" className="ns-btn ns-btn-outline">
                Sudah Punya Akun
              </Link>
            </div>
          </div>

          <footer className="ns-footer">
            <div className="ns-footer-brand">
              <div className="ns-brand">
                <span className="ns-brand-mark">▲</span>
                NEXT STUDIO
              </div>
              <p>Alat produksi video AI satu alur dengan sistem BYOK dan keamanan berlapis.</p>
            </div>

            <div className="ns-footer-cols">
              <div>
                <h4>Fitur</h4>
                <ul>
                  <li>
                    <a href="#fitur">Riset Tren &amp; Naskah</a>
                  </li>
                  <li>
                    <a href="#alur">JSON Edit-Spec</a>
                  </li>
                  <li>
                    <a href="#alur">Fair-Queue Render</a>
                  </li>
                </ul>
              </div>
              <div>
                <h4>Akun</h4>
                <ul>
                  <li>
                    <Link href="/register">Aktivasi Akun</Link>
                  </li>
                  <li>
                    <Link href="/login">Masuk</Link>
                  </li>
                  <li>
                    <Link href="/dashboard">Dashboard</Link>
                  </li>
                </ul>
              </div>
            </div>
          </footer>

          <p className="ns-copyright">© {year} Next Studio — AI Video Generator Workspace.</p>
        </section>
      </div>
    </div>
  );
}
