import { SHORT_MONTHS } from "@/lib/dates";

/** "05 dez.": a due date in the overview's short form. */
export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${day} ${SHORT_MONTHS[Number(month) - 1]}`;
}

/** "1 pessoa", "3 pessoas". */
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A whole percentage, 0 when there is nothing to compare with. */
export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
