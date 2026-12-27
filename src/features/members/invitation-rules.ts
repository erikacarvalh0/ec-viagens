import { ArchivedTripError } from "./errors";
import { requireTripAdmin } from "./permissions";

/** How long an individual invitation is valid when no date is chosen. */
export const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** Only admins invite, and only to a trip that is not archived. */
export async function requireInvitingAdmin(tripId: string): Promise<void> {
  const membership = await requireTripAdmin(tripId);
  if (membership.trip?.archivedAt) {
    throw new ArchivedTripError("Archived trips cannot accept new invitations.");
  }
}
