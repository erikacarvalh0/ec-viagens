import { Metric, type MetricProps } from "@/design-system";

/** The row of numbers at the top of a page. `label` names the list for screen readers. */
export function MetricRow({ items, label }: { items: MetricProps[]; label?: string }) {
  return (
    <ul className="overview__metrics" aria-label={label}>
      {items.map((item) => <li key={item.label}><Metric {...item} /></li>)}
    </ul>
  );
}
