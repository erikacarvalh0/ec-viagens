import Link from "next/link";
import { notFound } from "next/navigation";
import { toDateInputValue } from "@/lib/dates";
import { requireUserId } from "@/lib/session";

import { requireTripAdmin } from "@/features/members/permissions";
import { EditTripForm } from "@/features/trips/EditTripForm";
import { DeleteTripForm } from "@/features/trips/DeleteTripForm";

type PageProps = { params: Promise<{ tripId: string }> };

export default async function EditTripPage({ params }: PageProps) {
  const { tripId } = await params;
  await requireUserId();
  const membership = await requireTripAdmin(tripId).catch(() => notFound());
  const trip = membership.trip;
  return (
    <main className="members-page">
      <Link href={`/trips/${tripId}/overview`}>← Voltar à viagem</Link>
      <p className="eyebrow">ADMINISTRAÇÃO</p>
      <h1>Editar {trip.name}</h1>
      <EditTripForm
        tripId={tripId}
        initial={{
          name: trip.name,
          startsAt: toDateInputValue(trip.startsAt),
          endsAt: toDateInputValue(trip.endsAt),
          locationName: trip.locationName ?? "",
          mapUrl: trip.mapUrl ?? "",
        }}
      />
      <DeleteTripForm tripId={tripId} />
    </main>
  );
}
