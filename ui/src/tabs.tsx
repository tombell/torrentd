import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";

export interface Tab {
  id: string;
  label: string;
  count?: number;
  body: ComponentChildren;
}

/** One panel at a time. The arrow keys go from tab to tab. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const tab = tabs[at];
  const go = (to: number) => {
    const next = (to + tabs.length) % tabs.length;
    setAt(next);
    list.current?.querySelectorAll("button")[next]?.focus();
  };
  return (
    <>
      <div
        class="tabs"
        ref={list}
        role="tablist"
        aria-label={label}
        tabindex={-1}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(at + 1);
          else if (e.key === "ArrowLeft") go(at - 1);
        }}
      >
        {tabs.map(({ id, label: name, count }, i) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={i === at}
            aria-controls={`panel-${id}`}
            tabindex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
          >
            {name} {count !== undefined && <span>{count.toLocaleString()}</span>}
          </button>
        ))}
      </div>
      {tab && (
        <div id={`panel-${tab.id}`} class="panel" role="tabpanel" aria-labelledby={`tab-${tab.id}`}>
          {tab.body}
        </div>
      )}
    </>
  );
}
