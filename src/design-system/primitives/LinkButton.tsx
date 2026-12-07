import Link from "next/link";
import type { ComponentProps } from "react";

export type LinkButtonProps = ComponentProps<typeof Link> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

/** A link that looks like a Button: for actions that go to another page. */
export function LinkButton({ variant = "primary", size = "md", className = "", ...rest }: LinkButtonProps) {
  const classes = ["ec-button", `ec-button--${variant}`, `ec-button--${size}`, "ec-link-button", className].filter(Boolean).join(" ");
  return <Link className={classes} {...rest} />;
}
