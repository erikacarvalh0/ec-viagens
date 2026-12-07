"use client";

import { useState, useTransition, type ReactNode } from "react";

import { Button, Dialog, type ButtonProps } from "@/design-system";

import { FormFeedback } from "./FormFeedback";

type ActionButtonProps = {
  /** Server action to run; a returned `error` is shown instead of `successMessage`. */
  action: () => Promise<{ error?: string }>;
  successMessage: string;
  pendingLabel: string;
  /**
   * When set, the action only runs after the person confirms it in a dialog:
   * its title, what will happen, and the confirming button's label.
   */
  confirm?: { title: string; description: string; label: string };
  variant?: ButtonProps["variant"];
  /** Keeps the button off, e.g. while something the action needs is missing. */
  disabled?: boolean;
  /** The id of a text that explains the button, such as why it is off. */
  describedBy?: string;
  children: ReactNode;
};

/** A button that runs a server action and announces its result below it. */
export function ActionButton({
  action,
  successMessage,
  pendingLabel,
  confirm,
  variant = "ghost",
  disabled = false,
  describedBy,
  children,
}: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ error?: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const run = () => {
    setConfirming(false);
    startTransition(async () => {
      setResult(await action());
    });
  };

  return (
    <div>
      <Button
        disabled={pending || disabled}
        aria-describedby={describedBy}
        onClick={() => (confirm ? setConfirming(true) : run())}
        type="button"
        variant={variant}
      >
        {pending ? pendingLabel : children}
      </Button>
      <FormFeedback error={result?.error} success={result !== null && !result.error && successMessage} trigger={result} />
      {confirm && (
        <Dialog open={confirming} onClose={() => setConfirming(false)} title={confirm.title} description={confirm.description}>
          <div className="ec-dialog__actions">
            <Button variant="secondary" onClick={() => setConfirming(false)}>Voltar</Button>
            <Button variant="danger" onClick={run}>{confirm.label}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
