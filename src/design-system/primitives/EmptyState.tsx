import type { ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";

export type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  /** Usually one primary Button. */
  action?: ReactNode;
  /** The heading level of the title in the page outline. */
  headingLevel?: 2 | 3;
};

/** EC/EmptyState: what goes here and how to start, when there is nothing yet. */
export function EmptyState({ title, description, action, headingLevel = 2 }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section className="ec-empty-state">
      <BrandLogo compact decorative className="ec-empty-state__icon" size={20} />
      <Heading className="ec-empty-state__title">{title}</Heading>
      {description && <p className="ec-empty-state__description">{description}</p>}
      {action}
    </section>
  );
}
