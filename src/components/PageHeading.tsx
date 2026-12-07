import type { ReactNode } from "react";

type PageHeadingProps = {
  title: ReactNode;
  /** Context for the page, usually "<trip> · <what it is for>". */
  description?: ReactNode;
  /** The page's main action, beside the title. */
  action?: ReactNode;
};

/** A page's title, description and main action (EC/PageHeading). */
export function PageHeading({ title, description, action }: PageHeadingProps) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="page-heading__action">{action}</div>}
    </header>
  );
}
