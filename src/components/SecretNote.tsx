"use client";

// The secret birthday-note overlay, opened by clicking the sun once a dive is done.
// Text and password live in src/lib/secret.ts.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SECRET, checkCode } from "@/lib/secret";
import { CAKE, HEART, type Sprite } from "@/lib/sprites";
import PixelSprite from "./PixelSprite";

const KEY: Sprite = {
  rows: [
    ".ooo.......",
    "oyyyo......",
    "oy.yoooooo.",
    "oyyyyyyyyyo",
    ".ooo.oyoyo.",
    ".....o.o.o.",
  ],
  colors: { o: "#7a5a12", y: "#ffd24a" },
};

const BALLOON: Sprite = {
  rows: [
    "..ppp..",
    ".pphpp.",
    "pphpppp",
    "ppppppp",
    "ppppppp",
    ".ppppp.",
    "..ppp..",
    "...k...",
    "...s...",
    "..s....",
    "...s...",
    "....s..",
  ],
  colors: { p: "#ff7ab8", h: "#ffd1e6", k: "#c94a86", s: "#f4efff" },
};

const BALLOON_BLUE: Sprite = {
  rows: BALLOON.rows,
  colors: { p: "#5fb8ff", h: "#d4eeff", k: "#2f7fc4", s: "#f4efff" },
};

const STAR: Sprite = {
  rows: ["..y..", "..y..", "yyyyy", ".yyy.", ".y.y."],
  colors: { y: "#ffe36b" },
};

const SPARKLE: Sprite = {
  rows: ["...w...", "...w...", "..www..", "wwwwwww", "..www..", "...w...", "...w..."],
  colors: { w: "#ffffff" },
};

const BOW: Sprite = {
  rows: ["pp...pp", "ppp.ppp", "pppkppp", "ppp.ppp", "pp...pp"],
  colors: { p: "#ff8fc4", k: "#d94f8e" },
};

const CAT: Sprite = {
  rows: [
    "k.....k..",
    "kk...kk..",
    "kwwwwwk..",
    "kw.w.wk..",
    "kwwpwwk.t",
    ".kwwwk..t",
    ".kwwwwk.t",
    ".kwwwwwkt",
    ".kk.kk.k.",
  ],
  colors: { k: "#3a2f45", w: "#f6eef8", p: "#ff8fb0", t: "#3a2f45" },
};

/** Little things floating around behind the note. [sprite, x%, y%, scale, delay s] */
const DECOR: [Sprite, number, number, number, number][] = [
  [BALLOON, 6, 14, 5, 0],
  [BALLOON_BLUE, 86, 10, 5, 1.2],
  [BALLOON, 78, 64, 4, 2.1],
  [BALLOON_BLUE, 12, 70, 4, 0.6],
  [HEART, 22, 40, 3, 0.9],
  [HEART, 70, 30, 2, 1.8],
  [HEART, 90, 84, 3, 0.3],
  [CAKE, 4, 88, 3, 1.4],
  [CAT, 82, 46, 5, 2.4],
  [BOW, 32, 6, 4, 1.1],
  [STAR, 52, 4, 4, 0.2],
  [STAR, 40, 90, 4, 1.6],
  [STAR, 64, 92, 3, 2.6],
  [SPARKLE, 18, 26, 3, 0.4],
  [SPARKLE, 60, 16, 3, 1.3],
  [SPARKLE, 94, 36, 2, 2.2],
  [SPARKLE, 28, 82, 2, 0.8],
];

// ─── love-letter decorations ─────────────────────────────

/** Framed photos (public/photos/pNN.webp, 480x600), tilted like polaroids with washi tape. */
function Polaroids({ ids }: { ids: number[] }) {
  return (
    <div className="polaroids">
      {ids.map((n, i) => (
        <figure key={n} className="polaroid" style={{ ["--tilt" as string]: `${[-5, 4, -2, 6][i % 4]}deg` }}>
          <span className="washi" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/photos/p${String(n).padStart(2, "0")}.webp`} alt="" loading="lazy" width={480} height={600} />
        </figure>
      ))}
    </div>
  );
}

/** Photos tucked between the "I love…" lines. */
const LOVE_BREAKS = [
  [2, 3],
  [4, 5],
  [6, 7, 9],
];

function chunk<T>(list: T[], parts: number): T[][] {
  const size = Math.ceil(list.length / parts);
  return Array.from({ length: parts }, (_, i) => list.slice(i * size, (i + 1) * size));
}

/** A string of twinkling fairy lights along the top of the letter. */
function FairyLights() {
  return (
    <div className="fairy-lights" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} style={{ ["--i" as string]: i }} />
      ))}
    </div>
  );
}

/** Slow pastel confetti behind the letter (off with reduced motion). */
function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <span key={i} style={{ ["--i" as string]: i, left: `${(i * 37) % 100}%` }} />
      ))}
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "enter"] as const;

export function SecretOverlay({ onClose }: { onClose: () => void }) {
  const [unlocked, setUnlocked] = useState(false);
  const [entered, setEntered] = useState("");
  const [wrong, setWrong] = useState(0); // bumps on each wrong try, restarting the shake
  const len = SECRET.code.length;

  function press(k: (typeof KEYS)[number]) {
    if (k === "del") return setEntered((e) => e.slice(0, -1));
    if (k === "enter") {
      if (checkCode(entered)) return setUnlocked(true);
      setWrong((n) => n + 1);
      setEntered(""); // wrong: shake and clear
      return;
    }
    setEntered((e) => (e.length < len ? e + k : e));
  }

  // Physical keyboard works too: digits, Backspace, Enter, Escape.
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (/^[0-9]$/.test(e.key)) pressRef.current(e.key as (typeof KEYS)[number]);
      else if (e.key === "Backspace") pressRef.current("del");
      else if (e.key === "Enter") pressRef.current("enter");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // portal to <body> so it sits above the HUD and isn't trapped by the end screen's transforms
  return createPortal(
    <div className="secret" role="dialog" aria-modal="true" aria-label={unlocked ? SECRET.title : "Secret message"}>
      <div className={`secret-bg${unlocked ? "" : " dim"}`} aria-hidden>
        {DECOR.map(([sprite, x, y, scale, delay], i) => (
          <span
            key={i}
            className="secret-decor"
            style={{ left: `${x}%`, top: `${y}%`, ["--delay" as string]: `${delay}s` }}
          >
            <PixelSprite sprite={sprite} scale={scale} />
          </span>
        ))}
      </div>

      <button className="secret-close" onClick={onClose} aria-label="Close">
        ✕
      </button>

      {!unlocked ? (
        <div className="secret-lock">
          <span className="secret-lock-key">
            <PixelSprite sprite={KEY} scale={5} />
          </span>
          <p className="secret-prompt">{SECRET.lockPrompt}</p>
          <div key={wrong} className={`pin-dots${wrong ? " shake" : ""}`} aria-label={`${entered.length} of ${len} digits entered`}>
            {Array.from({ length: len }, (_, i) => (
              <span key={i} className={`pin-dot${i < entered.length ? " on" : ""}`} />
            ))}
          </div>
          <p className="secret-hint" aria-live="polite">
            {wrong ? "nope, try again" : SECRET.hint}
          </p>
          <div className="keypad">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`key${k === "del" || k === "enter" ? " key-fn" : ""}${k === "enter" ? " key-enter" : ""}`}
                onClick={() => press(k)}
                disabled={k === "enter" && entered.length === 0}
                aria-label={k === "del" ? "Delete" : k === "enter" ? "Enter" : k}
              >
                {k === "del" ? "⌫" : k === "enter" ? "↵" : k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <Confetti />
          <article className="secret-card">
            <FairyLights />
            <Polaroids ids={[15, 16, 17]} />
            <span className="secret-card-cake">
              <PixelSprite sprite={CAKE} scale={4} />
            </span>
            <p className="secret-text secret-greeting">{SECRET.greeting}</p>
            <h2 className="secret-title">{SECRET.title}</h2>
            {SECRET.paragraphs.map((p, i) => (
              <p key={i} className="secret-text">
                {p}
              </p>
            ))}
            <Polaroids ids={[12, 14, 1]} />
            {chunk(SECRET.loves, 4).map((part, k, all) => (
              <div key={k} className="secret-loves-part">
                <ul className="secret-loves">
                  {part.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
                {k < all.length - 1 && <Polaroids ids={LOVE_BREAKS[k]} />}
              </div>
            ))}
            {SECRET.closing.map((p, i) => (
              <p key={i} className="secret-text">
                {p}
              </p>
            ))}
            <Polaroids ids={[10, 11, 13, 8]} />
            <p className="secret-signoff">{SECRET.signoff}</p>
          </article>
        </>
      )}
    </div>,
    document.body,
  );
}
