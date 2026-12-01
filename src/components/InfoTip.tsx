"use client";

import { useId, useState, type ReactNode } from "react";

import { Button } from "@/design-system";

/**
 * An "i" button next to a label that shows a short explanation: on hover with
 * a mouse, or on click or tap until the button loses focus or is clicked
 * again. Escape closes it. Screen readers read the text as the button's
 * description.
 */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <span
      className="info-tip"
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setHovered(false)}
    >
      <Button
        variant="ghost"
        size="sm"
        className="info-tip__button"
        aria-label={label}
        aria-describedby={id}
        onClick={() => setPinned((open) => !open)}
        onBlur={() => setPinned(false)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          setPinned(false);
          setHovered(false);
        }}
      >
        i
      </Button>
      <span id={id} role="tooltip" className="info-tip__bubble" hidden={!pinned && !hovered}>
        {children}
      </span>
    </span>
  );
}
