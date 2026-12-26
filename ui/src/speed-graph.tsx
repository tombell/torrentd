import { useState } from "preact/hooks";

import { rate } from "./format.ts";
import { type Reading, linePath, niceTop, readings } from "./speed.ts";

const HEIGHT = 96;
// The width of the drawing. It's stretched to the panel, but its lines keep their thickness.
const WIDTH = 600;

const minutes = (ms: number) => {
  const m = Math.round(ms / 60_000);
  return m < 1 ? "Less than a minute ago" : `${m} min ago`;
};

interface Props {
  down: number[];
  up: number[];
  stepMs: number;
  /** How many readings the daemon keeps, and so how many fit. */
  room: number;
}

/** Down and up over the last minutes, on one scale. */
export function SpeedGraph({ down, up, stepMs, room }: Props) {
  const [at, setAt] = useState<number | null>(null);
  const all = readings(down, up, room);
  const top = niceTop(Math.max(...down, ...up, 0));
  const last = all.length - 1;
  const shown: Reading | undefined = all[Math.min(at ?? last, last)];
  const x = (r: Reading) => (r.slot / (room - 1)) * WIDTH;
  const y = (n: number) => HEIGHT - (n / top) * HEIGHT;
  const line = (of: "down" | "up") => linePath(all.map((r) => [x(r), y(r[of])]));
  const start = all[0];
  const find = (e: PointerEvent & { currentTarget: SVGSVGElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    const slot = Math.round(((e.clientX - box.left) / box.width) * (room - 1));
    const first = start?.slot ?? 0;
    setAt(Math.max(0, Math.min(last, slot - first)));
  };
  return (
    <figure id="speed">
      <figcaption>
        <span class="key down">
          Down <b>{rate(shown?.down ?? 0)}</b>
        </span>
        <span class="key up">
          Up <b>{rate(shown?.up ?? 0)}</b>
        </span>
        <span class="when">
          {at === null || at >= last ? "Now" : minutes((last - at) * stepMs)}
        </span>
      </figcaption>
      <div class="plot">
        <span class="top">{rate(top)}</span>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Speed over the last ${Math.round((room * stepMs) / 60_000)} minutes. Highest: down ${rate(Math.max(...down, 0))}, up ${rate(Math.max(...up, 0))}.`}
          onPointerMove={find}
          onPointerDown={find}
          onPointerLeave={() => setAt(null)}
        >
          <path
            class="grid"
            d={`M0 .5H${WIDTH}M0 ${HEIGHT / 2}H${WIDTH}M0 ${HEIGHT - 0.5}H${WIDTH}`}
          />
          {start && <path class="wash" d={`${line("down")}V${HEIGHT}H${x(start)}Z`} />}
          <path class="line down" d={line("down")} />
          <path class="line up" d={line("up")} />
          {at !== null && shown && <path class="cross" d={`M${x(shown)} 0V${HEIGHT}`} />}
        </svg>
      </div>
      <p class="axis">
        <span>{Math.round((room * stepMs) / 60_000)} min ago</span>
        <span>Now</span>
      </p>
    </figure>
  );
}
