// Background + depth gauge. Purely decorative. Swap this out for the real art later.

interface Props {
  /** 0 = surface, 1 = max possible depth */
  fraction: number;
  depth: number;
}

export default function Ocean({ fraction, depth }: Props) {
  const f = Math.min(1, Math.max(0, fraction));
  return (
    <>
      <div className="ocean" style={{ backgroundPositionY: `${f * 100}%` }} aria-hidden />
      <div className="bubbles" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} style={{ left: `${8 + i * 12}%`, animationDelay: `${i * 1.7}s` }} />
        ))}
      </div>
      <div className="gauge" aria-hidden>
        <div className="gauge-track" />
        <div className="gauge-marker" style={{ top: `${f * 100}%` }}>
          <span className="gauge-dot" />
          <span className="gauge-label">{depth}m</span>
        </div>
      </div>
    </>
  );
}
