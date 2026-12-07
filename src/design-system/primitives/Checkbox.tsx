import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** The visible label, clickable with the box. */
  children: ReactNode;
};

/** A checkbox and its label. Input attributes go to the `<input>`. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox({ children, className = "", ...rest }, ref) {
    return (
      <label className={["ec-checkbox", className].filter(Boolean).join(" ")}>
        <input ref={ref} type="checkbox" className="ec-checkbox__input" {...rest} />
        <span>{children}</span>
      </label>
    );
  },
);
