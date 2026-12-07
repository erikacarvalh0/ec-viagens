import { shellRole } from "@/features/shell/context";
import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

import { tripPaletteSchema } from "./theme";
import type { TripSummary } from "./trip-card";

/** The user's trips, newest first, with the user's role in each, as the trip lists show them. */
export async function memberTrips(userId: string): Promise<TripSummary[]> {
  const memberships = await prisma.tripMember.findMany({
    where: { userId },
    select: {
      role: true,
      _count: { select: { titles: true } },
      trip: { include: { _count: { select: { memberships: true } } } },
    },
    orderBy: { trip: { createdAt: "desc" } },
  });

  return memberships.map(({ role, _count, trip }) => ({
    id: trip.id,
    slug: trip.slug,
    name: trip.name,
    startsAt: toDateInputValue(trip.startsAt),
    endsAt: toDateInputValue(trip.endsAt),
    locationName: trip.locationName ?? "",
    address: trip.address ?? "",
    mapUrl: trip.mapUrl ?? "",
    state: trip.state ?? "",
    city: trip.city ?? "",
    whatsappGroupUrl: trip.whatsappGroupUrl ?? "",
    createdAt: trip.createdAt.toISOString(),
    archivedAt: trip.archivedAt?.toISOString() ?? null,
    role: shellRole({ role, responsible: _count.titles > 0 }),
    memberCount: trip._count.memberships,
    themePalette: tripPaletteSchema.safeParse(trip.themePalette).data ?? null,
  }));
}
