import { spriteSize, type Sprite } from "@/lib/sprites";

const urlCache = new WeakMap<Sprite, string>();

/**
 * The sprite as a cached SVG data URL, for long lists: one <img> per row is far cheaper
 * than a full inline <svg> with dozens of <rect>s each.
 */
export function spriteUrl(sprite: Sprite): string {
  const hit = urlCache.get(sprite);
  if (hit) return hit;
  const { w, h } = spriteSize(sprite);
  let rects = "";
  sprite.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !sprite.colors[ch]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === ch) end++;
      rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${sprite.colors[ch]}"/>`;
      x = end;
    }
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  urlCache.set(sprite, url);
  return url;
}

/** Crisp SVG render of a text-grid sprite. Horizontal runs are merged into single rects. */
export default function PixelSprite({
  sprite,
  scale = 4,
  className,
}: {
  sprite: Sprite;
  scale?: number;
  className?: string;
}) {
  const { w, h } = spriteSize(sprite);
  const rects: React.ReactNode[] = [];
  sprite.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !sprite.colors[ch]) {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === ch) end++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={sprite.colors[ch]} />);
      x = end;
    }
  });
  return (
    <svg
      className={className}
      width={w * scale}
      height={h * scale}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {rects}
    </svg>
  );
}
