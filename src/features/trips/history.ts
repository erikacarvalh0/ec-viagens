import type { Trip } from "./trip";

export function filterTripsByArchive<T extends Trip>(trips: T[], archived: boolean): T[] {
  return trips.filter((trip) => Boolean(trip.archivedAt) === archived);
}
