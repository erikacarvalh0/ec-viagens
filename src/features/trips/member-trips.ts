import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

import type { Trip } from "./trip";

/** The user's trips, newest first, as the trip lists show them. */
export async function memberTrips(userId: string): Promise<Trip[]> {
  const memberships = await prisma.tripMember.findMany({
    where: { userId },
    include: { trip: true },
    orderBy: { trip: { createdAt: "desc" } },
  });

  return memberships.map(({ trip }) => ({
    id: trip.id,
    slug: trip.slug,
    name: trip.name,
    startsAt: toDateInputValue(trip.startsAt),
    endsAt: toDateInputValue(trip.endsAt),
    locationName: trip.locationName ?? "",
    mapUrl: trip.mapUrl ?? "",
    createdAt: trip.createdAt.toISOString(),
    archivedAt: trip.archivedAt?.toISOString() ?? null,
  }));
}
