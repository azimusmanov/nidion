"use client";

// A ❤️ that drifts around in the water on the end screen. Tapping it opens the
// secret keypad + love letter. It's portaled to <body> with a z-index above every
// other layer, so nothing covers it or steals its taps.

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const SIZE = 56; // tap target (px); the emoji itself is a bit smaller
const PAD = 10; // keep this far from every edge

export default function HeartKey({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = calm ? 0.25 : 1;
    // random phases so it doesn't start in the same place every time
    const ph = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
    let raf = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const t = ((now - start) / 1000) * speed;
      const W = window.innerWidth;
      const H = window.innerHeight;
      // the water band, read from the scene (falls back to the bottom 40%)
      const css = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--water-top"));
      const waterTop = Number.isFinite(css) && css > 0 ? css : H * 0.6;
      const minX = PAD, maxX = W - SIZE - PAD;
      const minY = Math.min(Math.max(waterTop + PAD, PAD), H - SIZE - PAD);
      const maxY = H - SIZE - PAD;
      // two slow sine waves per axis = a smooth, wandering path that never repeats quickly
      const u = 0.5 + 0.32 * Math.sin(t * 0.23 + ph[0]) + 0.18 * Math.sin(t * 0.57 + ph[1]);
      const v = 0.5 + 0.3 * Math.sin(t * 0.31 + ph[2]) + 0.2 * Math.sin(t * 0.83 + ph[3]);
      const x = minX + (maxX - minX) * Math.min(1, Math.max(0, u));
      const y = minY + (maxY - minY) * Math.min(1, Math.max(0, v));
      const tilt = Math.sin(t * 1.1 + ph[0]) * 8;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return createPortal(
    <button ref={ref} className="heart-key" onClick={onOpen} aria-label="A floating heart. Something is hidden here.">
      <span aria-hidden>❤️</span>
    </button>,
    document.body,
  );
}
