/** Month names, for dates written out ("22 de janeiro") and in short form ("22 jan."). */
export const MONTH_NAMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
export const SHORT_MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** Whether a text is a real calendar date as a date input sends it ("2027-02-30" is not). */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = calendarDateToUtcNoon(value);
  // PostgreSQL has no year zero.
  return !value.startsWith("0000") && !Number.isNaN(date.getTime()) && toDateInputValue(date) === value;
}

/**
 * Converts a calendar date from a date input ("YYYY-MM-DD") to a Date.
 *
 * The time is fixed at 12:00 UTC so the stored instant falls on the same
 * calendar day in every time zone between UTC-12 and UTC+11. Midnight UTC
 * would show as the previous day in Brazil (UTC-3).
 */
export function calendarDateToUtcNoon(value: string): Date {
  return new Date(`${value}T12:00:00Z`);
}

/** The calendar date ("YYYY-MM-DD") of an instant in Brazil, where trips and payments happen. */
export function brazilDate(instant: Date): string {
  return instant.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/** Formats a stored calendar date back to a date input value ("YYYY-MM-DD"). */
export function toDateInputValue(date: Date | null | undefined): string {
  return date?.toISOString().slice(0, 10) ?? "";
}
