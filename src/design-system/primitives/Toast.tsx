import type { HTMLAttributes, ReactNode } from "react";

export type ToastProps = Omit<HTMLAttributes<HTMLDivElement>, "role"> & {
  tone: "success" | "error";
  children: ReactNode;
};

/**
 * EC/Toast: the result of saving, floating at the bottom of the screen with
 * the look of the success and error Notice. Errors are announced at once
 * (`role="alert"`), the rest politely. `Toaster` decides when it shows.
 */
export function Toast({ tone, children, className = "", ...rest }: ToastProps) {
  return (
    <div className={["ec-notice", `ec-notice--${tone}`, "ec-toast", className].filter(Boolean).join(" ")} role={tone === "error" ? "alert" : "status"} {...rest}>
      <div className="ec-notice__body">{children}</div>
    </div>
  );
}
