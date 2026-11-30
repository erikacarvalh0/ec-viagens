import { PageHeader } from "@/components/PageHeader";
import { toDateInputValue } from "@/lib/dates";

import { getTripMemberOrNotFound } from "@/features/members/permissions";
import { EditTripForm } from "@/features/trips/EditTripForm";
import { DeleteTripForm } from "@/features/trips/DeleteTripForm";

type PageProps = { params: Promise<{ tripId: string }> };

export default async function EditTripPage({ params }: PageProps) {
  const { tripId } = await params;
  const membership = await getTripMemberOrNotFound(tripId, { adminOnly: true });
  const trip = membership.trip;
  return (
    <main className="members-page">
      <PageHeader backHref={`/trips/${tripId}/overview`} backLabel="Voltar à viagem" eyebrow="ADMINISTRAÇÃO" title={`Editar ${trip.name}`} />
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
