"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GAME, MISS_EMOJI, PROMPTS, TIERS, noteFor, shareText, type Answer, type Tier } from "@/data/prompts";
import { matchAnswer, normalize } from "@/lib/match";
import { MISS_LOOK, RANKS, TIER_LOOK, cakeAgain, rankIndex } from "@/lib/theme";
import { spriteSize, type Sprite } from "@/lib/sprites";
import PixelSprite, { spriteUrl } from "./PixelSprite";
import {
  getStandings,
  loadName,
  placePlayer,
  saveName,
  submitScore,
  logDive,
  type Board,
} from "@/lib/leaderboard";
import Scene from "./Scene";
import { SecretOverlay } from "./SecretNote";
import PhotoDrift from "./PhotoDrift";
import {
  FRESH,
  devEnabled,
  loadProgress,
  loadRun,
  saveProgress,
  saveRun,
  type Progress,
  type SavedRound,
} from "@/lib/progress";

type Phase = "intro" | "playing" | "reveal" | "done";

interface RoundResult {
  /** The matched guess, or the last wrong guess if time ran out. */
  input: string;
  answer: Answer | null;
  points: number;
  /** Wrong guesses made before matching / running out. */
  misses: number;
}

const TOTAL_MS = GAME.secondsPerPrompt * 1000;
/** Best possible total: the rarest answer on every question. */
/** Ranks are out of a perfect run: a One in a Nidion on every question (7 × 100 = 700m). */
const MAX_DEPTH = PROMPTS.length * TIERS.nidion.points;
const fmt = (n: number) => n.toLocaleString("en-US");
/** One in a Nidion text is shiny gold (its picture and glow keep the tier's pink). */
const goldIf = (tier: Tier) => (tier === "nidion" ? "gold-text" : "");
/** Seconds the end screen waits for the goose to swim back up before fading in. */
const surfaceDelay = (depth: number) => 0.7 + Math.min(2.6, depth / 220);
const SUN_KEY = "nidion.sun";

export default function Game() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const resultsRef = useRef(results);
  resultsRef.current = results;
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  /** A typo that's close to a real answer: shown for confirmation instead of auto-submitting. */
  const [suggest, setSuggest] = useState<{ from: string; to: string } | null>(null);
  const [msLeft, setMsLeft] = useState(TOTAL_MS);
  const lockRef = useRef(false); // prevents double-finish (Enter + timer firing together)
  const missesRef = useRef(0);
  /** Every guess typed this round (for the private answer log). */
  const guessesRef = useRef<string[]>([]);
  const roundGuessesRef = useRef<string[][]>([]);
  const lastGuessRef = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgressState] = useState<Progress>(FRESH);
  const [dev, setDev] = useState(false);
  const [name, setName] = useState("");
  /** The sun becomes the secret-note key once a dive has been finished on this device. */
  const [sunUnlocked, setSunUnlocked] = useState(false);
  const [secretOpen, setSecretOpen] = useState(false);
  /** True once the goose is back up and the end screen has faded in: only then is the sun a key. */
  const [surfaced, setSurfaced] = useState(false);
  /** Current question's deadline; kept across reloads so refreshing doesn't refill your air. */
  const deadlineRef = useRef<{ index: number; at: number } | null>(null);
  /** Don't save the run until the saved one has been read back on load. */
  const [hydrated, setHydrated] = useState(false);
  useKeyboardInset();

  function unlockSun() {
    setSunUnlocked(true);
    try {
      localStorage.setItem(SUN_KEY, "1");
    } catch {
      /* private mode etc. */
    }
  }

  function setProgress(p: Progress) {
    setProgressState(p);
    saveProgress(p);
  }

  // Restore play history. Seen the answers → no more dives, go straight to the last end screen.
  useEffect(() => {
    const p = loadProgress();
    setProgressState(p);
    setDev(devEnabled());
    setName(loadName());
    try {
      if (localStorage.getItem(SUN_KEY) === "1" || p.last) setSunUnlocked(true);
    } catch {
      /* private mode etc. */
    }
    // Reloaded mid-dive (or on the end screen)? Pick up exactly where they were.
    const run = loadRun();
    if (run && run.index < PROMPTS.length) {
      const rounds = restore(run.rounds);
      if (run.phase === "playing" && run.deadline && run.deadline <= Date.now()) {
        // air ran out while the page was closed: that question is a timeout
        setResults([...rounds, { input: "", answer: null, points: 0, misses: 0 }]);
        setPhase("reveal");
      } else {
        setResults(rounds);
        if (run.phase === "playing" && run.deadline) deadlineRef.current = { index: run.index, at: run.deadline };
        setPhase(run.phase);
      }
      setIndex(run.index);
    } else if (p.revealed && p.last) {
      setResults(restore(p.last));
      setIndex(PROMPTS.length - 1);
      setPhase("done");
    }
    setHydrated(true);
  }, []);

  const depth = results.reduce((sum, r) => sum + r.points, 0);
  const shownDepth = useTweened(depth);

  // The sun only wakes up after surfacing: wait out the swim up + the results fade-in.
  useEffect(() => {
    setSurfaced(false);
    if (phase !== "done") return;
    const id = setTimeout(() => setSurfaced(true), (surfaceDelay(depth) + 0.9) * 1000);
    return () => clearTimeout(id);
  }, [phase, depth]);
  const prompt = PROMPTS[index];
  const last = results[results.length - 1];
  const found = results.filter((r) => r.answer).length;

  const finish = useCallback((text: string, answer: Answer | null) => {
    if (lockRef.current) return;
    lockRef.current = true;
    const typed = [...guessesRef.current, ...(answer ? [text.trim()] : [])];
    setResults((r) => {
      roundGuessesRef.current[r.length] = typed;
      return [
      ...r,
      { input: text.trim(), answer, points: answer ? TIERS[answer.tier].points : 0, misses: missesRef.current },
      ];
    });
    setPhase("reveal");
  }, []);

  /** Wrong guesses don't end the round: show "no match" and let them keep trying until time's up. */
  function guess(text: string) {
    if (lockRef.current || !text.trim()) return;
    const match = matchAnswer(text, PROMPTS[index].answers);
    // Typo or alias (anything that isn't the answer's own name, ignoring caps/punctuation):
    // swap in the real answer and ask them to submit again.
    if (match && normalize(text) !== normalize(match.answer.text)) {
      lastGuessRef.current = text.trim();
      guessesRef.current.push(text.trim());
      setFeedback(null);
      setSuggest({ from: text.trim(), to: match.answer.text });
      setInput(match.answer.text);
      inputRef.current?.focus();
      return;
    }
    if (match) {
      finish(text, match.answer);
      return;
    }
    setSuggest(null);
    missesRef.current++;
    guessesRef.current.push(text.trim());
    lastGuessRef.current = text.trim();
    setFeedback(`“${text.trim()}”: no match. try again`);
    const el = inputRef.current;
    if (el) {
      el.classList.remove("shake");
      void el.offsetWidth; // restart the animation
      el.classList.add("shake");
      el.select();
    }
  }

  useEffect(() => {
    if (phase !== "playing") return;
    lockRef.current = false;
    missesRef.current = 0;
    guessesRef.current = [];
    lastGuessRef.current = "";
    setFeedback(null);
    setSuggest(null);
    const kept = deadlineRef.current?.index === index ? deadlineRef.current.at : null;
    const deadline = kept ?? Date.now() + TOTAL_MS;
    deadlineRef.current = { index, at: deadline };
    saveRun({ phase: "playing", index, rounds: serialize(resultsRef.current), deadline });
    setMsLeft(Math.max(0, deadline - Date.now()));
    inputRef.current?.focus();
    const id = setInterval(() => {
      const left = deadline - Date.now();
      setMsLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(id);
        finish(lastGuessRef.current, null);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, index, finish]);

  // Save the run whenever it moves on (answers, reveal, end screen); clear it on the start screen.
  useEffect(() => {
    if (!hydrated || phase === "playing") return; // the timer effect saves "playing" with its deadline
    saveRun(phase === "intro" ? null : { phase, index, rounds: serialize(results), deadline: null });
  }, [hydrated, phase, index, results]);

  // Dev only: jump straight to a screen with ?preview=playing|reveal|done (optionally &q=3).
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const params = new URLSearchParams(window.location.search);
    const preview = params.get("preview");
    if (!preview) return;
    const q = Math.min(PROMPTS.length, Math.max(1, Number(params.get("q")) || 3));
    const fake = PROMPTS.slice(0, preview === "done" ? PROMPTS.length : preview === "reveal" ? q : q - 1).map(
      (p, i): RoundResult => {
        const answer = i % 4 === 3 ? null : p.answers[(i * 2) % p.answers.length];
        return { input: answer?.text ?? "kevin", answer, points: answer ? TIERS[answer.tier].points : 0, misses: 1 };
      },
    );
    setResults(fake);
    setIndex(preview === "done" ? PROMPTS.length - 1 : q - 1);
    setPhase(preview as Phase);
  }, []);

  const playerName = name.trim();

  function start() {
    if (progress.revealed || !playerName) return;
    saveName(playerName);
    setProgress({ ...progress, started: progress.started + 1 });
    deadlineRef.current = null;
    roundGuessesRef.current = [];
    setResults([]);
    setIndex(0);
    setInput("");
    setPhase("playing");
  }

  /** Seeing the answers ends their dives and posts their best dive (once; extra taps do nothing). */
  const postedRef = useRef(false);
  function reveal() {
    if (progress.revealed || postedRef.current) return;
    postedRef.current = true;
    const best = Math.max(progress.best, depth);
    const tries = Math.max(1, progress.tries);
    setProgress({ ...progress, revealed: true, best, tries });
    void submitScore({ name: playerName || "You", depth: best, tries });
  }

  function next() {
    if (index + 1 >= PROMPTS.length) {
      // every finished dive posts this device's best so far (the server only ever raises it)
      const best = Math.max(progress.best, depth);
      const tries = progress.tries + 1;
      setProgress({ ...progress, last: serialize(results), best, tries });
      if (playerName) void submitScore({ name: playerName, depth: best, tries });
      logDive({
        name: playerName,
        tryNo: progress.tries + 1,
        depth,
        rounds: results.map((r, i) => ({
          id: PROMPTS[i].id,
          question: PROMPTS[i].question,
          input: r.input,
          guesses: roundGuessesRef.current[i] ?? [],
          answer: r.answer?.text ?? null,
          tier: r.answer?.tier ?? null,
          points: r.points,
          misses: r.misses,
        })),
      });
      unlockSun();
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    setInput("");
    setPhase("playing");
  }

  const cakeCount = results.filter((r) => r.answer?.tier === "nidion").length;
  const lastColor = last ? (last.answer ? TIER_LOOK[last.answer.tier].color : MISS_LOOK.color) : "#fff";
  const pulse = phase === "reveal" && last ? { id: results.length, color: lastColor } : null;

  return (
    <>
      <Scene
        phase={phase}
        depth={depth}
        maxDepth={MAX_DEPTH}
        pulse={pulse}
        // the sun is no longer the key; the Rare heart in the end screen's tier legend is
      />
      {phase === "done" && surfaced && <PhotoDrift />}
      {secretOpen && <SecretOverlay onClose={() => setSecretOpen(false)} />}

      {phase !== "intro" && (
        <header className="hud">
          <div className="hud-box">
            <span className="label">Depth</span>
            <span className="hud-value teal">{fmt(shownDepth)}m</span>
          </div>
          <div className="hud-mid">
            <Pips results={results} current={phase === "playing" ? index : -1} />
            <span className="label">
              {phase === "done" ? "Surfaced" : `Q ${index + 1} of ${PROMPTS.length}`}
            </span>
          </div>
          <div className="hud-box right">
            <span className="label">Found</span>
            <span className="hud-value pink">
              {found}/{PROMPTS.length}
            </span>
          </div>
        </header>
      )}

      <main className={`stage stage-${phase}`}>
        {phase === "intro" && (
          <>
            <div className="title-block">
              <p className="eyebrow">Happy birthday Nidhi · Dec 20</p>
              <h1 className="logo">NIDION</h1>
              <p className="tagline">a dive into the lakefill lagoon</p>
            </div>
            <section className="panel intro-panel">
              <p className="intro-rules">
                {PROMPTS.length} questions about Nidhi. {GAME.secondsPerPrompt} seconds of air each. One
                answer per question. <em>The rarer the answer, the deeper you sink.</em>
              </p>
              <TierLegend onSecret={() => setSecretOpen(true)} />
              <form
                className="name-field"
                onSubmit={(e) => {
                  e.preventDefault();
                  start();
                }}
              >
                <label className="label" htmlFor="player-name">
                  Who&apos;s diving?
                </label>
                <input
                  id="player-name"
                  className="name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="your name"
                  maxLength={24}
                  autoComplete="nickname"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                />
              </form>
              <button
                className="btn btn-primary"
                onClick={start}
                autoFocus
                disabled={progress.revealed || !playerName}
              >
                {progress.revealed ? "Answers seen · no more dives" : progress.started ? "Dive again ▼" : "Dive in ▼"}
              </button>
            </section>
          </>
        )}

        {phase === "playing" && (
          <>
            <section className="panel q-panel" key={index}>
              <p className="label accent">
                Question {index + 1} of {PROMPTS.length}
              </p>
              <h2 className="q-text">{prompt.question}</h2>
              <p className="q-foot">
                {prompt.hint ? `(${prompt.hint})` : "▼ the rarer the answer, the deeper you go ▼"}
              </p>
            </section>

            <form
              className="dock"
              onSubmit={(e) => {
                e.preventDefault();
                guess(input);
              }}
            >
              {suggest ? (
                <div className="suggest" aria-live="polite">
                  <p className="suggest-main">
                    <span className="suggest-from">“{suggest.from}”</span>
                    <span className="suggest-arrow">→</span>
                    <span className="suggest-to">“{suggest.to}”</span>
                  </p>
                  <p className="suggest-sub">submit again to confirm · or edit</p>
                </div>
              ) : (
                <p className="dock-feedback" aria-live="polite">
                  {feedback ?? "\u00a0"}
                </p>
              )}
              <div className="dock-row">
                <TimerRing msLeft={msLeft} />
                <div className="dock-field">
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (feedback) setFeedback(null);
                      if (suggest && e.target.value !== suggest.to) setSuggest(null);
                    }}
                    placeholder="type one answer…"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    maxLength={80}
                    aria-label="Your answer"
                  />
                  <span className="dock-bar">
                    <span style={{ width: `${(msLeft / TOTAL_MS) * 100}%` }} />
                  </span>
                </div>
                <button className="btn btn-go" type="submit" disabled={!input.trim()}>
                  Dive
                </button>
              </div>
            </form>
          </>
        )}

        {phase === "reveal" && last && (
          <section className="reveal" key={results.length}>
            {last.answer ? (
              <>
                <RevealSprite sprite={TIER_LOOK[last.answer.tier].sprite} color={lastColor} />
                <p className="reveal-tier" style={{ color: last.answer.tier === "nidion" ? "#fff" : lastColor }}>
                  {TIERS[last.answer.tier].label}
                </p>
                <p className="reveal-answer">“{last.answer.text}”</p>
                <p className="reveal-points">
                  <span className={goldIf(last.answer.tier)} style={{ color: lastColor }}>
                    +{last.points}m
                  </span>
                  <span className="dot">·</span>
                  <span>{TIER_LOOK[last.answer.tier].found}</span>
                </p>
                <p className="reveal-line">{noteFor(last.answer) ?? TIER_LOOK[last.answer.tier].line}</p>
                {last.answer.tier === "nidion" && cakeCount > 1 && <p className="reveal-cake">{cakeAgain(cakeCount)}</p>}
              </>
            ) : (
              <>
                <RevealSprite sprite={MISS_LOOK.sprite} color={lastColor} />
                <p className="reveal-tier" style={{ color: lastColor }}>
                  Time's up
                </p>
                <p className="reveal-answer">{last.input ? `“${last.input}”` : "—"}</p>
                <p className="reveal-points">
                  <span>+0m</span>
                  <span className="dot">·</span>
                  <span>No Answer</span>
                </p>
                <p className="reveal-line">
                  {last.misses ? `${last.misses} guess${last.misses > 1 ? "es" : ""}, no luck.` : "Time ran out."}
                </p>
              </>
            )}
            <div className="dock dock-center">
              <button className="btn btn-outline btn-descend" onClick={next} autoFocus>
                {index + 1 >= PROMPTS.length ? "Surface ▲" : "Keep diving ▼"}
              </button>
            </div>
          </section>
        )}

        {phase === "done" && (
          <Results
            results={results}
            name={playerName}
            depth={depth}
            best={Math.max(progress.best, depth)}
            tries={Math.max(1, progress.tries)}
            revealed={progress.revealed}
            onReplay={start}
            onReveal={reveal}
            onSecret={() => setSecretOpen(true)}
          />
        )}
      </main>

      {dev && (
        <div className="dev-tools">
          <button
            className="dev-btn"
            title="Dev mode: jump to the end screen with sample answers (resets your replays)"
            onClick={() => {
              const fake = devResults();
              setProgress({ ...FRESH, started: 1, last: serialize(fake), best: fake.reduce((s, r) => s + r.points, 0), tries: 1 });
              setResults(fake);
              setIndex(PROMPTS.length - 1);
              setPhase("done");
              unlockSun();
            }}
          >
            🛠 DEV
            <small>skip to end</small>
          </button>
          <button
            className="dev-btn dev-restart"
            title="Dev mode: wipe this device's dives/replays and go back to the start screen"
            onClick={() => {
              setProgress(FRESH);
              setResults([]);
              setIndex(0);
              setInput("");
              setFeedback(null);
              setSuggest(null);
              setSecretOpen(false);
              lockRef.current = true; // stops a running timer from finishing a round
              deadlineRef.current = null;
              setPhase("intro");
            }}
          >
            ↺ RESET
            <small>restart game</small>
          </button>
        </div>
      )}
    </>
  );
}

// ─── pieces ─────────────────────────────────────────────────

function useTweened(target: number, ms = 1400) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      fromRef.current = v;
      setValue(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

function Pips({ results, current }: { results: RoundResult[]; current: number }) {
  return (
    <div className="pips">
      {PROMPTS.map((p, i) => {
        const r = results[i];
        const bg = r ? (r.answer ? TIER_LOOK[r.answer.tier].color : "#3a3550") : undefined;
        return <span key={p.id} className={`pip${i === current ? " current" : ""}`} style={{ background: bg }} />;
      })}
    </div>
  );
}

function TimerRing({ msLeft }: { msLeft: number }) {
  const secs = Math.ceil(msLeft / 1000);
  return (
    <span
      className={`ring${secs <= 5 ? " low" : ""}`}
      style={{ ["--p" as string]: secs / GAME.secondsPerPrompt }}
      aria-label={`${secs} seconds left`}
    >
      <span>{secs}</span>
    </span>
  );
}

/** Keeps the bottom answer bar above the on-screen keyboard on phones. */
function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty("--kb", `${Math.round(inset)}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
}

function RevealSprite({ sprite, color }: { sprite: Sprite; color: string }) {
  const { w } = spriteSize(sprite);
  const scale = Math.max(4, Math.min(8, Math.round(130 / w)));
  return (
    <div className="reveal-sprite" style={{ ["--glow" as string]: color }}>
      <PixelSprite sprite={sprite} scale={scale} />
    </div>
  );
}

function Results({
  results,
  name,
  depth,
  best,
  tries,
  revealed,
  onReplay,
  onReveal,
  onSecret,
}: {
  results: RoundResult[];
  name: string;
  depth: number;
  /** Best dive on this device and how many dives it took (what the leaderboard gets). */
  best: number;
  tries: number;
  revealed: boolean;
  onReplay: () => void;
  onReveal: () => void;
  /** The Rare heart in the tier legend opens the secret keypad + love letter. */
  onSecret: () => void;
}) {
  const [flash, setFlash] = useState<"" | "copied" | "failed">("");
  const [open, setOpen] = useState<number | null>(null);
  const gateRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(false);
  function pointToGate() {
    gateRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setNudge(false);
    requestAnimationFrame(() => setNudge(true));
    setTimeout(() => setNudge(false), 1400);
  }
  const myRank = rankIndex(depth);
  const grid = results.map((r) => (r.answer ? TIERS[r.answer.tier].emoji : MISS_EMOJI)).join("");
  const text = shareText(depth, grid);
  const logMax = TIERS.nidion.points;
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    let live = true;
    getStandings().then((b) => live && setBoard(b));
    return () => {
      live = false;
    };
  }, []);
  // top 10, plus your own row if you're further down
  const standings = board
    ? placePlayer(board.entries, { name: name || "You", depth: best, tries }).filter((r, i) => i < 10 || r.you)
    : [];

  function note(v: "copied" | "failed") {
    setFlash(v);
    setTimeout(() => setFlash(""), 2000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      note("copied");
    } catch {
      note("failed");
    }
  }

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return; // user closed the sheet
    }
    copy();
  }

  return (
    // wait for the goose to swim back up to the surface before showing the results
    <section className="done" style={{ ["--delay" as string]: `${surfaceDelay(depth).toFixed(2)}s` }}>
      <div className="done-head">
        <p className="label accent">Dive complete</p>
        <p className="total">
          {fmt(depth)}
          <span className="total-m">m</span>
        </p>
        <p className="rank">{RANKS[myRank].title}</p>
        <p className="done-grid" aria-label="Result grid">
          {grid}
        </p>
      </div>

      <div ref={gateRef} className={`panel done-panel gate${nudge ? " nudge" : ""}`}>
        {revealed ? (
          <p className="gate-text">Answers unlocked: tap any question in the dive log below ▼</p>
        ) : (
          <>
            <p className="gate-text">
              Your best dive is on the leaderboard. <em>See answers</em> ends your retries.
            </p>
            <div className="gate-actions">
              <button className="btn btn-primary" onClick={onReplay}>
                Dive again ▼
              </button>
              <button className="btn btn-go" onClick={onReveal}>
                See answers & lock in 🔒
              </button>
            </div>
          </>
        )}
      </div>

      <div className="panel done-panel done-log">
        <p className="done-title">
          Dive log <span>{revealed ? "tap a question for every answer" : "tap a question to unlock answers"}</span>
        </p>
        <div className="divelog">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span key={f} className="divelog-grid" style={{ top: `${f * 100}%` }}>
              {Math.round(f * logMax)}m
            </span>
          ))}
          <div className="divelog-cols">
            {PROMPTS.map((p, i) => {
              const r = results[i];
              const look = r?.answer ? TIER_LOOK[r.answer.tier] : MISS_LOOK;
              const y = r?.answer ? (r.points / logMax) * 100 : 0;
              return (
                <div key={p.id} className="divelog-col" style={{ ["--tier" as string]: look.color }}>
                  <span className="divelog-line" style={{ height: `${y}%` }} />
                  <span className={`divelog-sprite${r?.answer ? "" : " miss"}`} style={{ top: `${y}%` }}>
                    <PixelSprite sprite={look.sprite} scale={2} />
                  </span>
                  <span className="divelog-n">{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>

        <ol className="breakdown">
          {PROMPTS.map((p, i) => {
            const r = results[i];
            const look = r?.answer ? TIER_LOOK[r.answer.tier] : MISS_LOOK;
            const isOpen = revealed && open === i;
            const row = (
              <>
                <span className="row-n">{i + 1}</span>
                <span className="row-text">
                  <span className="row-q">{p.question}</span>
                  <span className="row-a">{r?.answer ? r.answer.text : r ? "No Answer" : "—"}</span>
                </span>
                <span className="row-pts">
                  {r?.answer ? TIERS[r.answer.tier].emoji : MISS_EMOJI} +{r?.points ?? 0}m
                  {revealed && <span className="row-caret">{isOpen ? "▴" : "▾"}</span>}
                </span>
              </>
            );
            return (
              <li key={p.id} style={{ ["--tier" as string]: look.color }}>
                {revealed ? (
                  <button className="row row-btn" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                    {row}
                  </button>
                ) : (
                  // locked: tapping a question points them at the See answers button
                  <button className="row row-btn row-locked" onClick={pointToGate}>
                    {row}
                  </button>
                )}
                {isOpen && <AnswerBrowser answers={p.answers} mine={r?.answer ?? null} />}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="panel done-panel done-standings">
        <p className="done-title">
          Leaderboard {board?.sample && <span>incl. sample scores</span>}
        </p>
        {!board && <p className="standings-empty">loading…</p>}
        <ol className="standings">
          {standings.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className={`${r.you ? "you" : ""}${r.rank <= 3 ? ` top top-${r.rank}` : ""}`}
              style={{ ["--d" as string]: `${i * 0.05}s` }}
            >
              <span className="standings-rank">{r.rank}</span>
              <span
                className={`standings-name ${goldIf(RANKS[rankIndex(r.depth)].tier)}`}
                style={{ color: TIER_LOOK[RANKS[rankIndex(r.depth)].tier].color }}
                title={RANKS[rankIndex(r.depth)].title}
              >
                {r.name}
                {r.you && <em> · you</em>}
                <small className="standings-tries">
                  {(r.tries ?? 1) === 1 ? "1 try" : `${r.tries} tries`}
                </small>
              </span>
              <span className="standings-depth">{fmt(r.depth)}m</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="panel done-panel done-ranks">
        <p className="done-title">
          Ranks <span>out of {fmt(MAX_DEPTH)}m</span>
        </p>
        <ol className="ranks">
          {RANKS.map((rk, i) => {
            const next = RANKS[i + 1];
            const range = next ? `${fmt(rk.from)}–${fmt(next.from - 1)}` : `${fmt(rk.from)}+`;
            return (
              <li
                key={rk.title}
                className={i === myRank ? "on" : ""}
                style={{ ["--tier" as string]: TIER_LOOK[rk.tier].color }}
              >
                <span className="ranks-emoji">{TIERS[rk.tier].emoji}</span>
                <span className="ranks-range">{range}</span>
                <span className="ranks-text">
                  <b className={goldIf(rk.tier)}>{rk.title}.</b> {rk.line}
                </span>
              </li>
            );
          })}
        </ol>

        <p className="done-title">
          Tiers <span>points per answer</span>
        </p>
        <TierLegend compact onSecret={onSecret} />
      </div>

      <div className="done-actions">
        <button className="btn btn-go" onClick={copy}>
          {flash === "copied" ? "Copied!" : flash === "failed" ? "Couldn't copy" : "Copy result"}
        </button>
        <button className="btn btn-outline" onClick={share}>
          Share
        </button>
      </div>

    </section>
  );
}

// ─── save / dev helpers ────────────────────────────────────

function serialize(results: RoundResult[]): SavedRound[] {
  return results.map((r, i) => ({ id: PROMPTS[i].id, input: r.input, answer: r.answer?.text ?? null, misses: r.misses }));
}

/** Saved rounds back into results, in question order (works for a half-finished dive too). */
function restore(saved: SavedRound[]): RoundResult[] {
  return saved.slice(0, PROMPTS.length).map((s, i) => {
    const p = PROMPTS[i];
    const answer = s.answer ? (p.answers.find((a) => a.text === s.answer) ?? null) : null;
    return { input: s.input ?? "", answer, points: answer ? TIERS[answer.tier].points : 0, misses: s.misses ?? 0 };
  });
}

/** Sample run for dev mode: at least one answer of every tier, plus one timeout. */
function devResults(): RoundResult[] {
  const picks: (Answer | null)[] = PROMPTS.map(() => null);
  const pending = new Set(PROMPTS.map((_, i) => i));
  for (const tier of ["nidion", "legendary", "rare", "clever", "uncommon", "common"] as Tier[]) {
    const i = [...pending].find((k) => PROMPTS[k].answers.some((a) => a.tier === tier));
    if (i === undefined) continue;
    const options = PROMPTS[i].answers.filter((a) => a.tier === tier);
    picks[i] = options[Math.floor(Math.random() * options.length)];
    pending.delete(i);
  }
  const rest = [...pending];
  rest.forEach((i, k) => {
    if (k === 0) return; // leave one as a timeout
    const all = PROMPTS[i].answers;
    picks[i] = all[Math.floor(Math.random() * all.length)];
  });
  return picks.map((answer) => ({
    input: answer?.text ?? "idk",
    answer,
    points: answer ? TIERS[answer.tier].points : 0,
    misses: answer ? 0 : 2,
  }));
}

/** Every tier's picture, name and points (start screen + end screen). */
function TierLegend({ compact = false, onSecret }: { compact?: boolean; onSecret?: () => void }) {
  return (
    <ul className={`legend${compact ? " legend-compact" : ""}`}>
      {(Object.keys(TIERS) as Tier[]).map((tier) => (
        <li key={tier}>
          {tier === "rare" && onSecret ? (
            // secret: the Rare heart opens the keypad + love letter
            <button type="button" className="legend-sprite legend-secret" onClick={onSecret} aria-label="Rare">
              <PixelSprite sprite={TIER_LOOK[tier].sprite} scale={2} />
            </button>
          ) : (
            <span className="legend-sprite">
              <PixelSprite sprite={TIER_LOOK[tier].sprite} scale={2} />
            </span>
          )}
          <span className={`label ${goldIf(tier)}`} style={{ color: TIER_LOOK[tier].color }}>
            {TIERS[tier].label}
          </span>
          <span className="legend-m">+{TIERS[tier].points}m</span>
        </li>
      ))}
    </ul>
  );
}

const BROWSE_ORDER: Tier[] = ["nidion", "legendary", "rare", "clever", "uncommon", "common"];
const BROWSE_PAGE = 100;

/** Every answer for one question, filterable by tier and searchable. */
function AnswerBrowser({ answers, mine }: { answers: Answer[]; mine: Answer | null }) {
  const [tier, setTier] = useState<Tier | "all">("all");
  const [q, setQ] = useState("");
  // Long lists (Spotify has ~2,500 answers) render in pages; more load as you scroll.
  const [limit, setLimit] = useState(BROWSE_PAGE);
  const listRef = useRef<HTMLUListElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);
  const sorted = useMemo(
    () =>
      answers
        .map((a) => ({ a, hay: [a.text, ...(a.aliases ?? [])].join("\n").toLowerCase() }))
        .sort(
          (x, y) =>
            BROWSE_ORDER.indexOf(x.a.tier) - BROWSE_ORDER.indexOf(y.a.tier) || x.a.text.localeCompare(y.a.text),
        ),
    [answers],
  );
  const counts = useMemo(() => {
    const c: Partial<Record<Tier, number>> = {};
    for (const a of answers) c[a.tier] = (c[a.tier] ?? 0) + 1;
    return c;
  }, [answers]);
  const needle = q.trim().toLowerCase();
  const shown = useMemo(
    () =>
      sorted.filter(({ a, hay }) => (tier === "all" || a.tier === tier) && (!needle || hay.includes(needle))).map((s) => s.a),
    [sorted, tier, needle],
  );
  const visible = shown.slice(0, limit);

  // new filter/search → back to the first page, scrolled to the top
  useEffect(() => {
    setLimit(BROWSE_PAGE);
    listRef.current?.scrollTo({ top: 0 });
  }, [tier, needle]);

  useEffect(() => {
    const el = moreRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setLimit((n) => n + BROWSE_PAGE),
      { root: listRef.current, rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible.length, shown.length]);

  const chips: (Tier | "all")[] = ["all", ...BROWSE_ORDER.filter((t) => counts[t])];
  return (
    <div className="browser">
      <div className="chips">
        {chips.map((c) => (
          <button
            key={c}
            className={`chip${tier === c ? " on" : ""}`}
            style={c === "all" ? undefined : { ["--tier" as string]: TIER_LOOK[c].color }}
            onClick={() => setTier(c)}
          >
            {c === "all" ? "All" : TIERS[c].label} <span>{c === "all" ? answers.length : counts[c]}</span>
          </button>
        ))}
      </div>
      <input className="browser-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all answers…" />
      <ul className="browser-list" ref={listRef}>
        {visible.map((a) => (
          <li key={a.text} className={a === mine ? "mine" : ""} style={{ ["--tier" as string]: TIER_LOOK[a.tier].color }}>
            <span className="browser-sprite">
              <img src={spriteUrl(TIER_LOOK[a.tier].sprite)} alt="" width={spriteSize(TIER_LOOK[a.tier].sprite).w} />
            </span>
            <span className="browser-text">
              {a.text}
              {a === mine && <em> · you</em>}
              {noteFor(a) && <small>{noteFor(a)}</small>}
            </span>
            <span className={`browser-pts ${goldIf(a.tier)}`}>+{TIERS[a.tier].points}</span>
          </li>
        ))}
        {visible.length < shown.length && (
          <li ref={moreRef} className="browser-empty">
            loading more…
          </li>
        )}
        {!shown.length && <li className="browser-empty">nothing matches</li>}
      </ul>
      <p className="browser-count">
        {shown.length} of {answers.length} answers
      </p>
    </div>
  );
}
