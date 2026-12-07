import { locationError } from "@/features/profile/locations";

import type { TripDraft } from "./trip";

/**
 * Server-side check of the trip's city against the chosen state's cities.
 * Kept apart from trip.ts so the forms don't bundle the list of cities.
 */
export function tripLocationError(draft: Pick<TripDraft, "state" | "city">): string {
  return locationError(draft.state, draft.city);
}
