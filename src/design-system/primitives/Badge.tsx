import type { HTMLAttributes } from "react";

export type BadgeTone = "brand" | "neutral" | "success" | "warning" | "error";

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
};

/** A state label (payment, invitation, role). Never an action. */
export function Badge({ tone = "brand", className = "", ...rest }: BadgeProps) {
  const classes = ["ec-badge", `ec-badge--${tone}`, className].filter(Boolean).join(" ");

  return <span className={classes} {...rest} />;
}
