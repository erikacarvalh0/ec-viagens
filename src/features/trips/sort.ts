export type TripSort = "date-asc" | "date-desc";

export function sortTrips<T extends { startsAt?: string | null }>(trips: T[], order: TripSort): T[] {
  return [...trips].sort((a, b) => {
    if (!a.startsAt) return b.startsAt ? 1 : 0;
    if (!b.startsAt) return -1;
    const comparison = a.startsAt.localeCompare(b.startsAt);
    return order === "date-asc" ? comparison : -comparison;
  });
}

type DatedTrip = { startsAt?: string | null; endsAt?: string | null };

export function tripDatePriority(trip: DatedTrip, today: string): number {
  if (!trip.startsAt) return 2;
  if (trip.startsAt > today) return 1;
  return (trip.endsAt || trip.startsAt) >= today ? 0 : 3;
}

/** Ongoing, upcoming, undated, then completed; stable for equal dates. */
export function sortTripsByPriority<T extends DatedTrip>(trips: T[], today: string, order: TripSort = "date-asc"): T[] {
  return [...trips].sort((a, b) => {
    const priority = tripDatePriority(a, today);
    const difference = priority - tripDatePriority(b, today);
    if (difference) return difference;
    if (priority === 2) return 0;
    const comparison = (a.startsAt ?? "").localeCompare(b.startsAt ?? "");
    return priority === 3 || (priority === 1 && order === "date-desc") ? -comparison : comparison;
  });
}
