import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "./Badge";

export type AttentionItem = {
  icon: LucideIcon;
  title: string;
  text: string;
  link: { label: string; href: string };
};

export type AttentionCardProps = {
  title: string;
  /** Short state beside the title ("2 pendências"). */
  badge?: string;
  items: AttentionItem[];
  /** Shown when there are no items. */
  empty: ReactNode;
};

/** EC/Attention: what needs the person's attention, each with where to act. */
export function AttentionCard({ title, badge, items, empty }: AttentionCardProps) {
  return (
    <section className="ec-panel ec-attention" aria-label={title}>
      <div className="ec-panel__head">
        <h2>{title}</h2>
        {badge && <Badge tone="warning">{badge}</Badge>}
      </div>
      {items.length === 0 ? (
        <p className="ec-attention__empty">{empty}</p>
      ) : (
        <ul className="ec-attention__list">
          {items.map(({ icon: Icon, title: itemTitle, text, link }) => (
            <li key={itemTitle + link.href}>
              <span className="ec-metric__icon" aria-hidden="true"><Icon size={18} strokeWidth={1.7} /></span>
              <div>
                <p className="ec-attention__title">{itemTitle}</p>
                <p className="ec-attention__text">{text}</p>
                <Link href={link.href} className="ec-link">{link.label} →</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
