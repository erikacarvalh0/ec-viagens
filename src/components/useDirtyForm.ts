"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** The form's text values in order (files are left out), to compare. */
function snapshot(form: HTMLFormElement): string {
  return JSON.stringify([...new FormData(form)].filter(([, value]) => typeof value === "string"));
}

/**
 * Whether an edit form differs from what was saved, so its submit button can
 * stay disabled until something changes. It compares the form's values with
 * those it had when shown; `savedKey` changing (e.g. after a save) takes the
 * current values as the new starting point. Values set by code (a city picked
 * from a list) count as well: the check runs after each input and click.
 */
export function useDirtyForm(savedKey?: unknown) {
  const ref = useRef<HTMLFormElement>(null);
  const baseline = useRef<string | null>(null);
  const frame = useRef(0);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    baseline.current = snapshot(ref.current);
    setDirty(false);
  }, [savedKey]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // After the browser and React apply the change (e.g. a hidden input).
  const check = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const form = ref.current;
      if (form && baseline.current !== null) setDirty(snapshot(form) !== baseline.current);
    });
  }, []);

  return { dirty, formProps: { ref, onInput: check, onClick: check, onKeyUp: check } };
}
