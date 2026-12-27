import { useEffect, useLayoutEffect, useRef } from "preact/hooks";

import { Dialog } from "./dialog.tsx";

const HELP = [
  ["Up, Down", "Move through the list"],
  ["Enter", "Show details"],
  ["Space", "Select"],
  ["Ctrl+A or ⌘A", "Select all"],
  ["P", "Pause or start"],
  ["Delete", "Remove"],
  ["N", "Add torrents"],
  ["/", "Filter by name"],
  ["Esc", "Clear the selection or close the details"],
] as const;

/** Runs the action of a key pressed anywhere but in a field or a dialog. */
export function useKeys(actions: Record<string, () => void>) {
  const actionsRef = useRef(actions);
  // At once, so that nothing acts on what was there a frame ago.
  useLayoutEffect(() => {
    actionsRef.current = actions;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("input:not([type=checkbox]), select, textarea, dialog")) return;
      if (e.altKey || document.querySelector("dialog[open]")) return;
      const held = e.ctrlKey || e.metaKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // Buttons outside the list keep their own use of the space bar.
      if (key === " " && !el?.closest("#rows")) return;
      const action = actionsRef.current[held ? `mod+${key}` : key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}

export function KeysDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      id="keys"
      title="Keyboard shortcuts"
      onClose={onClose}
      onSubmit={() => Promise.resolve(true)}
    >
      {() => (
        <>
          <dl class="pairs">
            {HELP.map(([key, what]) => (
              <div key={key}>
                <dt>
                  <kbd>{key}</kbd>
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
          <footer>
            <button class="main">Close</button>
          </footer>
        </>
      )}
    </Dialog>
  );
}
