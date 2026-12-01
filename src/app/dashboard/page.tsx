import { galleryEnabled } from "@/features/photos/availability";
import Link from "next/link";

import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { Dashboard } from "@/features/trips/Dashboard";
import type { Trip } from "@/features/trips/trip";

export default async function DashboardPage() {
  const userId = await requireUserId();
  const memberships = await prisma.tripMember.findMany({
    where: { userId },
    include: { trip: true },
    orderBy: { trip: { createdAt: "desc" } },
  });

  const trips: Trip[] = memberships.map(({ trip }) => ({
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

  return (
    <>
      <nav aria-label="Preferências de conta">
        <Link href="/settings/profile">Meu perfil</Link>
        {" · "}
        <Link href="/settings/notifications">Preferências de notificações</Link>
      </nav>
      <Dashboard initialTrips={trips} galleryEnabled={galleryEnabled()} />
    </>
  );
}
