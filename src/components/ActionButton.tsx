"use client";

import { useState, useTransition, type ReactNode } from "react";

import { Button, type ButtonProps } from "@/design-system";

import { FormFeedback } from "./FormFeedback";

type ActionButtonProps = {
  /** Server action to run; a returned `error` is shown instead of `successMessage`. */
  action: () => Promise<{ error?: string }>;
  successMessage: string;
  pendingLabel: string;
  /** When set, the action only runs after the user confirms this question. */
  confirmMessage?: string;
  variant?: ButtonProps["variant"];
  children: ReactNode;
};

/** A button that runs a server action and announces its result below it. */
export function ActionButton({
  action,
  successMessage,
  pendingLabel,
  confirmMessage,
  variant = "ghost",
  children,
}: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  return (
    <div>
      <Button
        disabled={pending}
        onClick={() => {
          if (confirmMessage && !window.confirm(confirmMessage)) return;
          startTransition(async () => {
            const result = await action();
            setMessage(result.error || successMessage);
          });
        }}
        type="button"
        variant={variant}
      >
        {pending ? pendingLabel : children}
      </Button>
      <FormFeedback success={message} />
    </div>
  );
}
