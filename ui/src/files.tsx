import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";

import { size } from "./format.ts";
import { sizeOf } from "./skip.ts";
import type { FileView } from "./types.ts";

/** How many more files each press of the button shows. */
const STEP = 500;

const progress = (f: FileView) =>
  f.done === f.len ? size(f.len) : `${Math.floor((f.done * 100) / f.len)}% of ${size(f.len)}`;

interface Props {
  files: FileView[];
  skip: Set<number>;
  onSkip: (skip: Set<number>) => void;
  /** Whether to tell how much of each file is here. */
  live?: boolean;
  /** Buttons beside the count. */
  children?: ComponentChildren;
}

/** A torrent's files, each with a box to say whether to download it. */
export function FilePicker({ files, skip, onSkip, live, children }: Props) {
  const [most, setMost] = useState(STEP);
  const chosen = files.filter((f) => !skip.has(f.index));
  // There's nothing to choose between.
  const alone = files.length === 1;
  // All of them are in a folder named after the torrent, which goes without saying.
  const from = alone ? 0 : (files[0]?.path.indexOf("/") ?? -1) + 1;
  const toggle = (index: number) => {
    const next = new Set(skip);
    if (!next.delete(index)) next.add(index);
    onSkip(next);
  };
  return (
    <div class="files">
      {!alone && (
        <div class="choice">
          <label>
            <input
              type="checkbox"
              aria-label="All files"
              checked={chosen.length === files.length}
              ref={(box) => {
                if (box) box.indeterminate = chosen.length > 0 && chosen.length < files.length;
              }}
              onChange={() =>
                onSkip(new Set(chosen.length === files.length ? files.map((f) => f.index) : []))
              }
            />
            <span role="status">
              {sizeOf(chosen)
                ? `${chosen.length.toLocaleString()} of ${files.length.toLocaleString()} files, ${size(sizeOf(chosen))}`
                : "Choose at least one file"}
            </span>
          </label>
          {children}
        </div>
      )}
      <ul>
        {files.slice(0, most).map((f) => {
          const on = !skip.has(f.index);
          return (
            <li key={f.index} data-skipped={!on}>
              <label>
                {!alone && <input type="checkbox" checked={on} onChange={() => toggle(f.index)} />}
                <span class="path">{f.path.slice(from)}</span>
                <span class="numbers">{live && on ? progress(f) : size(f.len)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {files.length > most && (
        <button type="button" class="plain more" onClick={() => setMost(most + STEP)}>
          Show more, {(files.length - most).toLocaleString()} left
        </button>
      )}
    </div>
  );
}
