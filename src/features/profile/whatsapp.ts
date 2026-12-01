/** Brazil's country code, filled in for new numbers. */
export const BRAZIL_DDI = "55";

/** Keeps only digits, up to the 15 of an international number. */
export function digitsOnly(value: string) {
  return value.replace(/\D/g, "").slice(0, 15);
}

/** Only what the form fills in: nothing, the DDI, or the DDI and a DDD. */
export function onlyPrefix(value: string) {
  return /^(5|55\d{0,2})?$/.test(value);
}

/**
 * The number with the chosen city's DDD, while nothing past the DDI and DDD
 * has been typed. A number already typed is kept: people often keep the DDD
 * of another city.
 */
export function whatsappWithDdd(current: string, ddd: string) {
  return onlyPrefix(current) ? `${BRAZIL_DDI}${ddd}` : current;
}

/** What the form sends: the prefix the form filled in alone means no number. */
export function submittedWhatsapp(value: string) {
  return onlyPrefix(value) ? "" : value;
}
