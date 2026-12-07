"use client";

import { useEffect } from "react";

import { useToast } from "./Toaster";

type FormFeedbackProps = {
  /** Shown as an error toast (announced at once). */
  error?: string;
  /** Shown as a success toast (announced politely). Falsy values show nothing. */
  success?: string | false;
  /**
   * Changes with each result (e.g. the action state), so the same message
   * shows again after another try.
   */
  trigger?: unknown;
  /** Keep the message next to the control instead of a toast (e.g. "Copiado!"). */
  inline?: boolean;
  /** Use `<small>` for an inline message. */
  compact?: boolean;
};

/**
 * The result of saving a form or running an action: a toast at the bottom of
 * the screen that goes away on its own, or an inline message with `inline`.
 */
export function FormFeedback({ error, success, trigger, inline = false, compact = false }: FormFeedbackProps) {
  const toast = useToast();

  useEffect(() => {
    if (inline) return;
    if (error) toast(error, "error");
    else if (success) toast(success, "success");
  }, [inline, error, success, trigger, toast]);

  if (!inline) return null;
  const Message = compact ? "small" : "p";
  return (
    <>
      {error && <Message role="alert">{error}</Message>}
      {success && <Message role="status">{success}</Message>}
    </>
  );
}
