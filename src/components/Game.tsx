"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GAME, MISS_EMOJI, PROMPTS, TIERS, type Answer } from "@/data/prompts";
import { matchAnswer } from "@/lib/match";
import Ocean from "./Ocean";

type Phase = "intro" | "playing" | "reveal" | "done";

interface RoundResult {
  input: string;
  answer: Answer | null;
  points: number;
  timedOut: boolean;
}

const TOTAL_MS = GAME.secondsPerPrompt * 1000;
const MAX_DEPTH = PROMPTS.length * Math.max(...Object.values(TIERS).map((t) => t.points));
const TIER_ORDER = ["legendary", "rare", "uncommon", "common"] as const;

export default function Game() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [input, setInput] = useState("");
  const [msLeft, setMsLeft] = useState(TOTAL_MS);
  const lockRef = useRef(false); // prevents double-submit (Enter + timer firing together)
  const inputRef = useRef<HTMLInputElement>(null);

  const depth = results.reduce((sum, r) => sum + r.points, 0);
  const prompt = PROMPTS[index];
  const last = results[results.length - 1];

  const submit = useCallback(
    (text: string, timedOut: boolean) => {
      if (lockRef.current) return;
      lockRef.current = true;
      const answer = timedOut ? null : (matchAnswer(text, PROMPTS[index].answers)?.answer ?? null);
      setResults((r) => [
        ...r,
        { input: text.trim(), answer, points: answer ? TIERS[answer.tier].points : 0, timedOut },
      ]);
      setPhase("reveal");
    },
    [index],
  );

  // Countdown for the current prompt.
  useEffect(() => {
    if (phase !== "playing") return;
    lockRef.current = false;
    const deadline = Date.now() + TOTAL_MS;
    setMsLeft(TOTAL_MS);
    inputRef.current?.focus();
    const id = setInterval(() => {
      const left = deadline - Date.now();
      setMsLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(id);
        submit("", true);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, index, submit]);

  function start() {
    setResults([]);
    setIndex(0);
    setInput("");
    setPhase("playing");
  }

  function next() {
    if (index + 1 >= PROMPTS.length) {
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    setInput("");
    setPhase("playing");
  }

  return (
    <main className="shell">
      <Ocean fraction={depth / MAX_DEPTH} depth={depth} />

      {phase === "intro" && (
        <section className="card intro">
          <h1>{GAME.title}</h1>
          <p className="subtitle">{GAME.subtitle}</p>
          <ul className="rules">
            <li>{PROMPTS.length} questions about Nidhi</li>
            <li>{GAME.secondsPerPrompt} seconds each, one answer</li>
            <li>Rarer correct answers sink you deeper</li>
          </ul>
          <button className="primary" onClick={start} autoFocus>
            Dive in
          </button>
        </section>
      )}

      {phase === "playing" && (
        <section className="card">
          <div className="meta">
            <span>
              {index + 1} / {PROMPTS.length}
            </span>
            <span className={msLeft < 5000 ? "time low" : "time"}>{Math.ceil(msLeft / 1000)}s</span>
          </div>
          <div className="timer">
            <div className="timer-fill" style={{ width: `${(msLeft / TOTAL_MS) * 100}%` }} />
          </div>
          <h2 className="question">{prompt.question}</h2>
          {prompt.hint && <p className="hint">{prompt.hint}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) submit(input, false);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type an answer…"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={80}
            />
            <button className="primary" type="submit" disabled={!input.trim()}>
              Submit
            </button>
          </form>
        </section>
      )}

      {phase === "reveal" && last && (
        <section className="card">
          <div className="meta">
            <span>
              {index + 1} / {PROMPTS.length}
            </span>
            <span>{depth}m total</span>
          </div>
          <h2 className="question small">{prompt.question}</h2>
          {last.answer ? (
            <div className={`result tier-${last.answer.tier}`}>
              <div className="result-points">+{last.points}m</div>
              <div className="result-tier">{TIERS[last.answer.tier].label}</div>
              <div className="result-answer">{last.answer.text}</div>
            </div>
          ) : (
            <div className="result miss">
              <div className="result-points">+0m</div>
              <div className="result-answer">
                {last.timedOut ? "Time's up" : `"${last.input}" isn't on the list`}
              </div>
            </div>
          )}
          <RarestAnswers answers={prompt.answers} exclude={last.answer} />
          <button className="primary" onClick={next} autoFocus>
            {index + 1 >= PROMPTS.length ? "See results" : "Next"}
          </button>
        </section>
      )}

      {phase === "done" && <Results results={results} depth={depth} onReplay={start} />}
    </main>
  );
}

function RarestAnswers({ answers, exclude }: { answers: Answer[]; exclude: Answer | null }) {
  const rare = [...answers]
    .filter((a) => a !== exclude)
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))
    .slice(0, 3);
  if (!rare.length) return null;
  return (
    <p className="others">
      Deep cuts: {rare.map((a) => a.text).join(" · ")}
    </p>
  );
}

function Results({
  results,
  depth,
  onReplay,
}: {
  results: RoundResult[];
  depth: number;
  onReplay: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = GAME.shareUrl || window.location.href;
    const grid = results.map((r) => (r.answer ? TIERS[r.answer.tier].emoji : MISS_EMOJI)).join("");
    const text = `${GAME.title}: ${depth}m deep\n${grid}\n${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      // user cancelled the share sheet, or it's unsupported; fall through to copy
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* nothing else to try */
    }
  }

  return (
    <section className="card">
      <p className="subtitle">You reached</p>
      <div className="total">{depth}m</div>
      <ol className="breakdown">
        {PROMPTS.map((p, i) => {
          const r = results[i];
          return (
            <li key={p.id}>
              <span className="emoji">{r?.answer ? TIERS[r.answer.tier].emoji : MISS_EMOJI}</span>
              <span className="row-text">
                <span className="row-q">{p.question}</span>
                <span className="row-a">
                  {r?.answer ? r.answer.text : r?.timedOut ? "timed out" : r?.input || "—"}
                </span>
              </span>
              <span className="row-pts">+{r?.points ?? 0}m</span>
            </li>
          );
        })}
      </ol>
      <button className="primary" onClick={share}>
        {copied ? "Copied!" : "Share"}
      </button>
      <button className="ghost" onClick={onReplay}>
        Play again
      </button>
    </section>
  );
}
