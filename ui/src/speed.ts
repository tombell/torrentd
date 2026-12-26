export interface Reading {
  down: number;
  up: number;
  /** Its place on the time axis, where the newest is always last. */
  slot: number;
}

export function readings(down: number[], up: number[], room: number): Reading[] {
  const first = room - down.length;
  return down.map((n, i) => ({ down: n, up: up[i] ?? 0, slot: first + i }));
}

/** The end of the scale: 1, 2 or 5 with zeros, at or above `most`. Never less than 10 kB. */
export function niceTop(most: number): number {
  let unit = 10_000;
  while (unit * 10 <= most) unit *= 10;
  return unit * ([1, 2, 5, 10].find((n) => n * unit >= most) ?? 10);
}

export const linePath = (points: [number, number][]) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
