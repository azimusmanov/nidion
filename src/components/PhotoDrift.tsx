"use client";

// Pixel-art photo sprites of Nidhi (and Azim + Nidhi) that drift in and out of the
// end-screen background. They only appear where nothing is drawn on top (panels,
// HUD, buttons), sit behind all content, and never take clicks.
// Sprites are made from his photos by scripts/sprite.swift (see public/sprites).

import { useEffect, useRef } from "react";

const SPRITES = [
  { src: "/sprites/n01.webp", w: 125, h: 202 },
  { src: "/sprites/n02.webp", w: 115, h: 133 },
  { src: "/sprites/n04.webp", w: 121, h: 139 },
  { src: "/sprites/n05.webp", w: 120, h: 139 },
  { src: "/sprites/n06.webp", w: 120, h: 139 },
  { src: "/sprites/n07.webp", w: 120, h: 139 },
  { src: "/sprites/n08.webp", w: 51, h: 105 },
  { src: "/sprites/n09.webp", w: 120, h: 139 },
  { src: "/sprites/n10.webp", w: 120, h: 123 },
  { src: "/sprites/n11.webp", w: 120, h: 139 },
  { src: "/sprites/n12.webp", w: 120, h: 109 },
  { src: "/sprites/n13.webp", w: 120, h: 139 },
  { src: "/sprites/n14.webp", w: 120, h: 139 },
  { src: "/sprites/n15.webp", w: 120, h: 139 },
  { src: "/sprites/n16.webp", w: 125, h: 202 },
  { src: "/sprites/n17.webp", w: 191, h: 206 },
];

/** UI that the photos must not sit under (so they're always in open space). */
const UI = ".panel, .done-head, .done-actions, .hud, .dev-tools, .dev-btn, .standings, .btn";

export default function PhotoDrift() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = layer.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shown = new Set<string>();
    let alive = true;
    let timer = 0;

    const free = (x: number, y: number, w: number, h: number) => {
      const pts: [number, number][] = [
        [x + w / 2, y + h / 2], [x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4],
        [x + w / 2, y + 4], [x + w / 2, y + h - 4],
      ];
      return pts.every(([px, py]) => !document.elementsFromPoint(px, py).some((el) => el.closest(UI)));
    };

    const spawn = () => {
      if (!alive) return;
      const phone = window.innerWidth < 700;
      const max = calm ? 1 : phone ? 2 : 4;
      if (root.childElementCount < max) {
        const pool = SPRITES.filter((s) => !shown.has(s.src));
        const s = pool[Math.floor(Math.random() * pool.length)];
        // integer-ish scale keeps pixels crisp: 1x on phones, 1.5x on laptops (3 device px on retina)
        const scale = phone ? 1 : 1.5;
        const w = Math.round(s.w * scale), h = Math.round(s.h * scale);
        const W = window.innerWidth, H = window.innerHeight;
        for (let tries = 0; tries < 40; tries++) {
          const x = Math.round(8 + Math.random() * Math.max(0, W - w - 16));
          const y = Math.round(70 + Math.random() * Math.max(0, H - h - 80));
          if (!free(x, y, w, h)) continue;
          // don't stack on another photo that's still on screen
          const overlaps = [...root.children].some((c) => {
            const r = (c as HTMLElement).getBoundingClientRect();
            return x < r.right + 12 && x + w > r.left - 12 && y < r.bottom + 12 && y + h > r.top - 12;
          });
          if (overlaps) continue;
          const el = document.createElement("img");
          el.src = s.src;
          el.alt = "";
          el.className = "photo-sprite";
          el.width = w;
          el.height = h;
          el.style.left = `${x}px`;
          el.style.top = `${y}px`;
          el.style.setProperty("--tilt", `${(Math.random() * 10 - 5).toFixed(1)}deg`);
          el.style.setProperty("--drift", `${Math.round(Math.random() * 30 - 15)}px`);
          el.style.animationDuration = `${calm ? 9 : 7 + Math.random() * 3}s`;
          shown.add(s.src);
          el.addEventListener("animationend", () => {
            el.remove();
            shown.delete(s.src);
          });
          root.appendChild(el);
          break;
        }
      }
      timer = window.setTimeout(spawn, calm ? 5000 : 1600 + Math.random() * 1600);
    };
    timer = window.setTimeout(spawn, 800);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  return <div ref={layer} className="photo-drift" aria-hidden />;
}
