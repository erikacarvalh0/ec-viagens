"use client";

import { useState, type FocusEvent, type FormEvent } from "react";

/**
 * The field an element reports: its `data-field` when set (a visible input
 * whose value a hidden input sends, or inputs validated as a group), else its
 * `name`.
 */
function fieldOf(target: EventTarget) {
  if (!(target instanceof HTMLElement)) return "";
  return target.dataset.field || target.getAttribute("name") || "";
}

/**
 * Validates a form as the person leaves each field. A field's error shows
 * once the field has been visited, or after a submit attempt, and updates as
 * the person types. `validate` returns one message per field name for the
 * form's current values (see `issuesByField`).
 */
export function useBlurValidation(validate: (form: HTMLFormElement) => Record<string, string>) {
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});

  const shown: Record<string, string> = {};
  for (const [field, message] of Object.entries(errors)) {
    if (visited.has(field)) shown[field] = message;
  }

  return {
    /** The messages to show, by field name. */
    errors: shown,
    /** Spread on the `<form>`. */
    formProps: {
      noValidate: true,
      onBlur(event: FocusEvent<HTMLFormElement>) {
        const field = fieldOf(event.target);
        if (!field) return;
        setVisited((previous) => (previous.has(field) ? previous : new Set(previous).add(field)));
        setErrors(validate(event.currentTarget));
      },
      onChange(event: FormEvent<HTMLFormElement>) {
        if (visited.size === 0) return;
        // After React renders the change, so a hidden input that mirrors a
        // visible one (see `data-field`) already holds the new value.
        const form = event.currentTarget;
        setTimeout(() => setErrors(validate(form)));
      },
    },
    /** Shows every field's error, as on submit; true when the form is valid. */
    validateAll(form: HTMLFormElement) {
      const all = validate(form);
      setErrors(all);
      setVisited((previous) => new Set([...previous, ...Object.keys(all)]));
      return Object.keys(all).length === 0;
    },
  };
}
