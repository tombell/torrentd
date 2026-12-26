import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";

/** Takes files dropped and magnet links pasted anywhere on the page. Answers whether files hover. */
export function useDrop(onFiles: (files: File[]) => void, onLink: (link: string) => void) {
  const [hovering, setHovering] = useState(false);
  const takeRef = useRef({ onFiles, onLink });
  // At once, so that nothing acts on what was there a frame ago.
  useLayoutEffect(() => {
    takeRef.current = { onFiles, onLink };
  });
  useEffect(() => {
    const stop = new AbortController();
    const { signal } = stop;
    const carriesFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    // Entering a child comes before leaving its parent.
    let depth = 0;
    addEventListener(
      "dragenter",
      (e) => {
        if (carriesFiles(e)) setHovering(++depth > 0);
      },
      { signal },
    );
    addEventListener(
      "dragleave",
      (e) => {
        if (!carriesFiles(e)) return;
        depth = Math.max(0, depth - 1);
        setHovering(depth > 0);
      },
      { signal },
    );
    addEventListener("dragover", (e) => carriesFiles(e) && e.preventDefault(), { signal });
    addEventListener(
      "drop",
      (e) => {
        if (!carriesFiles(e)) return;
        e.preventDefault();
        depth = 0;
        setHovering(false);
        takeRef.current.onFiles([...(e.dataTransfer?.files ?? [])]);
      },
      { signal },
    );
    addEventListener(
      "paste",
      (e) => {
        const text = e.clipboardData?.getData("text").trim() ?? "";
        const typing = e.target instanceof Element && e.target.closest("input, textarea");
        if (typing || !text.startsWith("magnet:")) return;
        e.preventDefault();
        takeRef.current.onLink(text);
      },
      { signal },
    );
    return () => stop.abort();
  }, []);
  return hovering;
}
