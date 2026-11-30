import Link from "next/link";
import type { ReactNode } from "react";

type PageHeaderProps = {
  backHref: string;
  backLabel: string;
  eyebrow: string;
  title: ReactNode;
};

/**
 * Back link, eyebrow and title of a `main.members-page` screen. Renders a
 * fragment so the page's direct-child styles (`.members-page > a`, `> h1`) apply.
 */
export function PageHeader({ backHref, backLabel, eyebrow, title }: PageHeaderProps) {
  return (
    <>
      <Link href={backHref}>← {backLabel}</Link>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
    </>
  );
}
