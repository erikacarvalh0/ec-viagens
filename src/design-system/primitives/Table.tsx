import type { ReactNode } from "react";

export type TableColumn = {
  label: string;
  /** `end` for amounts and actions, as in EC/TableHeader. */
  align?: "start" | "end";
  /** Emphasized cell, such as a person's name. */
  strong?: boolean;
  /** Secondary text, such as an e-mail. */
  muted?: boolean;
};

export type TableProps = {
  /** What the table lists, for screen readers. */
  caption: string;
  columns: TableColumn[];
  rows: Array<{ key: string; cells: ReactNode[] }>;
  /** EC/ParticipantRow has no visible header; the header stays for screen readers. */
  hideHeader?: boolean;
};

/**
 * EC/TableHeader + EC/TableRow: a real table on wide screens; below 768px
 * each row stacks into a card and each cell shows its column's label.
 */
export function Table({ caption, columns, rows, hideHeader = false }: TableProps) {
  const cellClass = (column: TableColumn) =>
    ["ec-table__cell", column.align === "end" && "ec-table__cell--end", column.strong && "ec-table__cell--strong", column.muted && "ec-table__cell--muted"]
      .filter(Boolean).join(" ");
  return (
    <div className="ec-table-frame">
      <table className={`ec-table${hideHeader ? " ec-table--headless" : ""}`}>
        <caption className="ec-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={cellClass(column)}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, index) => (
                <td key={columns[index].label} className={cellClass(columns[index])} data-label={columns[index].label}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
