import { useEffect, useRef } from "preact/hooks";

const LINES = 6;
const PLACEHOLDER = 240;

function draw(canvas: HTMLCanvasElement, map: number[] | null) {
  const scale = devicePixelRatio || 1;
  const { clientWidth: w, clientHeight: h } = canvas;
  const g = canvas.getContext("2d");
  if (!w || !g) return;
  canvas.width = w * scale;
  canvas.height = h * scale;
  g.scale(scale, scale);
  const style = getComputedStyle(canvas);
  const n = map?.length ?? PLACEHOLDER;
  const across = Math.ceil(n / LINES);
  const [cw, ch] = [w / across, h / LINES];
  for (let i = 0; i < n; i++) {
    const [x, y] = [(i % across) * cw, Math.floor(i / across) * ch];
    g.globalAlpha = 1;
    g.fillStyle = style.getPropertyValue("--track");
    g.fillRect(x, y, cw - 1, ch - 1);
    const held = map?.[i] ?? 0;
    if (!held) continue;
    g.globalAlpha = 0.25 + (0.75 * held) / 100;
    g.fillStyle = style.getPropertyValue("--tone");
    g.fillRect(x, y, cw - 1, ch - 1);
  }
}

/** Each cell is an equal share of the torrent, as dark as the part of it we hold. */
export function PieceMap({ map, label }: { map: number[] | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const again = () => canvas.current && draw(canvas.current, map);
    again();
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  });
  return <canvas id="map" ref={canvas} role="img" aria-label={label} />;
}
