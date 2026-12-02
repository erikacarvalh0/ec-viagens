import Link from "next/link";

export type TabItem = { label: string; href: string; current?: boolean };

export type TabsProps = {
  /** What the group of tabs is, for screen readers ("Áreas da viagem"). */
  label: string;
  items: TabItem[];
};

/**
 * EC/Tab: a row of links between pages of the same place. Each tab is a
 * real page, so the current one is marked with aria-current, not a tab role.
 */
export function Tabs({ label, items }: TabsProps) {
  return (
    <nav className="ec-tabs" aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className="ec-tab" aria-current={item.current ? "page" : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
