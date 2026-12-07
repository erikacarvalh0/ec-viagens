import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type MetricProps = {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  /** Context for the value ("Encontrão 2027 · 2 convites em aberto"). */
  detail?: ReactNode;
};

/** EC/Metric: one number with its label and context. */
export function Metric({ icon: Icon, label, value, detail }: MetricProps) {
  return (
    <div className="ec-metric">
      <span className="ec-metric__icon" aria-hidden="true"><Icon size={18} strokeWidth={1.7} /></span>
      <div className="ec-metric__body">
        <p className="ec-metric__label">{label}</p>
        <p className="ec-metric__value">{value}</p>
        {detail && <p className="ec-metric__detail">{detail}</p>}
      </div>
    </div>
  );
}
