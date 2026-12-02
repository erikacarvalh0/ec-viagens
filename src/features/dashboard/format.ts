const MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** "05 dez.": a due date in the overview's short form. */
export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${day} ${MONTHS[Number(month) - 1]}`;
}
