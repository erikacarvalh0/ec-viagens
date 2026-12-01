"use client";

import { useFormStatus } from "react-dom";

import { Button, type ButtonProps } from "@/design-system";

type SubmitButtonProps = Omit<ButtonProps, "type"> & {
  /** Label shown while the parent form's action is running. */
  pendingLabel?: string;
};

/**
 * Submit button for forms using `action={...}` (for example with
 * `useActionState`): it is disabled and shows `pendingLabel` while the
 * parent form is submitting. Must be rendered inside the `<form>`.
 */
export function SubmitButton({
  pendingLabel,
  disabled,
  children,
  ...rest
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button {...rest} disabled={disabled} loading={pending} type="submit">
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
