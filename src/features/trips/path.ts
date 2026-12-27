/** A page of a trip, such as "members" or "payments/report". */
export function tripPath(slug: string, page: string): string {
  return `/trips/${encodeURIComponent(slug)}/${page}`;
}
