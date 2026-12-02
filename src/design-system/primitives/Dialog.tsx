"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export type DialogProps = {
  open: boolean;
  /** Called on Esc, a click outside the panel, or any close the caller wires. */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
};

/**
 * A modal dialog on the native <dialog>: the browser keeps focus inside it,
 * makes the page behind it inert and returns focus to what opened it.
 * Esc and a click on the backdrop close it.
 */
export function Dialog({ open, onClose, title, description, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="ec-dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Esc: let the owner decide, so `open` stays the source of truth.
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        // The dialog element itself is only hit on the backdrop, outside the panel.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="ec-dialog__panel">
          <h2 id={titleId} className="ec-dialog__title">{title}</h2>
          {description && <p id={descriptionId} className="ec-dialog__description">{description}</p>}
          {children}
        </div>
      )}
    </dialog>
  );
}
