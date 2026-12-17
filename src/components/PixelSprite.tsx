import { spriteSize, type Sprite } from "@/lib/sprites";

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
