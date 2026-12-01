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
