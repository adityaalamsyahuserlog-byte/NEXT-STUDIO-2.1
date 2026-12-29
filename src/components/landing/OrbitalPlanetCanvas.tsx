"use client";

import { useEffect, useRef } from "react";

interface Stop {
  p: number;
  v: number;
}

const STOPS_X: Stop[] = [
  { p: 0, v: 0 },
  { p: 0.32, v: -0.3 },
  { p: 0.64, v: 0.3 },
  { p: 1, v: 0 },
];
const STOPS_Y: Stop[] = [
  { p: 0, v: 0.62 },
  { p: 0.32, v: 0.08 },
  { p: 0.64, v: 0.05 },
  { p: 1, v: 0.04 },
];
const STOPS_S: Stop[] = [
  { p: 0, v: 1.48 },
  { p: 0.32, v: 0.72 },
  { p: 0.64, v: 0.66 },
  { p: 1, v: 0.8 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function sample(stops: Stop[], p: number): number {
  if (p <= stops[0].p) return stops[0].v;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b.p) {
      const t = (p - a.p) / (b.p - a.p);
      const s = t * t * (3 - 2 * t);
      return lerp(a.v, b.v, s);
    }
  }
  return stops[stops.length - 1].v;
}

/**
 * Latar belakang orbit & planet prosedural murni (tanpa aset .glb/.png eksternal).
 * Menjaga estetika deep-space + halo biru + bintang + radar ping emas + koreografi scroll
 * sesuai sistem desain docs/DESIGN-LANDING.md.
 */
export function OrbitalPlanetCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Bintang twinkling deterministik ringan
    const stars = Array.from({ length: 240 }, (_, i) => ({
      x: ((i * 7919) % 1000) / 1000,
      y: ((i * 3571) % 1000) / 1000,
      size: 0.6 + ((i * 17) % 14) / 10,
      seed: i * 1.7,
      bright: 0.35 + ((i * 29) % 65) / 100,
    }));

    // Node radar-ping emas di permukaan bola
    const markers = Array.from({ length: 18 }, (_, i) => ({
      lat: (((i * 53) % 120) - 60) * (Math.PI / 180),
      lon: ((i * 137.5) % 360) * (Math.PI / 180),
      seed: (i * 0.37) % 1,
    }));

    let rafId = 0;
    let last = performance.now();
    let spin = 0;
    let curP = 0;
    let curX = STOPS_X[0].v;
    let curY = STOPS_Y[0].v;
    let curS = STOPS_S[0].v;
    const startTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const elapsed = (now - startTime) / 1000;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pTarget = reducedMotion ? 0 : clamp(window.scrollY / maxScroll, 0, 1);
      curP += (pTarget - curP) * Math.min(1, dt * 4.5);

      const sideScale = clamp(width / 1200, 0.45, 1);
      const tx = sample(STOPS_X, curP) * sideScale;
      const ty = sample(STOPS_Y, curP);
      const ts = sample(STOPS_S, curP);
      const k = Math.min(1, dt * 3.2);
      curX += (tx - curX) * k;
      curY += (ty - curY) * k;
      curS += (ts - curS) * k;

      const entryProgress = reducedMotion ? 1 : clamp(elapsed / 1.8, 0, 1);
      const entryOffset = (1 - Math.pow(1 - entryProgress, 3)) * 0;
      const entryLift = reducedMotion ? 0 : (1 - Math.pow(1 - entryProgress, 3)) * height * 0.28;

      if (!reducedMotion) spin += dt * 0.12;
      const totalRot = spin + curP * Math.PI * 1.4;

      // 1. Deep-space background
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.4,
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85,
      );
      bgGrad.addColorStop(0, "#08122f");
      bgGrad.addColorStop(0.55, "#040817");
      bgGrad.addColorStop(1, "#02040a");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle cobalt/mint corner glow
      const glowCorner = ctx.createRadialGradient(width * 0.85, height * 0.12, 0, width * 0.85, height * 0.12, width * 0.5);
      glowCorner.addColorStop(0, "rgba(58, 108, 255, 0.14)");
      glowCorner.addColorStop(1, "rgba(58, 108, 255, 0)");
      ctx.fillStyle = glowCorner;
      ctx.fillRect(0, 0, width, height);

      const glowMint = ctx.createRadialGradient(width * 0.15, height * 0.85, 0, width * 0.15, height * 0.85, width * 0.45);
      glowMint.addColorStop(0, "rgba(93, 240, 168, 0.08)");
      glowMint.addColorStop(1, "rgba(93, 240, 168, 0)");
      ctx.fillStyle = glowMint;
      ctx.fillRect(0, 0, width, height);

      // 2. Twinkling stars
      for (const s of stars) {
        const tw = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(elapsed * 1.1 + s.seed);
        ctx.fillStyle = `rgba(207, 224, 255, ${s.bright * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Planet center & radius
      const cx = width * (0.5 + curX);
      const cy = height * (0.52 + curY) + entryLift + entryOffset;
      const baseR = Math.min(width, height) * 0.34;
      const r = baseR * curS;

      // Atmosphere halo glow
      const halo = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.65);
      halo.addColorStop(0, "rgba(58, 108, 255, 0.42)");
      halo.addColorStop(0.35, "rgba(93, 240, 168, 0.16)");
      halo.addColorStop(0.65, "rgba(58, 108, 255, 0.06)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Planet core sphere (day/night gradient)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      const sphereGrad = ctx.createRadialGradient(
        cx - r * 0.38,
        cy - r * 0.32,
        r * 0.08,
        cx,
        cy,
        r * 1.1,
      );
      sphereGrad.addColorStop(0, "#1d3d8c");
      sphereGrad.addColorStop(0.45, "#0b1a44");
      sphereGrad.addColorStop(0.85, "#04091a");
      sphereGrad.addColorStop(1, "#02050f");
      ctx.fillStyle = sphereGrad;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Rotating latitude / longitude energy arcs
      ctx.strokeStyle = "rgba(193, 250, 255, 0.11)";
      ctx.lineWidth = 1;
      for (let lat = -60; lat <= 60; lat += 24) {
        const ly = cy + r * Math.sin((lat * Math.PI) / 180);
        const rx = r * Math.cos((lat * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(cx, ly, rx, rx * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const angle = totalRot + (i * Math.PI) / 4;
        const rx = Math.abs(Math.cos(angle)) * r;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft cyan rim glow inside sphere
      const rim = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
      rim.addColorStop(0, "rgba(193, 250, 255, 0)");
      rim.addColorStop(0.86, "rgba(93, 240, 168, 0.12)");
      rim.addColorStop(1, "rgba(193, 250, 255, 0.55)");
      ctx.fillStyle = rim;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      // Golden radar-ping land markers
      for (const m of markers) {
        const lon = m.lon + totalRot;
        const z = Math.cos(m.lat) * Math.cos(lon);
        if (z <= 0.15) continue;
        const px = cx + r * Math.cos(m.lat) * Math.sin(lon);
        const py = cy + r * Math.sin(m.lat);
        const fade = clamp((z - 0.15) / 0.45, 0, 1);

        ctx.fillStyle = `rgba(255, 210, 122, ${fade * 0.9})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();

        if (!reducedMotion) {
          const ph = (elapsed * 0.45 + m.seed) % 1;
          ctx.strokeStyle = `rgba(255, 210, 122, ${(1 - ph) * fade * 0.7})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 3 + ph * 16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();

      // Thin orbital accent ring
      ctx.strokeStyle = "rgba(93, 240, 168, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.18, r * 0.28, -0.18, 0, Math.PI * 2);
      ctx.stroke();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    window.addEventListener("resize", resize);
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ns-canvas" aria-hidden="true" />;
}
