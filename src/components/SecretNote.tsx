"use client";

// The hidden key on the end screen and the secret birthday-note overlay it opens.
// Text and password live in src/lib/secret.ts.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SECRET, checkPassword } from "@/lib/secret";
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

/** The hidden key itself: tiny and dim until hovered, focused, or tapped. */
export function SecretKey({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="secret-key" onClick={onOpen} aria-label="A tiny key" title="">
      <PixelSprite sprite={KEY} scale={2} />
    </button>
  );
}

export function SecretOverlay({ onClose }: { onClose: () => void }) {
  const [unlocked, setUnlocked] = useState(false);
  const [guess, setGuess] = useState("");
  const [wrong, setWrong] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    inputRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit() {
    if (checkPassword(guess)) {
      setUnlocked(true);
      return;
    }
    setWrong((n) => n + 1);
    inputRef.current?.select();
  }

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
        <form
          className="secret-lock"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <span className="secret-lock-key">
            <PixelSprite sprite={KEY} scale={5} />
          </span>
          <p className="secret-prompt">{SECRET.lockPrompt}</p>
          <input
            ref={inputRef}
            key={wrong}
            className={`secret-input${wrong ? " shake" : ""}`}
            type="password"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-label="Password"
            autoFocus
          />
          <p className="secret-hint" aria-live="polite">
            {wrong ? "nope, try again" : SECRET.hint}
          </p>
          <button className="btn btn-primary" type="submit" disabled={!guess.trim()}>
            Unlock
          </button>
        </form>
      ) : (
        <article className="secret-card">
          <span className="secret-card-cake">
            <PixelSprite sprite={CAKE} scale={4} />
          </span>
          <h2 className="secret-title">{SECRET.title}</h2>
          {SECRET.paragraphs.map((p, i) => (
            <p key={i} className="secret-text">
              {p}
            </p>
          ))}
          <p className="secret-signoff">{SECRET.signoff}</p>
        </article>
      )}
    </div>,
    document.body,
  );
}
