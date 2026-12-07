import { ArrowRight } from "lucide-react";
import Link from "next/link";

export type SectionHeadingProps = {
  title: string;
  /** Optional link at the right ("Ver todas"). */
  action?: { label: string; href: string };
  /** Id for aria-labelledby on the section. */
  id?: string;
};

/** EC/SectionHeading: a section's title with an optional link. */
export function SectionHeading({ title, action, id }: SectionHeadingProps) {
  return (
    <div className="ec-section-heading">
      <h2 id={id}>{title}</h2>
      {action && (
        <Link href={action.href} className="ec-link">
          {action.label}
          <ArrowRight aria-hidden="true" size={16} strokeWidth={1.7} />
        </Link>
      )}
    </div>
  );
}
