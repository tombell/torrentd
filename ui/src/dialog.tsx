import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

interface Props {
  id: string;
  title: string;
  onClose: () => void;
  /** Runs on submit. The dialog closes once it answers `true`. */
  onSubmit: () => Promise<boolean>;
  children: (close: () => void) => ComponentChildren;
}

/** A modal form. It's open for as long as it's rendered. */
export function Dialog({ id, title, onClose, onSubmit, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Before anyone can submit it: one that's closed before it opened would stay open.
  useLayoutEffect(() => dialog.current?.showModal(), []);
  // The browser then gives the focus back, and tells `onClose`.
  const close = () => dialog.current?.close();
  return (
    <dialog id={id} ref={dialog} aria-labelledby={`${id}-title`} onClose={onClose}>
      <form
        method="dialog"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await onSubmit()) close();
        }}
      >
        <h2 id={`${id}-title`}>{title}</h2>
        {/* It only reads the ref once clicked. */}
        {/* oxlint-disable-next-line react/refs */}
        {children(close)}
      </form>
    </dialog>
  );
}
