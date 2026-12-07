import type { HTMLAttributes, ReactNode } from "react";

export type NoticeProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  tone?: "info" | "warning" | "success" | "error";
  title?: ReactNode;
};

/**
 * Persistent context or feedback in a tinted box. Pass `role="status"` or
 * `role="alert"` when it appears in response to an action.
 */
export function Notice({ tone = "info", title, className = "", children, ...rest }: NoticeProps) {
  const classes = ["ec-notice", `ec-notice--${tone}`, className].filter(Boolean).join(" ");

  return (
    <div className={classes} {...rest}>
      {title && <p className="ec-notice__title">{title}</p>}
      {/* One block, so text and inline links in it flow as a paragraph. */}
      {children != null && children !== false && <div className="ec-notice__body">{children}</div>}
    </div>
  );
}
